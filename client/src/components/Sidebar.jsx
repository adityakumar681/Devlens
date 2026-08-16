import { useState } from "react";
import { FiArrowLeft, FiBookOpen, FiChevronLeft, FiChevronRight, FiCode, FiFileText, FiHome, FiMessageSquare, FiPlus, FiSettings, FiShield, FiX } from "react-icons/fi";
import { Link } from "react-router-dom";
import { BrandMark } from "./BrandLogo";

const items = [
  { id: "overview", label: "Overview", icon: FiHome },
  { id: "chat", label: "AI Chat", icon: FiMessageSquare },
  { id: "files", label: "Files", icon: FiFileText },
  { id: "readme", label: "Generate README", icon: FiBookOpen },
  { id: "architecture", label: "Architecture", icon: FiCode },
  { id: "review", label: "Code Review", icon: FiShield },
  { id: "settings", label: "Settings", icon: FiSettings }
];

export default function Sidebar({ repository, activeSection, onChange, open, onClose }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("devlens_sidebar_collapsed") === "true");

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      localStorage.setItem("devlens_sidebar_collapsed", String(!value));
      return !value;
    });
  };

  return (
    <>
      {open && <button className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-stone-200 bg-white transition-all duration-200 lg:static lg:z-auto lg:translate-x-0 ${collapsed ? "lg:w-[72px]" : "lg:w-64"} ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className={`flex h-16 items-center justify-between border-b border-stone-200 px-5 ${collapsed ? "lg:justify-center lg:px-3" : ""}`}>
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark className="h-8 w-8 shrink-0" />
            <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}><p className="text-[11px] font-medium text-slate-400">DevLens</p><p className="truncate text-xs font-semibold">{repository.name}</p></div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close sidebar"><FiX /></button>
        </div>
        <nav className="flex-1 overflow-y-auto p-2.5">
          <div className="mb-3 space-y-1 border-b border-slate-100 pb-3">
            <Link
              to="/dashboard"
              onClick={onClose}
              title={collapsed ? "All repositories" : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-stone-50 hover:text-slate-900 ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : ""}`}
            >
              <FiArrowLeft className="shrink-0 text-base" /> <span className={collapsed ? "lg:hidden" : ""}>All repositories</span>
            </Link>
            <Link
              to="/import"
              onClick={onClose}
              title={collapsed ? "Import repository" : undefined}
              className={`flex w-full items-center gap-3 rounded-lg bg-orange-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-orange-700 ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : ""}`}
            >
              <FiPlus className="shrink-0 text-base" /> <span className={collapsed ? "lg:hidden" : ""}>Import repository</span>
            </Link>
          </div>
          <div className="space-y-1">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => { onChange(item.id); onClose(); }}
              title={collapsed ? item.label : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : ""} ${activeSection === item.id ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:bg-stone-50 hover:text-slate-900"}`}
            >
              <item.icon className="shrink-0 text-base" /> <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
            </button>
          ))}
          </div>
        </nav>
        <div className="border-t border-stone-200 p-2.5">
          <button onClick={toggleCollapsed} className="hidden w-full items-center justify-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-slate-500 hover:bg-stone-50 hover:text-slate-900 lg:flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {collapsed ? <FiChevronRight /> : <><FiChevronLeft /><span>Collapse sidebar</span></>}
          </button>
        </div>
      </aside>
    </>
  );
}
