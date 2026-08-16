import mongoose from "mongoose";

export const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

export const isPublicGitHubUrl = (value = "") => {
  try {
    const url = new URL(value.trim());
    const parts = url.pathname.replace(/\.git$/, "").split("/").filter(Boolean);
    return url.protocol === "https:" && url.hostname === "github.com" && parts.length === 2;
  } catch (error) {
    return false;
  }
};

