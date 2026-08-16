import axios from "axios";

const SYSTEM_PROMPT = `You are DevLens, a grounded codebase assistant.

Answer only using the supplied repository context.
Do not invent files, functions, APIs, database models, or implementation details.
If the answer is not available in the supplied context, clearly say that there is not enough information.
Explain the answer in simple developer-friendly language.
Mention only filenames that appear in the supplied context.
Use short code snippets only when useful.`;

const taskInstructions = {
  question: "Answer the developer's question with a clear, grounded explanation.",
  readme: `Create a polished, GitHub-ready README in valid Markdown.

Quality requirements:
- Start with one H1 project title, a concise value proposition, and a factual overview.
- Include these sections when supported: Key Features, How It Works, Tech Stack, Architecture, Project Structure, Getting Started, Environment Variables, Available Scripts, API Overview, and Future Improvements.
- Describe concrete product behavior found in the repository. Do not use generic filler such as "improve the UI" or "add more features".
- Do not use Markdown tables. Present the stack, environment variables, scripts, and API routes as compact labelled bullet lists.
- Show a concise, accurate folder tree using only supplied paths. Do not list every file.
- Installation and run commands must come from supplied package scripts or setup files. Never guess commands, ports, versions, credentials, or environment variables.
- Add one useful architecture diagram in a fenced mermaid block using simple, valid Mermaid syntax.
- Use exact route methods and paths from deterministic facts. Mention important files with inline code formatting.
- Do not add badges, external images, HTML alignment blocks, emojis in headings, promotional claims, or a generic "not enough information" note at the end.
- If a requested detail is not supported, omit it or label that specific value "Not detected".
- The H1 title must exactly match the supplied Repository value, character for character.
- Treat environment variable names and dependency providers literally. For example, GROQ_API_KEY means Groq, not OpenAI.
- Include Future Improvements only when the supplied code contains a TODO or a concrete visible limitation. Never add generic roadmap filler.

Return only the finished README Markdown.`,
  architecture: `Create a precise, developer-friendly architecture document in valid Markdown.

Required structure:
1. System Overview
2. Component Map
3. Frontend Architecture
4. Backend Architecture
5. Data Layer
6. Authentication Flow (only if detected)
7. End-to-End Request Flow
8. Important Entry Points and Folders
9. Verified API Connections

Quality requirements:
- Prefer deterministically extracted facts over inference.
- Connect real frontend files, API methods and paths, route files, handlers, models, and middleware where supplied.
- Clearly distinguish verified connections from likely relationships.
- Mention exact repository paths with inline code formatting.
- Keep paragraphs concise and use labelled bullet lists or numbered steps where they improve clarity. Do not use Markdown tables.
- Include at least one fenced mermaid diagram. Use simple valid Mermaid syntax such as flowchart LR.
- Quote Mermaid node labels that contain paths, spaces, punctuation, parentheses, or API methods.
- Use short alphanumeric Mermaid node IDs. Do not put source code, comments, HTML, icons, or styling directives inside the diagram.
- Do not include raw Mermaid outside a fenced mermaid block.
- Do not invent services, routes, files, database collections, or deployment infrastructure.

Return only the finished architecture Markdown.`,
  review: "Provide an AI-assisted codebase review. Check practical maintainability, validation, authentication, error handling, secret handling, large components, duplicate API logic, naming, loading states, and unused-looking code. Separate strengths, issues by severity, and recommended next steps. State that this is not a security guarantee."
};

const formatContext = (chunks) => chunks.map((chunk, index) => (
  `SOURCE ${index + 1}\nFile: ${chunk.filePath}\nLines: ${chunk.startLine || 1}-${chunk.endLine || "?"}${chunk.symbolName ? `\nSymbol: ${chunk.symbolName} (${chunk.symbolType})` : ""}\n\n${chunk.content}`
)).join("\n\n");

const normalizeCollapsedMarkdownTables = (content = "") => content
  .split("\n")
  .map((line) => {
    const isCollapsedTable = line.trim().startsWith("|")
      && /\|\s*:?-{3,}/.test(line)
      && /\|\s+\|/.test(line);
    return isCollapsedTable ? line.replace(/\|\s+\|/g, "|\n|") : line;
  })
  .join("\n");

const parseMarkdownTableRow = (line) => line
  .trim()
  .replace(/^\|/, "")
  .replace(/\|$/, "")
  .split("|")
  .map((cell) => cell.trim());

const isMarkdownSeparatorRow = (cells) => cells.length > 0
  && cells.every((cell) => /^:?-{3,}:?$/.test(cell));

