import fs from "fs/promises";
import path from "path";
import Repository from "../models/Repository.js";
import CodeFile from "../models/CodeFile.js";
import CodeChunk from "../models/CodeChunk.js";
import Conversation from "../models/Conversation.js";
import { createChunks, extractSymbols } from "../services/chunkService.js";
import { generateEmbeddings, getEmbeddingConfiguration } from "../services/embeddingService.js";
import { readSourceFiles, summarizeFiles } from "../services/fileProcessingService.js";
import { analyzeRepository } from "../services/repositoryAnalysisService.js";
import { cloneGitHubRepository, extractZip, removeTemporaryFolder } from "../services/repositoryService.js";
import { searchSymbolsAndCode } from "../services/retrievalService.js";
import { isPublicGitHubUrl, isValidObjectId } from "../utils/validators.js";

const updateProgress = async (repository, stage, current, total, message) => {
  const percentage = total ? Math.min(99, Math.round((current / total) * 100)) : 0;
  repository.progress = { stage, current, total, percentage, message };
  await Repository.updateOne({ _id: repository._id }, { $set: { progress: repository.progress } });
};

const EMBEDDING_BATCH_SIZE = 20;
const DATABASE_BATCH_SIZE = 100;

const createEmbeddingText = (chunk) => [
  `File: ${chunk.filePath}`,
  `Lines: ${chunk.startLine || 1}-${chunk.endLine || chunk.startLine || 1}`,
  chunk.symbolName ? `Symbol: ${chunk.symbolName} (${chunk.symbolType || "code"})` : "",
  "Code:",
  chunk.content
].filter(Boolean).join("\n");

const addEmbeddingsToChunks = async (repository, chunks) => {
  const { model, dimensions } = getEmbeddingConfiguration();
  const embeddedChunks = [];

  await updateProgress(repository, "embedding", 0, chunks.length, `Generating embeddings 0 / ${chunks.length}`);
  for (let index = 0; index < chunks.length; index += EMBEDDING_BATCH_SIZE) {
    const batch = chunks.slice(index, index + EMBEDDING_BATCH_SIZE);
    const vectors = await generateEmbeddings(
      batch.map(createEmbeddingText),
      "RETRIEVAL_DOCUMENT",
      {
        onWait: (seconds) => updateProgress(
          repository,
          "embedding",
          index,
          chunks.length,
          `Gemini free-tier limit reached. Resuming in ${seconds}s`
        )
      }
    );
    batch.forEach((chunk, batchIndex) => {
      embeddedChunks.push({
        ...chunk,
        embedding: vectors[batchIndex],
        embeddingModel: model,
        embeddingDimensions: dimensions
      });
    });
    const current = Math.min(index + batch.length, chunks.length);
    await updateProgress(repository, "embedding", current, chunks.length, `Generating embeddings ${current} / ${chunks.length}`);
  }

  return embeddedChunks;
};

const saveNewChunks = async (repository, chunks) => {
  await updateProgress(repository, "saving", 0, chunks.length, `Saving semantic index 0 / ${chunks.length}`);
  for (let index = 0; index < chunks.length; index += DATABASE_BATCH_SIZE) {
    const batch = chunks.slice(index, index + DATABASE_BATCH_SIZE);
    await CodeChunk.insertMany(batch);
    const current = Math.min(index + batch.length, chunks.length);
    await updateProgress(repository, "saving", current, chunks.length, `Saving semantic index ${current} / ${chunks.length}`);
  }
};

const processSourceDirectory = async (repository, sourceDirectory) => {
  await updateProgress(repository, "scanning", 0, 0, "Discovering supported source files");
  const sourceFiles = await readSourceFiles(sourceDirectory, ({ current, total }) => (
    updateProgress(repository, "scanning", current, total, `Scanning files ${current} / ${total}`)
  ));
  if (!sourceFiles.length) {
    throw new Error("No supported source files were found");
  }

  const preparedFiles = sourceFiles.map((file) => ({ ...file, symbols: extractSymbols(file.content, file.filePath) }));
  const codeFiles = await CodeFile.insertMany(preparedFiles.map((file) => ({ ...file, repositoryId: repository._id })));
  const chunks = [];

  codeFiles.forEach((file) => {
    createChunks(file.content, file.filePath).forEach((chunk) => {
      chunks.push({
        repositoryId: repository._id,
        codeFileId: file._id,
        filePath: file.filePath,
        ...chunk
      });
    });
  });

  await updateProgress(repository, "chunking", chunks.length, chunks.length, `Creating chunks ${chunks.length} / ${chunks.length}`);
  const embeddedChunks = await addEmbeddingsToChunks(repository, chunks);
  await saveNewChunks(repository, embeddedChunks);

  await updateProgress(repository, "analyzing", 0, 1, "Detecting frameworks, routes, models, and API flows");
  const summary = summarizeFiles(preparedFiles);
  const analysis = analyzeRepository(preparedFiles);
  await Repository.updateOne({ _id: repository._id }, {
    $set: {
      totalFiles: summary.totalFiles,
      totalLines: summary.totalLines,
      languages: summary.languages,
      intelligence: analysis.intelligence,
      suggestedQuestions: analysis.suggestedQuestions,
      status: "ready",
      progress: { stage: "complete", current: 1, total: 1, percentage: 100, message: "Repository ready" }
    }
  });
};

