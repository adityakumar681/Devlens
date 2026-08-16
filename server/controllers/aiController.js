import Conversation from "../models/Conversation.js";
import CodeFile from "../models/CodeFile.js";
import Repository from "../models/Repository.js";
import { generateReviewWithGroq, generateWithGroq } from "../services/groqService.js";
import { groupReviewFindings, normalizeAiFindings, runDeterministicReview } from "../services/codeReviewService.js";
import { formatArchitectureContext, formatDocumentationContext } from "../services/repositoryAnalysisService.js";
import { findRelevantChunks, findRelevantChunksForQueries } from "../services/retrievalService.js";
import { isValidObjectId } from "../utils/validators.js";

const getOwnedRepository = (repositoryId, userId) => Repository.findOne({ _id: repositoryId, userId });

const buildSources = (chunks) => chunks.map((chunk) => ({
  codeFileId: chunk.codeFileId,
  filePath: chunk.filePath,
  snippet: chunk.content.slice(0, 700),
  startLine: chunk.startLine || 1,
  endLine: chunk.endLine || chunk.startLine || 1,
  symbolName: chunk.symbolName || "",
  symbolType: chunk.symbolType || "block"
}));

export const askQuestion = async (req, res) => {
  try {
    const repositoryId = req.body.repositoryId;
    const question = req.body.question?.trim();
    const conversationId = req.body.conversationId;

    if (!isValidObjectId(repositoryId) || !question) {
      return res.status(400).json({ success: false, message: "Repository and question are required" });
    }
    if (question.length > 2000) {
      return res.status(400).json({ success: false, message: "Question is too long" });
    }

    const repository = await getOwnedRepository(repositoryId, req.userId);
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });
    if (repository.status !== "ready") {
      return res.status(409).json({ success: false, message: "Repository is not ready for questions" });
    }

    const chunks = await findRelevantChunks(repository._id, question);
    if (!chunks.length) {
      return res.status(404).json({ success: false, message: "No relevant repository context was found" });
    }

    const answer = await generateWithGroq({ repositoryName: repository.name, question, chunks });
    const sources = buildSources(chunks);
    let conversation;

    if (conversationId && isValidObjectId(conversationId)) {
      conversation = await Conversation.findOne({ _id: conversationId, repositoryId, userId: req.userId });
    }
    if (!conversation) {
      conversation = await Conversation.create({
        userId: req.userId,
        repositoryId,
        title: question.slice(0, 80),
        messages: []
      });
    }

    conversation.messages.push({ role: "user", content: question, sources: [] });
    conversation.messages.push({ role: "assistant", content: answer, sources });
    await conversation.save();

    return res.status(200).json({ success: true, answer, sources, conversation });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || "Question failed" });
  }
};

const runAnalysis = (task, retrievalQueries, requestLabel, repositoryField) => async (req, res) => {
  try {
    const repositoryId = req.body.repositoryId;
    if (!isValidObjectId(repositoryId)) {
      return res.status(400).json({ success: false, message: "Valid repository ID is required" });
    }
    const repository = await getOwnedRepository(repositoryId, req.userId);
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });
    if (repository.status !== "ready") {
      return res.status(409).json({ success: false, message: "Repository is not ready for analysis" });
    }

    const contextLimit = task === "readme" ? 24 : task === "architecture" ? 20 : 14;
    const chunks = await findRelevantChunksForQueries(repository._id, retrievalQueries, contextLimit);
    if (!chunks.length) return res.status(404).json({ success: false, message: "No repository context was found" });
    let structuredContext = task === "architecture" ? formatArchitectureContext(repository) : "";
    if (task === "readme") {
      const [filePaths, configurationFiles] = await Promise.all([
        CodeFile.find({ repositoryId: repository._id }).select("filePath").lean(),
        CodeFile.find({
          repositoryId: repository._id,
          $or: [
            { fileName: { $in: ["package.json", ".env.example", "env.example"] } },
            { content: /(?:process\.env|import\.meta\.env)/ }
          ]
        }).select("filePath content").lean()
      ]);
      structuredContext = formatDocumentationContext(repository, filePaths, configurationFiles);
    }
    const content = await generateWithGroq({
      repositoryName: repository.name,
      question: requestLabel,
      chunks,
      task,
      structuredContext
    });
    const sources = buildSources(chunks);
    await Repository.updateOne(
      { _id: repository._id, userId: req.userId },
      { $set: { [repositoryField]: { content, sources, updatedAt: new Date() } } }
    );
    return res.status(200).json({ success: true, content, sources, updatedAt: new Date() });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || "Analysis failed" });
  }
};

export const generateReadme = runAnalysis(
  "readme",
  [
    "project purpose main application features and technology stack",
    "application entry points folder structure and architecture",
    "API routes backend controllers services and functionality",
    "database models schemas and stored data",
    "frontend pages components and user workflows",
    "installation package scripts environment variables and configuration"
  ],
  "Generate a README for this repository.",
  "generatedReadme"
);

export const explainArchitecture = runAnalysis(
  "architecture",
  [
    "high level application architecture and important entry points",
    "frontend structure pages components and API communication",
    "backend routes controllers middleware and services",
    "database models schemas and data flow",
    "authentication login JWT and protected request flow",
    "major end to end application workflows"
  ],
  "Explain the complete project architecture.",
  "architectureExplanation"
);

export const reviewCodebase = async (req, res) => {
  try {
    const repositoryId = req.body.repositoryId;
    if (!isValidObjectId(repositoryId)) {
      return res.status(400).json({ success: false, message: "Valid repository ID is required" });
    }
    const repository = await getOwnedRepository(repositoryId, req.userId);
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });
    if (repository.status !== "ready") {
      return res.status(409).json({ success: false, message: "Repository is not ready for review" });
    }

    const files = await CodeFile.find({ repositoryId: repository._id }).lean();
    const deterministicFindings = runDeterministicReview(files);
    const chunks = await findRelevantChunksForQueries(
      repository._id,
      [
        "authentication authorization hardcoded secrets and security controls",
        "input validation exception handling and API error responses",
        "maintainability duplicate logic very large files and components",
        "architecture coupling folder naming and responsibility boundaries",
        "frontend API calls loading states and error handling"
      ],
      16
    );

    let aiFindings = [];
    let summary = `DevLens ran ${deterministicFindings.length} deterministic checks against stored source files.`;
    let aiAssisted = false;
    try {
      const aiReview = await generateReviewWithGroq({ repositoryName: repository.name, chunks, deterministicFindings });
      aiFindings = normalizeAiFindings(aiReview, chunks);
      summary = aiReview.summary || summary;
      aiAssisted = true;
    } catch (error) {
      summary += " Groq was unavailable, so only deterministic findings are shown.";
    }

    const findings = [...deterministicFindings, ...aiFindings];
    const review = {
      summary,
      aiAssisted,
      disclaimer: "This is an AI-assisted maintainability review, not a security guarantee.",
      totalFindings: findings.length,
      categories: groupReviewFindings(findings),
      updatedAt: new Date()
    };
    await Repository.updateOne(
      { _id: repository._id, userId: req.userId },
      { $set: { codebaseReview: review } }
    );
    return res.status(200).json({ success: true, review });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message || "Codebase review failed" });
  }
};
