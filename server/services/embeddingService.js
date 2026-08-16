import axios from "axios";

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-embedding-001";
const DEFAULT_DIMENSIONS = 768;
const MAX_RATE_LIMIT_RETRIES = 5;
const RATE_LIMIT_WINDOW_MS = 60000;
const MODEL_TEXT_LIMITS = {
  "gemini-embedding-001": 6000,
  "gemini-embedding-2": 24000
};

export const getEmbeddingConfiguration = () => ({
  model: process.env.EMBEDDING_MODEL?.trim() || DEFAULT_MODEL,
  dimensions: Number(process.env.EMBEDDING_DIMENSIONS) || DEFAULT_DIMENSIONS
});

const getBaseUrl = () => (
  process.env.EMBEDDING_BASE_URL?.trim() || DEFAULT_BASE_URL
).replace(/\/$/, "");

const validateConfiguration = (model, dimensions) => {
  if (!["gemini-embedding-001", "gemini-embedding-2"].includes(model)) {
    const error = new Error("Unsupported embedding model. Use gemini-embedding-001 or gemini-embedding-2.");
    error.statusCode = 503;
    throw error;
  }
  if (!Number.isInteger(dimensions) || dimensions < 128 || dimensions > 3072) {
    const error = new Error("EMBEDDING_DIMENSIONS must be an integer between 128 and 3072.");
    error.statusCode = 503;
    throw error;
  }

  const baseUrl = getBaseUrl();
  try {
    if (new URL(baseUrl).hostname !== "generativelanguage.googleapis.com") throw new Error();
  } catch {
    const error = new Error("EMBEDDING_BASE_URL must use the official Gemini API host.");
    error.statusCode = 503;
    throw error;
  }
  return baseUrl;
};

const getApiKey = () => {
  const apiKey = process.env.EMBEDDING_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error("Gemini embeddings are not configured. Add EMBEDDING_API_KEY to the server environment.");
    error.statusCode = 503;
    throw error;
  }
  return apiKey;
};

const prepareInputs = (texts, model) => {
  if (!Array.isArray(texts) || !texts.length) {
    const error = new Error("At least one text value is required to generate embeddings.");
    error.statusCode = 400;
    throw error;
  }

  return texts.map((text) => {
    const cleanText = String(text || "").trim();
    if (!cleanText) {
      const error = new Error("Empty text cannot be converted into an embedding.");
      error.statusCode = 400;
      throw error;
    }
    return cleanText.slice(0, MODEL_TEXT_LIMITS[model] || MODEL_TEXT_LIMITS[DEFAULT_MODEL]);
  });
};

const prepareTextForModel = (text, model, taskType) => {
  if (model !== "gemini-embedding-2") return text;
  if (taskType === "RETRIEVAL_DOCUMENT") return `title: source code | text: ${text}`;
  return `task: code retrieval | query: ${text}`;
};

const createEmbeddingRequest = (text, model, dimensions, taskType) => {
  const request = {
    model: `models/${model}`,
    content: { parts: [{ text: prepareTextForModel(text, model, taskType) }] },
    outputDimensionality: dimensions
  };

  if (model !== "gemini-embedding-2") request.taskType = taskType;
  return request;
};

const normalizeVector = (vector) => {
  const magnitude = Math.sqrt(vector.reduce((total, value) => total + (value * value), 0));
  if (!magnitude) return vector;
  return vector.map((value) => value / magnitude);
};

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

let rateWindowStartedAt = Date.now();
let requestsInCurrentWindow = 0;

const notifyWait = async (onWait, milliseconds) => {
  if (!onWait) return;
  await Promise.resolve(onWait(Math.ceil(milliseconds / 1000))).catch(() => {});
};