const markProcessingFailed = async (repository, error) => {
  await Repository.updateOne({ _id: repository._id }, {
    $set: {
      status: "failed",
      progress: { stage: "failed", current: 0, total: 0, percentage: 0, message: error.message || "Repository processing failed" }
    }
  }).catch(() => {});
};

const processZipInBackground = async (repository, zipPath) => {
  let extractedDirectory;
  try {
    extractedDirectory = await extractZip(zipPath);
    await processSourceDirectory(repository, extractedDirectory);
  } catch (error) {
    await markProcessingFailed(repository, error);
  } finally {
    await removeTemporaryFolder(extractedDirectory).catch(() => {});
    await fs.unlink(zipPath).catch(() => {});
  }
};

const processGitHubInBackground = async (repository, githubUrl) => {
  let clonedDirectory;
  try {
    clonedDirectory = await cloneGitHubRepository(githubUrl);
    await processSourceDirectory(repository, clonedDirectory);
  } catch (error) {
    await markProcessingFailed(repository, error);
  } finally {
    await removeTemporaryFolder(clonedDirectory).catch(() => {});
  }
};

export const uploadRepository = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Choose a ZIP file to upload" });
    }

    const repositoryName = path.basename(req.file.originalname, path.extname(req.file.originalname)).trim();
    const repository = await Repository.create({ userId: req.userId, name: repositoryName, sourceType: "zip" });
    void processZipInBackground(repository, req.file.path);

    return res.status(202).json({
      success: true,
      message: "Repository upload accepted and processing started",
      repository
    });
  } catch (error) {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
    return res.status(500).json({ success: false, message: error.message || "Repository processing failed" });
  }
};

export const importRepository = async (req, res) => {
  try {
    const githubUrl = req.body.githubUrl?.trim();
    if (!isPublicGitHubUrl(githubUrl)) {
      return res.status(400).json({ success: false, message: "Enter a valid public GitHub repository URL" });
    }

    const repositoryName = new URL(githubUrl).pathname.replace(/\.git$/, "").split("/").filter(Boolean).pop();
    const repository = await Repository.create({
      userId: req.userId,
      name: repositoryName,
      sourceType: "github",
      githubUrl
    });

    void processGitHubInBackground(repository, githubUrl);

    return res.status(202).json({
      success: true,
      message: "GitHub import accepted and processing started",
      repository
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Repository import failed" });
  }
};

export const getRepositories = async (req, res) => {
  try {
    const repositories = await Repository.find({ userId: req.userId }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, repositories });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not load repositories" });
  }
};

export const getRepository = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid repository ID" });
    }
    const repository = await Repository.findOne({ _id: req.params.id, userId: req.userId });
    if (!repository) {
      return res.status(404).json({ success: false, message: "Repository not found" });
    }
    return res.status(200).json({ success: true, repository });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not load repository" });
  }
};

export const getRepositoryFiles = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid repository ID" });
    }
    const repository = await Repository.findOne({ _id: req.params.id, userId: req.userId });
    if (!repository) {
      return res.status(404).json({ success: false, message: "Repository not found" });
    }

    if (req.query.fileId) {
      if (!isValidObjectId(req.query.fileId)) {
        return res.status(400).json({ success: false, message: "Invalid file ID" });
      }
      const file = await CodeFile.findOne({ _id: req.query.fileId, repositoryId: repository._id });
      if (!file) return res.status(404).json({ success: false, message: "File not found" });
      return res.status(200).json({ success: true, file });
    }

    const files = await CodeFile.find({ repositoryId: repository._id })
      .select("fileName filePath extension language lineCount symbols")
      .sort({ filePath: 1 });
    return res.status(200).json({ success: true, files });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not load repository files" });
  }
};

export const searchRepositoryCode = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid repository ID" });
    }
    const query = req.query.q?.trim();
    if (!query || query.length < 2) {
      return res.status(400).json({ success: false, message: "Enter at least two characters to search" });
    }
    const repository = await Repository.findOne({ _id: req.params.id, userId: req.userId });
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });

    const results = await searchSymbolsAndCode(repository._id, query);
    return res.status(200).json({ success: true, results });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not search repository code" });
  }
};

