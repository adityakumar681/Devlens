import ReactMarkdown from "react-markdown";
import { normalizeGeneratedMarkdown } from "../utils/markdownUtils";
import { oneDark, resolveSyntaxLanguage, SyntaxHighlighter } from "../utils/syntaxHighlighting";
import MermaidDiagram from "./MermaidDiagram";

export default function MarkdownContent({ content, simpleTables = false }) {
  return (
    <ReactMarkdown
      components={{
        table({ children }) {
          return <div className="markdown-table-scroll"><table>{children}</table></div>;
        },
        pre({ children }) {
          return children;
        },
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || "");
          const language = match?.[1]?.toLowerCase();
          const syntaxLanguage = resolveSyntaxLanguage(language);
          const code = String(children).replace(/\n$/, "");

          if (language === "mermaid") {
            return <MermaidDiagram chart={code} />;
          }

          if (language || code.includes("\n")) {
            return (
              <SyntaxHighlighter style={oneDark} language={syntaxLanguage} PreTag="div" customStyle={{ borderRadius: "12px", margin: "16px 0", maxWidth: "100%", overflowX: "auto", fontSize: "12px" }}>
                {code}
              </SyntaxHighlighter>
            );
          }
          return <code className={className} {...props}>{children}</code>;
        }
      }}
    >
      {normalizeGeneratedMarkdown(content, { simpleTables })}
    </ReactMarkdown>
  );
}
