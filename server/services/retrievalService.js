import path from "path";
import mongoose from "mongoose";
import CodeChunk from "../models/CodeChunk.js";
import { generateEmbedding, generateEmbeddings } from "./embeddingService.js";

const VECTOR_INDEX_NAME = process.env.VECTOR_SEARCH_INDEX?.trim() || "code_chunks_vector";
const DEFAULT_TOP_K = Number(process.env.RAG_TOP_K) || 6;

const escapeRegularExpression = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const extractTerms = (query = "") => {
  const rawTerms = query.match(/[A-Za-z_$][A-Za-z0-9_$./:-]*/g) || [];
  const expanded = rawTerms.flatMap((term) => [
    term,
    ...term.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s/_.:-]+/)
  ]);
  return [...new Set(expanded.filter((term) => term.length > 1))].slice(0, 16);
};

const createVectorSearchError = (error) => {
  const usesLocalMongoDB = /^mongodb:\/\/(127\.0\.0\.1|localhost)/i.test(process.env.MONGODB_URI || "");
  const message = usesLocalMongoDB
    ? "Semantic search requires MongoDB Atlas. The server is currently connected to local MongoDB; update MONGODB_URI to an Atlas connection string and create the vector index."
    : `Semantic search is unavailable. Confirm that the MongoDB Atlas Vector Search index "${VECTOR_INDEX_NAME}" is active and includes the embedding vector and repositoryId filter fields.`;
  const serviceError = new Error(message);
  serviceError.statusCode = error?.code === 8000 ? 400 : 503;
  return serviceError;
};

const runVectorSearch = async (repositoryId, queryVector, limit) => {
  const repositoryObjectId = repositoryId instanceof mongoose.Types.ObjectId
    ? repositoryId
    : new mongoose.Types.ObjectId(repositoryId);
  const safeLimit = Math.max(1, Number(limit) || DEFAULT_TOP_K);

  try {
    return await CodeChunk.aggregate([
      {
        $vectorSearch: {
          index: VECTOR_INDEX_NAME,
          path: "embedding",
          queryVector,
          numCandidates: Math.max(100, safeLimit * 20),
          limit: safeLimit,
          filter: { repositoryId: repositoryObjectId }
        }
      },
      {
        $project: {
          repositoryId: 1,
          codeFileId: 1,
          filePath: 1,
          content: 1,
          chunkIndex: 1,
          startLine: 1,
          endLine: 1,
          symbolName: 1,
          symbolType: 1,
          symbols: 1,
          score: { $meta: "vectorSearchScore" }
        }
      }
    ]);
  } catch (error) {
    throw createVectorSearchError(error);
  }
};

// AI retrieval is intentionally embedding-only. Keyword scoring below is used only by the UI search.
export const findRelevantChunks = async (repositoryId, question, limit = DEFAULT_TOP_K) => {
  const queryVector = await generateEmbedding(question);
  return runVectorSearch(repositoryId, queryVector, limit);
};

export const findRelevantChunksForQueries = async (repositoryId, queries, limit = 14) => {
  const cleanQueries = [...new Set((queries || []).map((query) => query.trim()).filter(Boolean))];
  if (!cleanQueries.length) return [];

  const vectors = await generateEmbeddings(cleanQueries, "CODE_RETRIEVAL_QUERY");
  const perQueryLimit = Math.max(3, Math.ceil(limit / cleanQueries.length) + 1);
  const resultGroups = await Promise.all(vectors.map((vector) => (
    runVectorSearch(repositoryId, vector, perQueryLimit)
  )));

  const bestChunks = new Map();
  resultGroups.flat().forEach((chunk) => {
    const key = chunk._id.toString();
    const existing = bestChunks.get(key);
    if (!existing || chunk.score > existing.score) bestChunks.set(key, chunk);
  });

  return [...bestChunks.values()]
    .sort((first, second) => second.score - first.score)
    .slice(0, limit);
};

const countMatches = (content, term) => {
  const expression = new RegExp(escapeRegularExpression(term), "gi");
  return (content.match(expression) || []).length;
};

