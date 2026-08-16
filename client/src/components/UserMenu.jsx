import { useEffect, useRef, useState } from "react";
import { FiBookOpen, FiChevronDown, FiLogOut } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import { useAuthValue as useAuth } from "../context/authContextValue";
import ConfirmModal from "./ConfirmModal";

export default function UserMenu({ compact = false }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const closeMenu = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, []);

  const handleLogout = () => {
    logout();
    setConfirmingLogout(false);
    navigate("/");
  };

  if (!user) return null;
  const initials = user.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "DL";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white p-1.5 pr-2 text-left transition hover:bg-stone-50"
        aria-expanded={open}
        aria-label="Open account menu"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-600 text-[10px] font-semibold text-white">{initials}</span>
        {!compact && <span className="hidden max-w-28 truncate text-xs font-medium text-slate-700 sm:block">{user.name}</span>}
        <FiChevronDown className={`text-xs text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-stone-200 bg-white p-1.5 shadow-[0_16px_40px_-16px_rgba(15,23,42,.28)]">
          <div className="border-b border-stone-100 px-2.5 py-2.5">
            <p className="truncate text-xs font-semibold text-slate-900">{user.name}</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-400">{user.email}</p>
          </div>
          <Link to="/how-to-use" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-stone-50 hover:text-slate-900">
            <FiBookOpen /> How to use DevLens
          </Link>
          <button onClick={() => { setOpen(false); setConfirmingLogout(true); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-orange-50 hover:text-orange-700">
            <FiLogOut /> Log out
          </button>
        </div>
      )}
      <ConfirmModal
        open={confirmingLogout}
        title="Log out of DevLens?"
        description="You will need to sign in again to access your repositories and saved conversations."
        confirmLabel="Log out"
        tone="warning"
        onCancel={() => setConfirmingLogout(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}
