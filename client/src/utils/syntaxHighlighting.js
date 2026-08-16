import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import bash from "react-syntax-highlighter/dist/esm/languages/prism/bash";
import c from "react-syntax-highlighter/dist/esm/languages/prism/c";
import cpp from "react-syntax-highlighter/dist/esm/languages/prism/cpp";
import css from "react-syntax-highlighter/dist/esm/languages/prism/css";
import java from "react-syntax-highlighter/dist/esm/languages/prism/java";
import javascript from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
import json from "react-syntax-highlighter/dist/esm/languages/prism/json";
import jsx from "react-syntax-highlighter/dist/esm/languages/prism/jsx";
import markdown from "react-syntax-highlighter/dist/esm/languages/prism/markdown";
import markup from "react-syntax-highlighter/dist/esm/languages/prism/markup";
import python from "react-syntax-highlighter/dist/esm/languages/prism/python";
import scss from "react-syntax-highlighter/dist/esm/languages/prism/scss";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import typescript from "react-syntax-highlighter/dist/esm/languages/prism/typescript";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

const languages = {
  bash, c, cpp, css, java, javascript, json, jsx, markdown, markup, python, scss, tsx, typescript
};

Object.entries(languages).forEach(([name, definition]) => {
  SyntaxHighlighter.registerLanguage(name, definition);
});

const aliases = {
  js: "javascript",
  ts: "typescript",
  py: "python",
  html: "markup",
  xml: "markup",
  md: "markdown",
  shell: "bash",
  sh: "bash",
  "c++": "cpp",
  "c/c++ header": "cpp",
  "c++ header": "cpp"
};

export const resolveSyntaxLanguage = (language = "") => {
  const normalized = language.toLowerCase();
  const resolved = aliases[normalized] || normalized;
  return languages[resolved] ? resolved : undefined;
};

export { oneDark, SyntaxHighlighter };
