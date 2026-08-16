import Conversation from "../models/Conversation.js";
import Repository from "../models/Repository.js";
import { isValidObjectId } from "../utils/validators.js";

export const getConversations = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.repositoryId)) {
      return res.status(400).json({ success: false, message: "Invalid repository ID" });
    }
    const repository = await Repository.findOne({ _id: req.params.repositoryId, userId: req.userId });
    if (!repository) return res.status(404).json({ success: false, message: "Repository not found" });

    const conversations = await Conversation.find({ repositoryId: repository._id, userId: req.userId })
      .sort({ updatedAt: -1 });
    return res.status(200).json({ success: true, conversations });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not load conversations" });
  }
};

export const deleteConversation = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid conversation ID" });
    }
    const conversation = await Conversation.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!conversation) return res.status(404).json({ success: false, message: "Conversation not found" });
    return res.status(200).json({ success: true, message: "Conversation deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not delete conversation" });
  }
};
