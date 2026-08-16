import mongoose from "mongoose";

const sourceReferenceSchema = new mongoose.Schema({
  codeFileId: { type: mongoose.Schema.Types.ObjectId, ref: "CodeFile" },
  filePath: { type: String, default: "" },
  snippet: { type: String, default: "" },
  startLine: { type: Number, default: 1 },
  endLine: { type: Number, default: 1 },
  symbolName: { type: String, default: "" },
  symbolType: { type: String, default: "block" }
}, { _id: false });

const repositorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true },
  sourceType: { type: String, enum: ["zip", "github"], required: true },
  githubUrl: { type: String, default: "", trim: true },
  totalFiles: { type: Number, default: 0 },
  totalLines: { type: Number, default: 0 },
  languages: { type: Map, of: Number, default: {} },
  status: { type: String, enum: ["processing", "ready", "failed"], default: "processing" },
  progress: {
    stage: { type: String, default: "queued" },
    current: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    message: { type: String, default: "Waiting to process repository" }
  },
  intelligence: {
    frontendFramework: { type: String, default: "Not detected" },
    backendFramework: { type: String, default: "Not detected" },
    database: { type: String, default: "Not detected" },
    authentication: { type: String, default: "Not detected" },
    models: [{ type: String }],
    components: [{ type: String }],
    entryPoints: [{ type: String }],
    apiCount: { type: Number, default: 0 },
    routes: [{
      method: String,
      path: String,
      filePath: String,
      lineNumber: Number,
      handler: String
    }],
    apiCalls: [{
      method: String,
      path: String,
      filePath: String,
      lineNumber: Number
    }],
    connections: [{
      sourceFile: String,
      method: String,
      path: String,
      routeFile: String,
      handler: String
    }]
  },
  suggestedQuestions: [{ type: String }],
  generatedReadme: {
    content: { type: String, default: "" },
    sources: { type: [sourceReferenceSchema], default: [] },
    updatedAt: { type: Date }
  },
  architectureExplanation: {
    content: { type: String, default: "" },
    sources: { type: [sourceReferenceSchema], default: [] },
    updatedAt: { type: Date }
  },
  codebaseReview: { type: mongoose.Schema.Types.Mixed, default: null }
}, { timestamps: true });

export default mongoose.model("Repository", repositorySchema);
