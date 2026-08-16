import { FiArrowRight } from "react-icons/fi";
import { Link, NavLink } from "react-router-dom";
import { useAuthValue as useAuth } from "../context/authContextValue";
import BrandLogo from "./BrandLogo";
import UserMenu from "./UserMenu";

export default function Navbar() {
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="page-shell flex h-[60px] items-center justify-between">
        <Link to="/" aria-label="DevLens home" className="flex items-center">
          <BrandLogo className="h-9 w-auto" />
        </Link>
        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <NavLink to="/dashboard" className={({ isActive }) => `hidden rounded-lg px-3 py-2 text-xs font-medium sm:block ${isActive ? "bg-orange-50 text-orange-700" : "text-slate-600 hover:text-slate-900"}`}>Dashboard</NavLink>
              <UserMenu />
            </>
          ) : (
            <>
              <Link to="/login" className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-950">Log in</Link>
              <Link to="/register" className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-orange-700">Get started <FiArrowRight size={13} /></Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
