const categories = ["Security", "Code Quality", "Architecture", "Error Handling", "Maintainability"];
const severities = ["critical", "high", "medium", "low"];

const lineSnippet = (file, lineNumber, radius = 2) => {
  const lines = file.content.split(/\r?\n/);
  return lines.slice(Math.max(0, lineNumber - radius - 1), Math.min(lines.length, lineNumber + radius)).join("\n");
};

const createFinding = ({ category, issue, severity, file, lineNumber = 1, explanation, suggestedFix }) => ({
  category,
  issue,
  severity,
  codeFileId: file._id,
  filePath: file.filePath,
  lineNumber,
  snippet: lineSnippet(file, lineNumber),
  explanation,
  suggestedFix,
  source: "deterministic"
});

export const runDeterministicReview = (files) => {
  const findings = [];
  const directApiFiles = [];

  files.forEach((file) => {
    const lines = file.content.split(/\r?\n/);

    if (lines.length > 450) {
      findings.push(createFinding({
        category: "Code Quality",
        issue: `Large file contains ${lines.length} lines`,
        severity: "medium",
        file,
        explanation: "Large files mix responsibilities and make changes, testing, and onboarding harder.",
        suggestedFix: "Split the file by feature or responsibility while keeping related state and logic together."
      }));
    }

    lines.forEach((line, index) => {
      const lineNumber = index + 1;
      if (/\b(?:eval|Function)\s*\(/.test(line)) {
        findings.push(createFinding({
          category: "Security",
          issue: "Dynamic code execution detected",
          severity: "high",
          file,
          lineNumber,
          explanation: "Executing dynamically constructed code can allow injection when any part of the input is user-controlled.",
          suggestedFix: "Replace dynamic execution with explicit parsing, validation, and a fixed set of supported operations."
        }));
      }

      if (/\b(?:api[_-]?key|secret|password|token)\b\s*[:=]\s*["'`][^"'`$]{12,}["'`]/i.test(line)) {
        findings.push(createFinding({
          category: "Security",
          issue: "Possible hardcoded credential",
          severity: "critical",
          file,
          lineNumber,
          explanation: "A credential-like value appears directly in source code and may be exposed through version control or client bundles.",
          suggestedFix: "Move the value to a server-side environment variable, rotate it, and remove it from repository history."
        }));
      }

      if (/catch\s*\([^)]*\)\s*\{\s*\}/.test(line) || /catch\s*\{\s*\}/.test(line)) {
        findings.push(createFinding({
          category: "Error Handling",
          issue: "Error is silently ignored",
          severity: "medium",
          file,
          lineNumber,
          explanation: "An empty catch block hides failures and makes production problems difficult to diagnose.",
          suggestedFix: "Log safe diagnostic context and return or display an actionable error state."
        }));
      }

      if (/\b(?:axios\.(?:get|post|put|patch|delete)|fetch\s*\()/.test(line) && !/(^|\/)services?\//i.test(file.filePath)) {
        directApiFiles.push(file.filePath);
      }
    });

    const hasAsyncController = /export\s+const\s+\w+\s*=\s*async|export\s+async\s+function/.test(file.content);
    if (/controllers?\//i.test(file.filePath) && hasAsyncController && !/\btry\s*\{/.test(file.content)) {
      findings.push(createFinding({
        category: "Error Handling",
        issue: "Async controller has no visible error boundary",
        severity: "high",
        file,
        explanation: "Unhandled promise failures can terminate a request without a consistent response.",
        suggestedFix: "Wrap controller work in try-catch and return a safe status code and message."
      }));
    }

    const definesRoutes = /\brouter\.(get|post|put|patch|delete)\s*\(/.test(file.content);
    const appearsPublicByDesign = /auth|public|health/i.test(file.filePath);
    if (definesRoutes && !appearsPublicByDesign && !/\b(protect|authenticate|requireAuth|verifyToken|authMiddleware)\b/.test(file.content)) {
      findings.push(createFinding({
        category: "Security",
        issue: "Route file has no detected authentication middleware",
        severity: "high",
        file,
        explanation: "State-changing or private endpoints may be reachable without verifying the caller.",
        suggestedFix: "Apply the project authentication middleware at router level or to every protected route."
      }));
    }
  });

  const uniqueDirectApiFiles = [...new Set(directApiFiles)];
  if (uniqueDirectApiFiles.length > 2) {
    const file = files.find((item) => item.filePath === uniqueDirectApiFiles[0]);
    findings.push(createFinding({
      category: "Maintainability",
      issue: "API request logic is spread across multiple feature files",
      severity: "low",
      file,
      explanation: `Direct requests were detected in ${uniqueDirectApiFiles.length} files, which can duplicate headers and error handling.`,
      suggestedFix: "Keep the configured HTTP client in one service and group endpoint functions by domain."
    }));
  }

  return findings.slice(0, 25);
};

export const normalizeAiFindings = (payload, chunks) => {
  const findings = Array.isArray(payload?.findings) ? payload.findings : [];
  return findings.map((finding) => {
    const chunk = chunks.find((item) => item.filePath === finding.filePath);
    if (!chunk || !categories.includes(finding.category) || !severities.includes(finding.severity)) return null;
    const requestedLine = Number(finding.lineNumber) || chunk.startLine || 1;
    const lineNumber = Math.max(chunk.startLine || 1, Math.min(requestedLine, chunk.endLine || requestedLine));
    return {
      category: finding.category,
      issue: String(finding.issue || "Specific code concern").slice(0, 160),
      severity: finding.severity,
      codeFileId: chunk.codeFileId,
      filePath: chunk.filePath,
      lineNumber,
      snippet: String(finding.snippet || chunk.content.slice(0, 400)).slice(0, 600),
      explanation: String(finding.explanation || "").slice(0, 700),
      suggestedFix: String(finding.suggestedFix || "").slice(0, 700),
      source: "ai"
    };
  }).filter(Boolean);
};

export const groupReviewFindings = (findings) => categories.map((category) => ({
  category,
  findings: findings.filter((finding) => finding.category === category)
}));
