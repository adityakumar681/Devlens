import { FiFile } from "react-icons/fi";
import EmptyState from "./EmptyState";

export default function FileList({ files, selectedFileId, onSelect }) {
  if (!files.length) return <EmptyState title="No matching files" description="Try a different file name or path." />;
  return (
    <div className="divide-y divide-stone-100">
      {files.map((file) => {
        const pathParts = file.filePath.split("/");
        const fileName = file.fileName || pathParts.pop();
        const directory = pathParts.join("/");
        const selected = selectedFileId === file._id;
        return (
          <button
            key={file._id}
            onClick={() => onSelect(file)}
            className={`flex w-full items-center gap-3 border-l-2 px-3 py-3 text-left transition-colors ${selected ? "border-l-orange-500 bg-orange-50/60" : "border-l-transparent hover:bg-stone-50"}`}
          >
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs ${selected ? "bg-white text-orange-600 ring-1 ring-orange-100" : "bg-stone-100 text-slate-400"}`}><FiFile /></span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate text-xs font-medium ${selected ? "text-slate-950" : "text-slate-700"}`}>{fileName}</span>
              <span className="mt-1 block truncate text-[10px] text-slate-400">{directory || file.language} · {file.lineCount} lines</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
