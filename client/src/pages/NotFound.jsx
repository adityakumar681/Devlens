import { FiArrowLeft, FiCompass } from "react-icons/fi";
import { Link } from "react-router-dom";

export default function NotFound() {
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center"><div><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-2xl text-orange-700"><FiCompass /></span><p className="mt-6 text-sm font-bold uppercase tracking-wider text-orange-600">404</p><h1 className="mt-2 text-3xl font-bold tracking-tight">This page is out of view.</h1><p className="mt-3 text-sm text-slate-500">The page you requested does not exist or may have moved.</p><Link to="/" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white"><FiArrowLeft /> Back home</Link></div></main>;
}

