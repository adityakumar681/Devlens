import { useState } from "react";
import { FiArrowUpRight, FiChevronDown, FiCode, FiFileText } from "react-icons/fi";

export default function SourceReference({ source, onOpen }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const startLine = source.startLine || source.lineNumber || 1;
  const endLine = source.endLine || startLine;
  return (
    <div className="self-start overflow-hidden rounded-lg border border-orange-100 bg-white text-left">
      <button onClick={() => onOpen?.(source)} className="flex w-full items-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-600 transition hover:bg-orange-50 hover:text-orange-700">
        <FiFileText className="shrink-0 text-orange-600" />
        <span className="min-w-0 flex-1 truncate">{source.filePath}</span>
        <span className="shrink-0 text-[10px] text-slate-400">L{startLine}{endLine > startLine ? `–${endLine}` : ""}</span>
        <FiArrowUpRight className="shrink-0" />
      </button>
      {(source.symbolName || source.snippet) && <div className="border-t border-stone-100">
        <button type="button" onClick={() => setPreviewOpen((value) => !value)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:bg-stone-50"><FiCode /><span className="min-w-0 flex-1 truncate">{source.symbolName ? `${source.symbolType || "symbol"}: ${source.symbolName}` : "Preview snippet"}</span><FiChevronDown className={`shrink-0 transition ${previewOpen ? "rotate-180" : ""}`} /></button>
        {previewOpen && source.snippet && <pre className="max-h-40 overflow-auto bg-slate-950 p-3 text-[11px] leading-5 text-slate-200"><code>{source.snippet}</code></pre>}
      </div>}
    </div>
  );
}
