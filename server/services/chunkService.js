const stopWords = new Set([
  "about", "after", "again", "also", "and", "are", "been", "before", "const", "does", "file",
  "for", "from", "function", "have", "how", "into", "let", "return", "that", "the", "this", "what",
  "when", "where", "which", "with", "your", "explain", "codebase", "repository"
]);

const controlWords = new Set(["if", "for", "while", "switch", "catch", "return", "else"]);

export const extractKeywords = (text = "") => {
  const words = text.toLowerCase().match(/[a-z_$][a-z0-9_$-]{2,}/g) || [];
  return [...new Set(words.filter((word) => !stopWords.has(word)))].slice(0, 40);
};

const addSymbol = (symbols, name, type, lineNumber) => {
  if (!name || controlWords.has(name) || symbols.some((symbol) => symbol.name === name && symbol.lineNumber === lineNumber)) return;
  symbols.push({ name, type, lineNumber });
};

export const extractSymbols = (content = "", filePath = "") => {
  const lines = content.split(/\r?\n/);
  const extension = filePath.toLowerCase().split(".").pop();
  const symbols = [];

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    let match;

    if (["js", "jsx", "ts", "tsx"].includes(extension)) {
      match = line.match(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/);
      if (match) addSymbol(symbols, match[1], /^[A-Z]/.test(match[1]) && ["jsx", "tsx"].includes(extension) ? "component" : "function", lineNumber);

      match = line.match(/^\s*(?:export\s+)?(?:default\s+)?class\s+([A-Za-z_$][\w$]*)/);
      if (match) addSymbol(symbols, match[1], "class", lineNumber);

      match = line.match(/^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/);
      if (match) addSymbol(symbols, match[1], /^[A-Z]/.test(match[1]) && ["jsx", "tsx"].includes(extension) ? "component" : "function", lineNumber);

      match = line.match(/\b(?:router|app)\.(get|post|put|patch|delete|use)\s*\(\s*["'`]([^"'`]+)["'`]/i);
      if (match) addSymbol(symbols, `${match[1].toUpperCase()} ${match[2]}`, "route", lineNumber);
    }

    if (extension === "py") {
      match = line.match(/^\s*(?:async\s+)?def\s+([A-Za-z_][\w]*)\s*\(/);
      if (match) addSymbol(symbols, match[1], "function", lineNumber);
      match = line.match(/^\s*class\s+([A-Za-z_][\w]*)/);
      if (match) addSymbol(symbols, match[1], "class", lineNumber);
    }

    if (["java", "cpp", "c", "h", "hpp"].includes(extension)) {
      match = line.match(/^\s*(?:public|private|protected|static|final|virtual|inline|synchronized|abstract|\s)*\s*(?:[\w:<>,\[\]?*&]+\s+)+([A-Za-z_][\w]*)\s*\([^;]*\)\s*(?:\{|throws\b|$)/);
      if (match) addSymbol(symbols, match[1], "function", lineNumber);
      match = line.match(/^\s*(?:public\s+)?(?:class|interface|struct|enum)\s+([A-Za-z_][\w]*)/);
      if (match) addSymbol(symbols, match[1], "class", lineNumber);
    }

    if (extension === "md") {
      match = line.match(/^#{1,4}\s+(.+)/);
      if (match) addSymbol(symbols, match[1].trim(), "section", lineNumber);
    }
  });

  return symbols.sort((a, b) => a.lineNumber - b.lineNumber);
};

const splitSegment = ({ lines, startLine, endLine, symbol, symbols, maxLines, overlap }) => {
  const chunks = [];
  let currentStart = startLine;

  while (currentStart <= endLine) {
    const currentEnd = Math.min(currentStart + maxLines - 1, endLine);
    const content = lines.slice(currentStart - 1, currentEnd).join("\n").trim();
    if (content) {
      chunks.push({
        content,
        startLine: currentStart,
        endLine: currentEnd,
        symbolName: symbol?.name || "",
        symbolType: symbol?.type || "block",
        symbols: symbols.filter((item) => item.lineNumber >= currentStart && item.lineNumber <= currentEnd),
        keywords: extractKeywords(`${symbol?.name || ""} ${content}`)
      });
    }
    if (currentEnd === endLine) break;
    currentStart = Math.max(currentStart + 1, currentEnd - overlap + 1);
  }

  return chunks;
};

export const createChunks = (content, filePath = "", maxLines = 110, overlap = 8) => {
  const lines = content.split(/\r?\n/);
  const symbols = extractSymbols(content, filePath);
  const chunks = [];

  if (!symbols.length) {
    let startLine = 1;
    while (startLine <= lines.length) {
      let endLine = Math.min(startLine + maxLines - 1, lines.length);
      if (endLine < lines.length) {
        const searchStart = Math.max(startLine, endLine - 15);
        for (let lineNumber = endLine; lineNumber >= searchStart; lineNumber -= 1) {
          if (!lines[lineNumber - 1].trim()) {
            endLine = lineNumber;
            break;
          }
        }
      }
      chunks.push(...splitSegment({ lines, startLine, endLine, symbols: [], maxLines, overlap }));
      if (endLine === lines.length) break;
      startLine = Math.max(startLine + 1, endLine - overlap + 1);
    }
  } else {
    if (symbols[0].lineNumber > 1) {
      chunks.push(...splitSegment({
        lines,
        startLine: 1,
        endLine: symbols[0].lineNumber - 1,
        symbols,
        maxLines,
        overlap
      }));
    }

    symbols.forEach((symbol, index) => {
      const nextSymbol = symbols[index + 1];
      const endLine = nextSymbol ? nextSymbol.lineNumber - 1 : lines.length;
      chunks.push(...splitSegment({
        lines,
        startLine: symbol.lineNumber,
        endLine,
        symbol,
        symbols,
        maxLines,
        overlap
      }));
    });
  }

  return chunks.map((chunk, chunkIndex) => ({ ...chunk, chunkIndex }));
};

