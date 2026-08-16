import { useRef, useState } from "react";
import { FiArrowLeft, FiCheck, FiCode, FiGithub, FiUploadCloud, FiX } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Button from "../components/Button";
import Input from "../components/Input";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import api, { getErrorMessage } from "../services/api";

export default function ImportRepository() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [tab, setTab] = useState("zip");
  const [file, setFile] = useState(null);
  const [githubUrl, setGithubUrl] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  const chooseFile = (selectedFile) => {
    if (!selectedFile) return;
    if (!selectedFile.name.toLowerCase().endsWith(".zip")) return toast.error("Choose a ZIP file");
    setFile(selectedFile);
  };

  const uploadZip = async () => {
    if (!file) return toast.error("Choose a ZIP file first");
    setLoading(true);
    try {
      const body = new FormData();
      body.append("project", file);
      const response = await api.post("/repositories/upload", body, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success("Repository uploaded. Processing has started.");
      navigate(`/repositories/${response.data.repository._id}`);
    } catch (error) { toast.error(getErrorMessage(error, "Repository upload failed")); }
    finally { setLoading(false); }
  };

  const importGithub = async () => {
    const validUrl = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/?(?:\.git)?$/.test(githubUrl.trim());
    if (!validUrl) return toast.error("Enter a valid public GitHub repository URL");
    setLoading(true);
    try {
      const response = await api.post("/repositories/import", { githubUrl: githubUrl.trim() });
      toast.success("GitHub import started. Progress is now available.");
      navigate(`/repositories/${response.data.repository._id}`);
    } catch (error) { toast.error(getErrorMessage(error, "Repository import failed")); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar />
      <main className="page-shell max-w-3xl py-8 sm:py-10">
        <Link to="/dashboard" className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"><FiArrowLeft /> Back to dashboard</Link>
        <PageHeader eyebrow="New codebase" title="Import a repository" description="Choose a ZIP file or public GitHub repository. DevLens filters useful source code before anything is indexed." />

        <section className="mt-7 overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="border-b border-stone-100 px-5 py-4 sm:px-6"><h2 className="text-sm font-semibold text-slate-900">Repository source</h2><p className="mt-1 text-xs leading-5 text-slate-400">Select how you want to bring the project into DevLens.</p><div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1"><button onClick={() => setTab("zip")} className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${tab === "zip" ? "bg-white text-orange-700 ring-1 ring-stone-200" : "text-slate-500 hover:text-slate-800"}`}><FiUploadCloud /> Upload ZIP</button><button onClick={() => setTab("github")} className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${tab === "github" ? "bg-white text-orange-700 ring-1 ring-stone-200" : "text-slate-500 hover:text-slate-800"}`}><FiGithub /> GitHub URL</button></div></div>

          <div className="p-5 sm:p-6">
            {tab === "zip" ? (
              <div>
                <div onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]); }} onClick={() => inputRef.current?.click()} className={`cursor-pointer rounded-xl border border-dashed px-5 py-9 text-center transition-colors ${dragging ? "border-orange-400 bg-orange-50" : "border-stone-300 bg-stone-50/60 hover:border-orange-300 hover:bg-orange-50/30"}`}><input ref={inputRef} type="file" accept=".zip,application/zip" className="hidden" onChange={(event) => chooseFile(event.target.files[0])} /><span className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-lg text-orange-600"><FiUploadCloud /></span><h3 className="mt-4 text-sm font-semibold text-slate-900">Drop your project ZIP here</h3><p className="mt-1.5 text-xs text-slate-400">Click to browse · maximum 20 MB</p></div>
                {file && <div className="mt-3 flex items-center justify-between rounded-lg border border-stone-200 px-3.5 py-3"><div className="flex min-w-0 items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-orange-50 text-orange-600"><FiCode /></span><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-800">{file.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB · ready to upload</p></div></div><button onClick={() => setFile(null)} className="rounded-md p-2 text-slate-400 transition-colors hover:bg-stone-100 hover:text-slate-700" aria-label="Remove selected ZIP"><FiX /></button></div>}
                <div className="mt-5 flex justify-end"><Button onClick={uploadZip} loading={loading} className="w-full sm:w-auto">Upload and process</Button></div>
              </div>
            ) : (
              <div>
                <div className="flex items-start gap-3 rounded-lg border border-stone-200 bg-stone-50/60 p-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-orange-600 ring-1 ring-stone-200"><FiGithub /></span><div><h3 className="text-xs font-semibold text-slate-800">Public repositories only</h3><p className="mt-1 text-xs leading-5 text-slate-500">Paste a complete GitHub URL. Private repository authentication is not included.</p></div></div>
                <div className="mt-5"><Input label="GitHub repository URL" type="url" placeholder="https://github.com/owner/repository" value={githubUrl} onChange={(event) => setGithubUrl(event.target.value)} /></div>
                <div className="mt-5 flex justify-end"><Button onClick={importGithub} loading={loading} className="w-full sm:w-auto"><FiGithub /> Import repository</Button></div>
              </div>
            )}
          </div>

          <div className="grid gap-px border-t border-stone-100 bg-stone-100 sm:grid-cols-3">{["Scan useful code", "Create semantic index", "Build repository map"].map((item) => <div key={item} className="flex items-center gap-2 bg-stone-50/80 px-4 py-3 text-[11px] font-medium text-slate-500"><FiCheck className="text-orange-500" />{item}</div>)}</div>
        </section>
        <p className="mt-4 text-center text-[11px] leading-5 text-slate-400">Temporary folders are removed after processing. Environment files are never indexed.</p>
      </main>
    </div>
  );
}
