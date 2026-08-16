import path from "path";

const safeJson = (content) => {
  try {
    return JSON.parse(content);
  } catch {
    return {};
  }
};

const unique = (values) => [...new Set(values.filter(Boolean))];

const includesAny = (values, candidates) => candidates.some((candidate) => values.has(candidate));

const normalizeApiPath = (value = "") => value
  .replace(/\$\{[^}]+}/g, ":param")
  .replace(/:[^/]+/g, ":param")
  .replace(/\/+$/, "") || "/";

const extractPackageDependencies = (files) => {
  const dependencies = new Set();
  files.filter((file) => path.basename(file.filePath) === "package.json").forEach((file) => {
    const packageJson = safeJson(file.content);
    Object.keys({ ...packageJson.dependencies, ...packageJson.devDependencies }).forEach((name) => dependencies.add(name));
  });
  return dependencies;
};

const detectFrameworks = (files, dependencies) => {
  const allContent = files.map((file) => file.content).join("\n").toLowerCase();
  let frontendFramework = "Not detected";
  let backendFramework = "Not detected";
  let database = "Not detected";
  let authentication = "Not detected";

  if (dependencies.has("next")) frontendFramework = "Next.js";
  else if (dependencies.has("react")) frontendFramework = dependencies.has("vite") ? "React + Vite" : "React";
  else if (dependencies.has("vue")) frontendFramework = "Vue";
  else if (dependencies.has("@angular/core")) frontendFramework = "Angular";

  if (dependencies.has("express")) backendFramework = "Express.js";
  else if (dependencies.has("@nestjs/core")) backendFramework = "NestJS";
  else if (allContent.includes("from flask import") || allContent.includes("import flask")) backendFramework = "Flask";
  else if (allContent.includes("from django")) backendFramework = "Django";
  else if (allContent.includes("@springbootapplication")) backendFramework = "Spring Boot";

  if (dependencies.has("mongoose")) database = "MongoDB + Mongoose";
  else if (dependencies.has("mongodb")) database = "MongoDB";
  else if (dependencies.has("@prisma/client")) database = "Prisma";
  else if (includesAny(dependencies, ["pg", "postgres", "sequelize"])) database = "PostgreSQL";
  else if (includesAny(dependencies, ["mysql", "mysql2"])) database = "MySQL";

  if (dependencies.has("jsonwebtoken") || allContent.includes("jwt.sign(") || allContent.includes("jwt.verify(")) authentication = "JWT";
  else if (dependencies.has("passport")) authentication = "Passport.js";
  else if (dependencies.has("firebase")) authentication = "Firebase Authentication";
  else if (allContent.includes("session(")) authentication = "Session-based authentication";

  return { frontendFramework, backendFramework, database, authentication };
};

