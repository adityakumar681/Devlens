import express from "express";
import {
  deleteRepository, getRepositories, getRepository, getRepositoryFiles,
  importRepository, reprocessRepository, searchRepositoryCode, uploadRepository
} from "../controllers/repositoryController.js";
import protect from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();
router.use(protect);
router.post("/upload", upload.single("project"), uploadRepository);
router.post("/import", importRepository);
router.get("/", getRepositories);
router.get("/:id/files", getRepositoryFiles);
router.get("/:id/search", searchRepositoryCode);
router.post("/:id/reprocess", reprocessRepository);
router.get("/:id", getRepository);
router.delete("/:id", deleteRepository);

export default router;
