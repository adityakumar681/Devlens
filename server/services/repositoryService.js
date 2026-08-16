import fs from "fs/promises";
import os from "os";
import path from "path";
import AdmZip from "adm-zip";
import simpleGit from "simple-git";

const createTemporaryDirectory = () => fs.mkdtemp(path.join(os.tmpdir(), "devlens-"));

export const extractZip = async (zipPath) => {
  const destination = await createTemporaryDirectory();
  try {
    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries();
    const maximumExpandedSize = Number(process.env.MAX_FILE_SIZE_MB || 20) * 5 * 1024 * 1024;
    const expandedSize = entries.reduce((total, entry) => total + Number(entry.header?.size || 0), 0);

    if (entries.length > 10000 || expandedSize > maximumExpandedSize) {
      throw new Error("The ZIP expands beyond the allowed processing limit");
    }

    for (const entry of entries) {
      const normalizedName = entry.entryName.replace(/\\/g, "/");
      const targetPath = path.resolve(destination, normalizedName);
      const staysInsideDestination = targetPath === destination || targetPath.startsWith(`${destination}${path.sep}`);

      if (!staysInsideDestination || path.isAbsolute(normalizedName)) {
        throw new Error("The ZIP contains an unsafe file path");
      }

      if (entry.isDirectory) {
        await fs.mkdir(targetPath, { recursive: true });
      } else {
        await fs.mkdir(path.dirname(targetPath), { recursive: true });
        await fs.writeFile(targetPath, entry.getData());
      }
    }

    return destination;
  } catch (error) {
    await removeTemporaryFolder(destination);
    throw error;
  }
};

export const cloneGitHubRepository = async (githubUrl) => {
  const destination = await createTemporaryDirectory();
  try {
    await simpleGit().clone(githubUrl, destination, ["--depth", "1", "--single-branch"]);
    return destination;
  } catch (error) {
    await removeTemporaryFolder(destination);
    throw new Error("Could not clone this public GitHub repository");
  }
};

export const removeTemporaryFolder = async (folderPath) => {
  if (folderPath) {
    await fs.rm(folderPath, { recursive: true, force: true });
  }
};