const extractRouteMounts = (files) => {
  const mounts = [];
  files.forEach((file) => {
    const imports = {};
    file.content.split(/\r?\n/).forEach((line) => {
      const importMatch = line.match(/import\s+([A-Za-z_$][\w$]*)\s+from\s+["'`]([^"'`]+)["'`]/);
      if (importMatch) imports[importMatch[1]] = importMatch[2];
    });
    file.content.split(/\r?\n/).forEach((line) => {
      const mountMatch = line.match(/\bapp\.use\s*\(\s*["'`]([^"'`]+)["'`]\s*,\s*([A-Za-z_$][\w$]*)/);
      if (!mountMatch || !imports[mountMatch[2]]) return;
      mounts.push({ prefix: mountMatch[1], variable: mountMatch[2], importPath: imports[mountMatch[2]], sourceFile: file.filePath });
    });
  });
  return mounts;
};

const routePrefixForFile = (filePath, mounts) => {
  const baseName = path.basename(filePath).replace(/\.[^.]+$/, "");
  const mount = mounts.find((item) => path.basename(item.importPath).replace(/\.[^.]+$/, "") === baseName);
  return mount?.prefix || "";
};

const extractRoutes = (files) => {
  const mounts = extractRouteMounts(files);
  const routes = [];

  files.forEach((file) => {
    const prefix = routePrefixForFile(file.filePath, mounts);
    file.content.split(/\r?\n/).forEach((line, index) => {
      const match = line.match(/\b(?:router|app)\.(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]\s*,\s*(.+)/i);
      if (!match) return;
      const identifiers = match[3].match(/[A-Za-z_$][\w$]*/g) || [];
      routes.push({
        method: match[1].toUpperCase(),
        path: `${prefix}${match[2]}`.replace(/\/+/g, "/"),
        filePath: file.filePath,
        lineNumber: index + 1,
        handler: identifiers.at(-1) || "inline handler"
      });
    });
  });

  return routes;
};

const extractApiCalls = (files) => {
  const calls = [];
  files.forEach((file) => {
    file.content.split(/\r?\n/).forEach((line, index) => {
      const axiosMatch = line.match(/\b(?:api|axios)\.(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]/i);
      const fetchMatch = line.match(/\bfetch\s*\(\s*["'`]([^"'`]+)["'`]/i);
      if (axiosMatch) {
        calls.push({ method: axiosMatch[1].toUpperCase(), path: axiosMatch[2], filePath: file.filePath, lineNumber: index + 1 });
      } else if (fetchMatch) {
        const methodMatch = line.match(/method\s*:\s*["'`](GET|POST|PUT|PATCH|DELETE)["'`]/i);
        calls.push({ method: methodMatch?.[1]?.toUpperCase() || "GET", path: fetchMatch[1], filePath: file.filePath, lineNumber: index + 1 });
      }
    });
  });
  return calls;
};

const connectApiFlow = (apiCalls, routes) => apiCalls.map((call) => {
  const normalizedCall = normalizeApiPath(call.path);
  const route = routes.find((item) => {
    const normalizedRoute = normalizeApiPath(item.path);
    return item.method === call.method && (normalizedRoute.endsWith(normalizedCall) || normalizedCall.endsWith(normalizedRoute));
  });
  if (!route) return null;
  return { sourceFile: call.filePath, method: call.method, path: call.path, routeFile: route.filePath, handler: route.handler };
}).filter(Boolean);

const createSuggestedQuestions = ({ authentication, models, routes, frontendFramework, backendFramework }) => {
  const questions = [];
  if (authentication !== "Not detected") questions.push(`How does ${authentication} authentication work in this codebase?`);
  if (routes.length) questions.push(`Trace the ${routes[0].method} ${routes[0].path} request from frontend to database.`);
  if (models.length) questions.push(`How is the ${models[0]} model created, validated, and updated?`);

  const modifyingRoute = routes.find((route) => ["POST", "PUT", "PATCH", "DELETE"].includes(route.method));
  if (modifyingRoute) questions.push(`Which code handles data changes for ${modifyingRoute.path}?`);
  if (frontendFramework !== "Not detected" && backendFramework !== "Not detected") {
    questions.push(`How does the ${frontendFramework} frontend communicate with the ${backendFramework} backend?`);
  }
  questions.push("Which files are the most important entry points for understanding this project?");
  return unique(questions).slice(0, 6);
};

export const analyzeRepository = (files) => {
  const dependencies = extractPackageDependencies(files);
  const detected = detectFrameworks(files, dependencies);
  const routes = extractRoutes(files);
  const apiCalls = extractApiCalls(files);
  const models = unique(files.flatMap((file) => {
    const isModelFile = /(^|\/)models?\//i.test(file.filePath);
    if (!isModelFile) return [];
    const symbolNames = (file.symbols || []).filter((symbol) => ["class", "function"].includes(symbol.type)).map((symbol) => symbol.name);
    return symbolNames.length ? symbolNames : [path.basename(file.filePath).replace(/\.[^.]+$/, "")];
  }));
  const components = unique(files.flatMap((file) => (file.symbols || []).filter((symbol) => symbol.type === "component").map((symbol) => symbol.name)));
  const entryPoints = unique(files.filter((file) => /(^|\/)(main|index|app|server)\.(js|jsx|ts|tsx|py|java)$/i.test(file.filePath)).map((file) => file.filePath));
  const connections = connectApiFlow(apiCalls, routes);
  const intelligence = {
    ...detected,
    models: models.slice(0, 30),
    components: components.slice(0, 40),
    entryPoints: entryPoints.slice(0, 20),
    apiCount: routes.length,
    routes: routes.slice(0, 100),
    apiCalls: apiCalls.slice(0, 100),
    connections: connections.slice(0, 100)
  };

  return {
    intelligence,
    suggestedQuestions: createSuggestedQuestions({ ...detected, models, routes })
  };
};

export const formatArchitectureContext = (repository) => JSON.stringify({
  repository: {
    name: repository.name,
    sourceType: repository.sourceType,
    githubUrl: repository.githubUrl || "",
    totalFiles: repository.totalFiles,
    totalLines: repository.totalLines,
    languages: repository.languages instanceof Map
      ? Object.fromEntries(repository.languages)
      : repository.languages || {}
  },
  detectedStack: {
    frontend: repository.intelligence?.frontendFramework,
    backend: repository.intelligence?.backendFramework,
    database: repository.intelligence?.database,
    authentication: repository.intelligence?.authentication
  },
  entryPoints: repository.intelligence?.entryPoints || [],
  models: repository.intelligence?.models || [],
  components: repository.intelligence?.components || [],
  routes: repository.intelligence?.routes || [],
  frontendApiCalls: repository.intelligence?.apiCalls || [],
  verifiedConnections: repository.intelligence?.connections || []
}, null, 2);

const extractEnvironmentVariableNames = (files) => {
  const names = new Set();
  const patterns = [
    /\bprocess\.env\.([A-Z][A-Z0-9_]*)/g,
    /\bprocess\.env\[["']([A-Z][A-Z0-9_]*)["']\]/g,
    /\bimport\.meta\.env\.([A-Z][A-Z0-9_]*)/g,
    /^\s*([A-Z][A-Z0-9_]*)\s*=/gm
  ];

  files.forEach((file) => {
    patterns.forEach((pattern) => {
      for (const match of file.content?.matchAll(pattern) || []) names.add(match[1]);
    });
  });
  return [...names].sort();
};

const extractPackageDetails = (files) => files
  .filter((file) => path.basename(file.filePath) === "package.json")
  .map((file) => {
    const packageJson = safeJson(file.content);
    return {
      filePath: file.filePath,
      packageName: packageJson.name || "",
      description: packageJson.description || "",
      scripts: packageJson.scripts || {},
      dependencies: packageJson.dependencies || {},
      devDependencies: packageJson.devDependencies || {}
    };
  });

export const formatDocumentationContext = (repository, filePaths, configurationFiles) => JSON.stringify({
  repositoryFacts: JSON.parse(formatArchitectureContext(repository)),
  packageFiles: extractPackageDetails(configurationFiles),
  environmentVariableNames: extractEnvironmentVariableNames(configurationFiles),
  indexedFilePaths: filePaths.map((file) => file.filePath).sort().slice(0, 300)
}, null, 2);
