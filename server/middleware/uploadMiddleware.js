import fs from "fs";
import path from "path";
import multer from "multer";

const uploadsDirectory = path.resolve("uploads");
fs.mkdirSync(uploadsDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, uploadsDirectory),
  filename: (req, file, callback) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "-");
    callback(null, `${Date.now()}-${safeName}`);
  }
});

const zipFileFilter = (req, file, callback) => {
  const isZip = path.extname(file.originalname).toLowerCase() === ".zip";
  callback(isZip ? null : new Error("Only ZIP files are allowed"), isZip);
};

const upload = multer({
  storage,
  fileFilter: zipFileFilter,
  limits: { fileSize: Number(process.env.MAX_FILE_SIZE_MB || 20) * 1024 * 1024 }
});

export default upload;