const waitForRateLimitCapacity = async (requestCount, onWait) => {
  const configuredLimit = Number(process.env.EMBEDDING_REQUESTS_PER_MINUTE) || 80;
  const requestsPerMinute = Math.max(20, configuredLimit);
  const elapsed = Date.now() - rateWindowStartedAt;

  if (elapsed >= RATE_LIMIT_WINDOW_MS) {
    rateWindowStartedAt = Date.now();
    requestsInCurrentWindow = 0;
  }

  if (requestsInCurrentWindow + requestCount > requestsPerMinute) {
    const delay = Math.max(500, RATE_LIMIT_WINDOW_MS - elapsed + 500);
    await notifyWait(onWait, delay);
    await wait(delay);
    rateWindowStartedAt = Date.now();
    requestsInCurrentWindow = 0;
  }

  requestsInCurrentWindow += requestCount;
};

const getRetryDelay = (error, attempt) => {
  const retryHeader = Number(error.response?.headers?.["retry-after"]);
  if (Number.isFinite(retryHeader) && retryHeader > 0) return Math.ceil(retryHeader * 1000) + 250;

  const retryInfo = (error.response?.data?.error?.details || []).find((detail) => (
    detail["@type"]?.endsWith("RetryInfo") && detail.retryDelay
  ));
  const detailMatch = retryInfo?.retryDelay?.match(/[\d.]+/);
  if (detailMatch) return Math.ceil(Number(detailMatch[0]) * 1000) + 250;

  const message = error.response?.data?.error?.message || "";
  const messageMatch = message.match(/retry in\s+([\d.]+)s/i);
  if (messageMatch) return Math.ceil(Number(messageMatch[1]) * 1000) + 250;

  return Math.min(60000, 5000 * (2 ** attempt));
};

const requestEmbeddingBatch = async (url, body, headers, onWait) => {
  await waitForRateLimitCapacity(body.requests.length, onWait);

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
    try {
      return await axios.post(url, body, { headers, timeout: 60000 });
    } catch (error) {
      const canRetry = error.response?.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES;
      if (!canRetry) throw error;
      const delay = getRetryDelay(error, attempt);
      await notifyWait(onWait, delay);
      await wait(delay);
    }
  }
  throw new Error("Gemini embedding request failed after retrying.");
};

export const generateEmbeddings = async (texts, taskType = "RETRIEVAL_DOCUMENT", options = {}) => {
  const { model, dimensions } = getEmbeddingConfiguration();
  const inputs = prepareInputs(texts, model);
  const baseUrl = validateConfiguration(model, dimensions);

  try {
    const response = await requestEmbeddingBatch(
      `${baseUrl}/models/${model}:batchEmbedContents`,
      {
        requests: inputs.map((text) => createEmbeddingRequest(text, model, dimensions, taskType))
      },
      {
        "x-goog-api-key": getApiKey(),
        "Content-Type": "application/json"
      },
      options.onWait
    );

    const vectors = (response.data?.embeddings || []).map((item) => item.values);
    const vectorsAreValid = vectors.length === inputs.length && vectors.every((vector) => (
      Array.isArray(vector)
      && vector.length === dimensions
      && vector.every((value) => Number.isFinite(value))
    ));

    if (!vectorsAreValid) {
      const error = new Error(`Gemini did not return ${dimensions}-dimension vectors for every input.`);
      error.statusCode = 502;
      throw error;
    }

    return vectors.map(normalizeVector);
  } catch (error) {
    if (error.statusCode) throw error;

    const providerMessage = error.response?.data?.error?.message;
    const statusCode = error.response?.status === 429 ? 429 : 502;
    const serviceError = new Error(providerMessage
      ? `Gemini embedding API error after automatic retries: ${providerMessage}`
      : "The Gemini embedding service is currently unavailable. Please try again.");
    serviceError.statusCode = statusCode;
    throw serviceError;
  }
};

export const generateEmbedding = async (text, taskType = "CODE_RETRIEVAL_QUERY") => {
  const [embedding] = await generateEmbeddings([text], taskType);
  return embedding;
};
