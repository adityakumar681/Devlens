import { createPortal } from "react-dom";
import { FiAlertTriangle, FiX } from "react-icons/fi";
import Button from "./Button";

export default function ConfirmModal({ open, title, description, confirmLabel = "Delete", tone = "danger", loading, onCancel, onConfirm }) {
  if (!open) return null;
  const isDanger = tone === "danger";
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-[0_24px_70px_-28px_rgba(15,23,42,.5)] sm:p-6">
        <div className="flex items-start gap-4">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isDanger ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-600"}`}><FiAlertTriangle /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
          </div>
          <button onClick={onCancel} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close modal"><FiX /></button>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>Cancel</Button>
          <Button variant={isDanger ? "danger" : "primary"} onClick={onConfirm} loading={loading} loadingLabel="Please wait…">{confirmLabel}</Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
