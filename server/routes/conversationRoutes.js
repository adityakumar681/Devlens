import express from "express";
import { deleteConversation, getConversations } from "../controllers/conversationController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.get("/:repositoryId", getConversations);
router.delete("/:id", deleteConversation);

export default router;