const rebuildStoredRepository = async (repository) => {
  try {
    const storedFiles = await CodeFile.find({ repositoryId: repository._id }).lean();
    if (!storedFiles.length) throw new Error("No stored source files are available to re-index");

    await updateProgress(repository, "scanning", storedFiles.length, storedFiles.length, `Scanning files ${storedFiles.length} / ${storedFiles.length}`);
    const preparedFiles = storedFiles.map((file) => ({ ...file, symbols: extractSymbols(file.content, file.filePath) }));
    await CodeFile.bulkWrite(preparedFiles.map((file) => ({
      updateOne: { filter: { _id: file._id }, update: { $set: { symbols: file.symbols } } }
    })));

    const expectedChunks = preparedFiles.flatMap((file) => createChunks(file.content, file.filePath).map((chunk) => ({
      repositoryId: repository._id,
      codeFileId: file._id,
      filePath: file.filePath,
      ...chunk
    })));
    let storedChunks = await CodeChunk.find({ repositoryId: repository._id }).lean();
    if (!storedChunks.length || storedChunks.length !== expectedChunks.length) {
      await CodeChunk.deleteMany({ repositoryId: repository._id });
      await updateProgress(repository, "chunking", expectedChunks.length, expectedChunks.length, `Creating chunks ${expectedChunks.length} / ${expectedChunks.length}`);
      const embeddedChunks = await addEmbeddingsToChunks(repository, expectedChunks);
      await saveNewChunks(repository, embeddedChunks);
      storedChunks = embeddedChunks;
    } else {
      const { model, dimensions } = getEmbeddingConfiguration();
      const chunksMissingEmbeddings = storedChunks.filter((chunk) => (
        !Array.isArray(chunk.embedding)
        || chunk.embedding.length !== dimensions
        || chunk.embeddingModel !== model
      ));

      if (chunksMissingEmbeddings.length) {
        const embeddedChunks = await addEmbeddingsToChunks(repository, chunksMissingEmbeddings);
        await updateProgress(repository, "saving", 0, embeddedChunks.length, `Saving semantic index 0 / ${embeddedChunks.length}`);
        for (let index = 0; index < embeddedChunks.length; index += DATABASE_BATCH_SIZE) {
          const batch = embeddedChunks.slice(index, index + DATABASE_BATCH_SIZE);
          await CodeChunk.bulkWrite(batch.map((chunk) => ({
            updateOne: {
              filter: { _id: chunk._id, repositoryId: repository._id },
              update: {
                $set: {
                  embedding: chunk.embedding,
                  embeddingModel: chunk.embeddingModel,
                  embeddingDimensions: chunk.embeddingDimensions
                }
              }
            }
          })));
          const current = Math.min(index + batch.length, embeddedChunks.length);
          await updateProgress(repository, "saving", current, embeddedChunks.length, `Saving semantic index ${current} / ${embeddedChunks.length}`);
        }
      } else {
        await updateProgress(repository, "embedding", storedChunks.length, storedChunks.length, "All chunk embeddings are already current");
      }
    }

    await updateProgress(repository, "analyzing", 0, 1, "Refreshing repository intelligence");
    const summary = summarizeFiles(preparedFiles);
    const analysis = analyzeRepository(preparedFiles);
    await Repository.updateOne({ _id: repository._id }, {
      $set: {
        totalFiles: summary.totalFiles,
        totalLines: summary.totalLines,
        languages: summary.languages,
        intelligence: analysis.intelligence,
        suggestedQuestions: analysis.suggestedQuestions,
        status: "ready",
        progress: { stage: "complete", current: 1, total: 1, percentage: 100, message: "Repository analysis refreshed" }
      }
    });
  } catch (error) {
    await markProcessingFailed(repository, error);
  }
};

export const reprocessRepository = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid repository ID" });
    }
    const repository = await Repository.findOne({ _id: req.params.id, userId: req.userId });
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });
    if (repository.status === "processing") {
      return res.status(409).json({ success: false, message: "Repository is already processing" });
    }

    repository.status = "processing";
    await updateProgress(repository, "queued", 0, 0, "Preparing to refresh repository analysis");
    await Repository.updateOne({ _id: repository._id }, { $set: { status: "processing" } });
    void rebuildStoredRepository(repository);
    return res.status(202).json({ success: true, message: "Repository re-indexing started", repository });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not start repository re-indexing" });
  }
};

export const deleteRepository = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid repository ID" });
    }
    const repository = await Repository.findOne({ _id: req.params.id, userId: req.userId });
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });

    await Promise.all([
      CodeFile.deleteMany({ repositoryId: repository._id }),
      CodeChunk.deleteMany({ repositoryId: repository._id }),
      Conversation.deleteMany({ repositoryId: repository._id, userId: req.userId })
    ]);
    await repository.deleteOne();

    return res.status(200).json({ success: true, message: "Repository and its data were deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not delete repository" });
  }
};
