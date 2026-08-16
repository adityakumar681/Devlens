import mongoose from "mongoose";

const symbolSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, default: "symbol" },
  lineNumber: { type: Number, required: true }
}, { _id: false });

const codeFileSchema = new mongoose.Schema({
  repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
  fileName: { type: String, required: true },
  filePath: { type: String, required: true },
  extension: { type: String, required: true },
  language: { type: String, required: true },
  content: { type: String, required: true },
  lineCount: { type: Number, default: 0 },
  symbols: { type: [symbolSchema], default: [] },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("CodeFile", codeFileSchema);