const scoreUiSearchChunk = (chunk, query, terms) => {
  const lowerQuery = query.toLowerCase();
  const lowerPath = chunk.filePath.toLowerCase();
  const fileName = path.basename(lowerPath).replace(/\.[^.]+$/, "");
  const lowerContent = chunk.content.toLowerCase();
  const lowerSymbol = (chunk.symbolName || "").toLowerCase();
  const symbolNames = (chunk.symbols || []).map((symbol) => symbol.name.toLowerCase());
  const keywords = chunk.keywords || [];
  let score = 0;

  if (lowerSymbol && lowerSymbol === lowerQuery) score += 70;
  if (symbolNames.includes(lowerQuery)) score += 65;
  if (fileName === lowerQuery) score += 45;
  if (lowerContent.includes(lowerQuery) && lowerQuery.length > 3) score += 18;

  terms.forEach((term) => {
    const lowerTerm = term.toLowerCase();
    if (lowerSymbol === lowerTerm) score += 45;
    else if (lowerSymbol.includes(lowerTerm)) score += 20;
    if (symbolNames.includes(lowerTerm)) score += 40;
    if (fileName === lowerTerm) score += 30;
    else if (fileName.includes(lowerTerm)) score += 14;
    if (lowerPath.includes(lowerTerm)) score += 8;
    if (keywords.includes(lowerTerm)) score += 5;
    score += Math.min(countMatches(lowerContent, lowerTerm), 6) * 2;
  });

  if (chunk.symbolType === "route" && /route|api|endpoint|request/i.test(query)) score += 8;
  if (["function", "class", "component"].includes(chunk.symbolType) && /function|class|component|definition/i.test(query)) score += 6;
  return score;
};

const fetchUiSearchCandidates = async (repositoryId, query, maximum = 160) => {
  const terms = extractTerms(query);
  if (!terms.length) return CodeChunk.find({ repositoryId }).limit(maximum).lean();
  const expressions = terms.map((term) => new RegExp(escapeRegularExpression(term), "i"));
  const candidates = await CodeChunk.find({
    repositoryId,
    $or: [
      { symbolName: { $in: expressions } },
      { "symbols.name": { $in: expressions } },
      { keywords: { $in: expressions } },
      { filePath: { $in: expressions } },
      { content: { $in: expressions } }
    ]
  }).limit(maximum).lean();
  return candidates.length ? candidates : CodeChunk.find({ repositoryId }).limit(30).lean();
};

const findMatchLine = (chunk, query) => {
  const lines = chunk.content.split(/\r?\n/);
  const queryTerms = extractTerms(query).sort((first, second) => second.length - first.length);
  const localIndex = lines.findIndex((line) => queryTerms.some((term) => line.toLowerCase().includes(term.toLowerCase())));
  const chunkStart = chunk.startLine || 1;
  return localIndex >= 0 ? chunkStart + localIndex : chunkStart;
};

const createSnippet = (chunk, lineNumber) => {
  const lines = chunk.content.split(/\r?\n/);
  const localLine = Math.max(0, lineNumber - (chunk.startLine || 1));
  return lines.slice(Math.max(0, localLine - 2), Math.min(lines.length, localLine + 5)).join("\n");
};

export const searchSymbolsAndCode = async (repositoryId, query, limit = 30) => {
  const terms = extractTerms(query);
  const chunks = await fetchUiSearchCandidates(repositoryId, query, 240);
  return chunks
    .map((chunk) => {
      const lineNumber = findMatchLine(chunk, query);
      const exactSymbol = (chunk.symbolName || "").toLowerCase() === query.toLowerCase();
      const symbolMatch = exactSymbol || (chunk.symbols || []).some((symbol) => symbol.name.toLowerCase() === query.toLowerCase());
      return {
        codeFileId: chunk.codeFileId,
        filePath: chunk.filePath,
        lineNumber,
        endLine: Math.min(lineNumber + 4, chunk.endLine || lineNumber + 4),
        symbolName: chunk.symbolName,
        symbolType: chunk.symbolType,
        matchType: symbolMatch ? "definition" : "reference",
        snippet: createSnippet(chunk, lineNumber),
        score: scoreUiSearchChunk(chunk, query, terms)
      };
    })
    .sort((first, second) => second.score - first.score)
    .filter((result, index, results) => results.findIndex((item) => item.filePath === result.filePath && item.lineNumber === result.lineNumber) === index)
    .slice(0, limit);
};
