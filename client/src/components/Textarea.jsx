export default function Textarea({ label, className = "", wrapperClassName = "", ...props }) {
  return (
    <label className={`block ${wrapperClassName}`}>
      {label && <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>}
      <textarea className={`focus-ring w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm placeholder:text-slate-400 ${className}`} {...props} />
    </label>
  );
}