const convertMarkdownTablesToLists = (content = "") => {
  const lines = content.split("\n");
  const output = [];

  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].trim().startsWith("|")) {
      output.push(lines[index]);
      continue;
    }

    const tableLines = [];
    while (index < lines.length && lines[index].trim().startsWith("|")) {
      tableLines.push(lines[index]);
      index += 1;
    }
    index -= 1;

    const rows = tableLines.map(parseMarkdownTableRow);
    const separatorIndex = rows.findIndex(isMarkdownSeparatorRow);
    if (separatorIndex !== 1 || rows.length < 3) {
      output.push(...tableLines);
      continue;
    }

    const headers = rows[0];
    rows.slice(2).forEach((row) => {
      const details = row
        .map((cell, cellIndex) => cell ? `**${headers[cellIndex] || `Field ${cellIndex + 1}`}:** ${cell}` : "")
        .filter(Boolean);
      if (details.length) output.push(`- ${details.join(" — ")}`);
    });
  }

  return output.join("\n");
};

const normalizeMermaidEdges = (content = "") => content.replace(
  /(-->\s*\|[^|\n]+\|)\s*>\s*(?=[A-Za-z0-9_])/g,
  "$1 "
);

const enforceReadmeTitle = (content, repositoryName) => {
  const title = `# ${repositoryName}`;
  if (/^#\s+.+$/m.test(content)) return content.replace(/^#\s+.+$/m, title);
  return `${title}\n\n${content}`;
};

const ensureGroqConfiguration = () => {
  if (!process.env.GROQ_API_KEY) {
    const error = new Error("Groq API is not configured. Add GROQ_API_KEY to the server environment.");
    error.statusCode = 503;
    throw error;
  }
};

const callGroq = async (body) => {
  ensureGroqConfiguration();

  try {
    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      { model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile", ...body },
      {
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
        timeout: 60000
      }
    );

    return response.data.choices?.[0]?.message?.content?.trim() || "";
  } catch (error) {
    if (error.statusCode) throw error;
    const message = error.response?.data?.error?.message || "Groq could not generate a response right now";
    const serviceError = new Error(message);
    serviceError.statusCode = error.response?.status === 429 ? 429 : 502;
    throw serviceError;
  }
};

export const generateWithGroq = async ({ repositoryName, question, chunks, task = "question", structuredContext = "" }) => {
  const structuredSection = structuredContext
    ? `\n\nDeterministically extracted repository facts (prefer these over inference):\n${structuredContext}`
    : "";
  const content = await callGroq({
    temperature: 0.2,
    max_completion_tokens: task === "question" ? 1800 : task === "readme" ? 5200 : task === "architecture" ? 4600 : 3200,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `${taskInstructions[task]}\n\nRepository: ${repositoryName}\n\nRequest: ${question}${structuredSection}\n\nRepository context:\n${formatContext(chunks)}`
      }
    ]
  });
  if (!content) return "Groq returned an empty response.";
  if (!["readme", "architecture"].includes(task)) return content;
  const normalizedContent = convertMarkdownTablesToLists(
    normalizeMermaidEdges(normalizeCollapsedMarkdownTables(content))
  );
  return task === "readme" ? enforceReadmeTitle(normalizedContent, repositoryName) : normalizedContent;
};

export const generateReviewWithGroq = async ({ repositoryName, chunks, deterministicFindings }) => {
  const content = await callGroq({
    temperature: 0.1,
    max_completion_tokens: 3200,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `${SYSTEM_PROMPT}\nReturn valid JSON only. Every finding must be specific and supported by supplied code.`
      },
      {
        role: "user",
        content: `Review ${repositoryName}. Return this exact JSON shape:\n{"findings":[{"category":"Security|Code Quality|Architecture|Error Handling|Maintainability","issue":"specific title","severity":"critical|high|medium|low","filePath":"exact supplied path","lineNumber":1,"snippet":"short exact snippet","explanation":"why this matters here","suggestedFix":"concrete fix"}],"summary":"short overall summary"}\n\nDo not repeat the deterministic findings. Do not invent paths or line numbers. Return at most 10 additional findings.\n\nAlready detected findings:\n${JSON.stringify(deterministicFindings)}\n\nCode context:\n${formatContext(chunks)}`
      }
    ]
  });

  try {
    return JSON.parse(content);
  } catch {
    return { findings: [], summary: "AI review returned an unreadable response; deterministic checks are still shown." };
  }
};
