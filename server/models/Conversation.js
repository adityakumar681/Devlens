import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
  sources: [{
    codeFileId: mongoose.Schema.Types.ObjectId,
    filePath: String,
    snippet: String,
    startLine: Number,
    endLine: Number,
    symbolName: String,
    symbolType: String
  }],
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const conversationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  repositoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  messages: [messageSchema]
}, { timestamps: true });

export default mongoose.model("Conversation", conversationSchema);
