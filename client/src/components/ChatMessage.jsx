import { FiCode, FiUser } from "react-icons/fi";
import MarkdownContent from "./MarkdownContent";
import SourceReference from "./SourceReference";

export default function ChatMessage({ message, onOpenSource }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex items-start gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-600 text-xs text-white"><FiCode /></span>}
      <div className={`${isUser ? "max-w-[85%] rounded-2xl rounded-br-md border border-orange-200 bg-white px-4 py-3 text-slate-800" : "min-w-0 flex-1 px-1 py-1"}`}>
        {!isUser && <p className="mb-2.5 text-[11px] font-semibold text-orange-700">DevLens</p>}
        {isUser ? <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p> : <div className="markdown"><MarkdownContent content={message.content} /></div>}
        {!isUser && message.sources?.length > 0 && (
          <div className="mt-5 border-t border-stone-100 pt-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Sources</p>
            <div className="grid items-start gap-2 sm:grid-cols-2">{message.sources.slice(0, 6).map((source, index) => <SourceReference key={`${source.filePath}-${index}`} source={source} onOpen={onOpenSource} />)}</div>
          </div>
        )}
      </div>
      {isUser && <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-orange-200 bg-orange-50 text-xs text-orange-600"><FiUser /></span>}
    </div>
  );
}
