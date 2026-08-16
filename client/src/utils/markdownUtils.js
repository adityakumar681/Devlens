const mermaidStartPattern = /^\s*(?:graph\s+(?:TD|TB|BT|RL|LR)|flowchart\s+(?:TD|TB|BT|RL|LR)|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram)\s*$/i;

const looksLikeMermaidLine = (line) => {
  const value = line.trim();
  if (!value || value.startsWith("%%")) return true;
  if (/(?:-->|---|-.->|==>|->>|-->>|-x|\|[^|]+\|)/.test(value)) return true;
  if (/^[A-Za-z0-9_]+\s*[([{<]/.test(value)) return true;
  return /^(?:subgraph|end|direction|style|classDef|class|linkStyle|click|participant|actor|note|loop|alt|else|opt|par|and|rect|activate|deactivate|autonumber)\b/i.test(value);
};

const normalizeMermaidBlocks = (content = "") => {
  const lines = content.split("\n");
  const output = [];
  let inCodeFence = false;
  let inBareDiagram = false;

  lines.forEach((line) => {
    if (line.trim().startsWith("```")) {
      inCodeFence = !inCodeFence;
      output.push(line);
      return;
    }

    if (!inCodeFence && !inBareDiagram && mermaidStartPattern.test(line)) {
      output.push("```mermaid", line.trim());
      inBareDiagram = true;
      return;
    }

    if (inBareDiagram && !looksLikeMermaidLine(line)) {
      output.push("```", line);
      inBareDiagram = false;
      return;
    }

    output.push(line);
  });

  if (inBareDiagram) output.push("```");
  return output.join("\n");
};

const normalizeCollapsedTables = (content = "") => content
  .split("\n")
  .map((line) => {
    const isCollapsedTable = line.trim().startsWith("|")
      && /\|\s*:?-{3,}/.test(line)
      && /\|\s+\|/.test(line);
    return isCollapsedTable ? line.replace(/\|\s+\|/g, "|\n|") : line;
  })
  .join("\n");

const normalizeMermaidEdges = (content = "") => content.replace(
  /(-->\s*\|[^|\n]+\|)\s*>\s*(?=[A-Za-z0-9_])/g,
  "$1 "
);

const parseTableRow = (line) => line
  .trim()
  .replace(/^\|/, "")
  .replace(/\|$/, "")
  .split("|")
  .map((cell) => cell.trim());

const isSeparatorRow = (cells) => cells.length > 0
  && cells.every((cell) => /^:?-{3,}:?$/.test(cell));

const convertTablesToLists = (content = "") => {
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

    const rows = tableLines.map(parseTableRow);
    const separatorIndex = rows.findIndex(isSeparatorRow);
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

export const normalizeGeneratedMarkdown = (content = "", options = {}) => {
  const normalized = normalizeMermaidEdges(normalizeCollapsedTables(content));
  const tableSafeContent = options.simpleTables ? convertTablesToLists(normalized) : normalized;
  return normalizeMermaidBlocks(tableSafeContent);
};
