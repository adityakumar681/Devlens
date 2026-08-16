import express from "express";
import { askQuestion, explainArchitecture, generateReadme, reviewCodebase } from "../controllers/aiController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.post("/ask", askQuestion);
router.post("/generate-readme", generateReadme);
router.post("/explain-architecture", explainArchitecture);
router.post("/review-codebase", reviewCodebase);

export default router;

