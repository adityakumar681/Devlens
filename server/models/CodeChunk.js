import mongoose from "mongoose";

const symbolSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, default: "symbol" },
  lineNumber: { type: Number, required: true }
}, { _id: false });

const codeChunkSchema = new mongoose.Schema({
  repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
  codeFileId: { type: mongoose.Schema.Types.ObjectId, ref: "CodeFile", required: true },
  filePath: { type: String, required: true },
  content: { type: String, required: true },
  chunkIndex: { type: Number, required: true },
  keywords: [{ type: String }],
  startLine: { type: Number, default: 1 },
  endLine: { type: Number, default: 1 },
  symbolName: { type: String, default: "", index: true },
  symbolType: { type: String, default: "block" },
  symbols: { type: [symbolSchema], default: [] },
  embedding: { type: [Number], default: [] },
  embeddingModel: { type: String, default: "" },
  embeddingDimensions: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("CodeChunk", codeChunkSchema);
