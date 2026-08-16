export default function StatCard({ label, value, icon: Icon, hint, accent = "orange" }) {
  const accentStyles = {
    orange: "border-l-orange-500 bg-orange-50 text-orange-700",
    sky: "border-l-sky-500 bg-sky-50 text-sky-700",
    violet: "border-l-violet-500 bg-violet-50 text-violet-700",
    emerald: "border-l-emerald-500 bg-emerald-50 text-emerald-700"
  };
  const [borderStyle, backgroundStyle, textStyle] = (accentStyles[accent] || accentStyles.orange).split(" ");

  return (
    <div className={`rounded-xl border border-l-2 border-stone-200 ${borderStyle} bg-white p-4`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {Icon && <span className={`rounded-lg p-2 ${backgroundStyle} ${textStyle}`}><Icon size={15} /></span>}
      </div>
      <p className="mt-3 text-xl font-semibold tracking-[-0.03em] text-slate-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}
