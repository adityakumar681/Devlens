import { FiArrowRight, FiBookOpen, FiCode, FiFileText, FiGithub, FiMessageSquare, FiUploadCloud } from "react-icons/fi";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";

const steps = [
  { icon: FiUploadCloud, title: "Import a codebase", text: "Upload a ZIP or paste a public GitHub repository URL. DevLens indexes supported source files and ignores secrets and generated folders." },
  { icon: FiMessageSquare, title: "Ask focused questions", text: "Ask about a flow, route, model, component, function, or exact symbol. More specific questions produce stronger source matches." },
  { icon: FiFileText, title: "Follow source citations", text: "Open any citation to jump to the referenced file and highlighted line range. Use symbol search to find definitions and references." },
  { icon: FiBookOpen, title: "Save repository knowledge", text: "Generate a README, architecture explanation, and structured review. DevLens saves the latest result to the repository." }
];

export default function HowToUse() {
  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />
      <main className="page-shell max-w-5xl py-10 sm:py-14">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-orange-600">DevLens guide</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-slate-950">Understand a repository without getting lost.</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">A short workflow for getting grounded answers, navigating source files, and creating documentation you can revisit later.</p>
        </div>

        <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-stone-200 bg-stone-200 sm:grid-cols-2">
          {steps.map((step, index) => (
            <section key={step.title} className="bg-white p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600"><step.icon /></span>
                <span className="text-xs font-medium text-slate-300">0{index + 1}</span>
              </div>
              <h2 className="mt-5 text-base font-semibold text-slate-900">{step.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">{step.text}</p>
            </section>
          ))}
        </div>

        <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center rounded-2xl border border-stone-200 bg-white p-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><FiCode className="text-orange-600" /> Best questions are concrete</div>
            <p className="mt-2 text-sm leading-6 text-slate-500">Try “How does POST /api/auth/login reach the User model?” or “Where is loginUser defined and used?” instead of a broad one-word query.</p>
          </div>
          <Link to="/dashboard" className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-orange-700">Open dashboard <FiArrowRight /></Link>
        </div>

        <p className="mt-6 flex items-center gap-2 text-xs text-slate-400"><FiGithub /> Public GitHub imports only in the current version.</p>
      </main>
    </div>
  );
}
