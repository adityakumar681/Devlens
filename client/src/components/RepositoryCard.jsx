import { FiArrowRight, FiFileText, FiGithub, FiTrash2, FiUploadCloud } from "react-icons/fi";
import { Link } from "react-router-dom";

const formatNumber = (value = 0) => new Intl.NumberFormat("en", { notation: value >= 10000 ? "compact" : "standard" }).format(value);

export default function RepositoryCard({ repository, onDelete }) {
  const languageNames = Object.keys(repository.languages || {}).slice(0, 3);
  const SourceIcon = repository.sourceType === "github" ? FiGithub : FiUploadCloud;
  const sourceLabel = repository.sourceType === "github" ? "GitHub" : "ZIP upload";
  const apiCount = repository.intelligence?.apiCount || 0;
  const isProcessing = repository.status === "processing";
  const isFailed = repository.status === "failed";

  return (
    <article className="group self-start overflow-hidden rounded-xl border border-t-2 border-stone-200 border-t-orange-500 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-x-stone-300 hover:border-b-stone-300 hover:shadow-[0_18px_36px_-28px_rgba(15,23,42,.42)]">
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-500">
            <SourceIcon className="shrink-0 text-orange-600" />
            <span>{sourceLabel}</span>
          </div>
          <time className="shrink-0 text-[11px] text-slate-400" dateTime={repository.createdAt}>
            {new Date(repository.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
          </time>
        </div>

        <h2 className="mt-4 truncate text-[15px] font-semibold tracking-[-0.02em] text-slate-950" title={repository.name}>{repository.name}</h2>

        <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-stone-100 py-3.5">
          <div><dt className="text-[10px] font-medium text-slate-400">Files</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{formatNumber(repository.totalFiles)}</dd></div>
          <div><dt className="text-[10px] font-medium text-slate-400">Lines</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{formatNumber(repository.totalLines)}</dd></div>
          <div><dt className="text-[10px] font-medium text-slate-400">API routes</dt><dd className="mt-1 text-sm font-semibold text-slate-800">{formatNumber(apiCount)}</dd></div>
        </dl>

        {languageNames.length > 0 && (
          <p className="mt-3 truncate text-xs text-slate-500">
            <FiFileText className="mr-1.5 inline text-slate-400" />{languageNames.join(" · ")}
          </p>
        )}

        {isProcessing && (
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between gap-3 text-[11px] text-slate-500"><span className="truncate">{repository.progress?.message || "Processing repository"}</span><span>{repository.progress?.percentage || 0}%</span></div>
            <div className="h-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-orange-500 transition-all" style={{ width: `${Math.max(repository.progress?.percentage || 0, 3)}%` }} /></div>
          </div>
        )}

        {isFailed && <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">Repository processing failed</p>}
      </div>

      <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50/40 px-5 py-3">
        <Link to={`/repositories/${repository._id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 transition group-hover:gap-2 hover:text-orange-800">
          {isProcessing ? "View progress" : "Open workspace"} <FiArrowRight />
        </Link>
        <button onClick={() => onDelete(repository)} className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${repository.name}`}><FiTrash2 /></button>
      </div>
    </article>
  );
}
