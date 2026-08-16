import fs from "fs/promises";
import path from "path";

const supportedExtensions = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".json", ".html", ".css", ".scss", ".md",
  ".py", ".java", ".cpp", ".c", ".h", ".hpp"
]);

const ignoredDirectories = new Set([
  "node_modules", ".git", "dist", "build", "coverage", ".next", "vendor", "venv", "__pycache__"
]);

const ignoredFiles = new Set(["package-lock.json", "yarn.lock", "pnpm-lock.yaml"]);
const maxSourceFileSize = 500 * 1024;

const languageNames = {
  ".js": "JavaScript", ".jsx": "JavaScript", ".ts": "TypeScript", ".tsx": "TypeScript",
  ".json": "JSON", ".html": "HTML", ".css": "CSS", ".scss": "SCSS", ".md": "Markdown",
  ".py": "Python", ".java": "Java", ".cpp": "C++", ".c": "C", ".h": "C/C++ Header", ".hpp": "C++ Header"
};

const shouldIgnoreDirectory = (name, relativePath) => {
  const normalized = relativePath.split(path.sep).join("/");
  return ignoredDirectories.has(name) || normalized === "public/assets" || normalized.startsWith("public/assets/");
};

const collectSourcePaths = async (rootDirectory, currentDirectory, candidates) => {
  const entries = await fs.readdir(currentDirectory, { withFileTypes: true });

  for (const entry of entries) {
    const absolutePath = path.join(currentDirectory, entry.name);
    const relativePath = path.relative(rootDirectory, absolutePath);

    if (entry.isDirectory()) {
      if (!shouldIgnoreDirectory(entry.name, relativePath)) {
        await collectSourcePaths(rootDirectory, absolutePath, candidates);
      }
      continue;
    }

    const extension = path.extname(entry.name).toLowerCase();
    const isEnvironmentFile = entry.name === ".env" || entry.name.startsWith(".env.");
    if (!entry.isFile() || isEnvironmentFile || ignoredFiles.has(entry.name) || !supportedExtensions.has(extension)) {
      continue;
    }

    const stats = await fs.stat(absolutePath);
    if (stats.size === 0 || stats.size > maxSourceFileSize) {
      continue;
    }

    candidates.push({ absolutePath, relativePath, fileName: entry.name, extension });
  }
};

export const readSourceFiles = async (rootDirectory, onProgress = async () => {}) => {
  const candidates = [];
  const files = [];
  await collectSourcePaths(rootDirectory, rootDirectory, candidates);
  await onProgress({ current: 0, total: candidates.length });

  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    const content = await fs.readFile(candidate.absolutePath, "utf8");
    if (!content.includes("\u0000")) {
      files.push({
        fileName: candidate.fileName,
        filePath: candidate.relativePath.split(path.sep).join("/"),
        extension: candidate.extension,
        language: languageNames[candidate.extension],
        content,
        lineCount: content.split(/\r?\n/).length
      });
    }
    if ((index + 1) % 10 === 0 || index === candidates.length - 1) {
      await onProgress({ current: index + 1, total: candidates.length });
    }
  }
  return files;
};

export const summarizeFiles = (files) => {
  const languages = {};
  let totalLines = 0;

  files.forEach((file) => {
    totalLines += file.lineCount;
    languages[file.language] = (languages[file.language] || 0) + 1;
  });

  return { totalFiles: files.length, totalLines, languages };
};
