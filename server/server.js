import "dotenv/config";
import cors from "cors";
import express from "express";
import multer from "multer";
import connectDatabase from "./config/db.js";
import aiRoutes from "./routes/aiRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import repositoryRoutes from "./routes/repositoryRoutes.js";

const app = express();
const port = process.env.PORT || 3001;
const clientOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: clientOrigins }));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (req, res) =>
  res.status(200).json({ success: true, message: "DevLens API is running" }),
);
app.use("/api/auth", authRoutes);
app.use("/api/repositories", repositoryRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/conversations", conversationRoutes);

app.use((req, res) =>
  res.status(404).json({ success: false, message: "Route not found" }),
);
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    return res
      .status(413)
      .json({
        success: false,
        message: `ZIP file must be smaller than ${process.env.MAX_FILE_SIZE_MB || 20} MB`,
      });
  }
  if (error.message === "Only ZIP files are allowed") {
    return res.status(400).json({ success: false, message: error.message });
  }
  return res
    .status(500)
    .json({ success: false, message: "Unexpected server error" });
});

connectDatabase().then(() => {
  app.listen(port, () => console.log(`DevLens API running on port ${port}`));
});
