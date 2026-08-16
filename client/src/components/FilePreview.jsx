import { useEffect } from "react";
import { oneDark, resolveSyntaxLanguage, SyntaxHighlighter } from "../utils/syntaxHighlighting";
import EmptyState from "./EmptyState";
import LoadingSpinner from "./LoadingSpinner";

export default function FilePreview({ file, loading, highlight }) {
  useEffect(() => {
    if (!file || !highlight?.startLine) return;
    const timer = setTimeout(() => {
      document.getElementById(`devlens-line-${file._id}-${highlight.startLine}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 80);
    return () => clearTimeout(timer);
  }, [file, highlight?.startLine]);

  if (loading) return <div className="flex min-h-80 items-center justify-center"><LoadingSpinner /></div>;
  if (!file) return <EmptyState title="Choose a file" description="Select a source file to preview its contents." />;
  return (
    <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]">
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="min-w-0"><p className="truncate text-xs font-medium text-slate-200">{file.filePath}</p><p className="mt-1 text-[10px] text-slate-500">Source preview · read only</p></div>
        <div className="flex shrink-0 items-center gap-2"><span className="hidden rounded-md bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-400 sm:block">{file.language}</span><span className="text-[10px] tabular-nums text-slate-500">{file.lineCount} lines</span></div>
      </div>
      <SyntaxHighlighter
        language={resolveSyntaxLanguage(file.language)}
        style={oneDark}
        showLineNumbers
        wrapLines
        lineProps={(lineNumber) => {
          const isHighlighted = highlight && lineNumber >= highlight.startLine && lineNumber <= highlight.endLine;
          return {
            id: `devlens-line-${file._id}-${lineNumber}`,
            style: {
              display: "block",
              background: isHighlighted ? "rgba(249, 115, 22, 0.2)" : "transparent",
              borderLeft: isHighlighted ? "3px solid #f97316" : "3px solid transparent"
            }
          };
        }}
        customStyle={{ margin: 0, padding: "18px", maxHeight: "620px", fontSize: "12px", background: "#020617" }}
      >
        {file.content}
      </SyntaxHighlighter>
    </div>
  );
}
