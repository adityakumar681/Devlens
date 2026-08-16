/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from "react";
import { FiCheckCircle, FiClock, FiFolder, FiPlus, FiSearch } from "react-icons/fi";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import Button from "../components/Button";
import ConfirmModal from "../components/ConfirmModal";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import RepositoryCard from "../components/RepositoryCard";
import { useAuthValue as useAuth } from "../context/authContextValue";
import { useRepositoryValue as useRepositories } from "../context/repositoryContextValue";
import { getErrorMessage } from "../services/api";

export default function Dashboard() {
  const { user } = useAuth();
  const { repositories, loading, fetchRepositories, deleteRepository } = useRepositories();
  const [repositoryToDelete, setRepositoryToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => { fetchRepositories().catch((error) => toast.error(getErrorMessage(error, "Could not load repositories"))); }, []);
  const visibleRepositories = repositories.filter((repo) => repo.name.toLowerCase().includes(search.toLowerCase()));
  const readyCount = repositories.filter((repo) => repo.status === "ready").length;
  const processingCount = repositories.filter((repo) => repo.status === "processing").length;
  const dashboardStats = [
    { label: "Repositories", value: repositories.length, icon: FiFolder, color: "border-t-orange-500 bg-orange-50 text-orange-700" },
    { label: "Ready to explore", value: readyCount, icon: FiCheckCircle, color: "border-t-emerald-500 bg-emerald-50 text-emerald-700" },
    { label: "Processing", value: processingCount, icon: FiClock, color: "border-t-sky-500 bg-sky-50 text-sky-700" }
  ];

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteRepository(repositoryToDelete._id);
      toast.success("Repository deleted");
      setRepositoryToDelete(null);
    } catch (error) { toast.error(getErrorMessage(error, "Delete failed")); }
    finally { setDeleting(false); }
  };

  return (
    <div className="min-h-screen bg-stone-50/70">
      <Navbar />
      <main className="page-shell py-8 sm:py-10">
        <PageHeader eyebrow="Your workspace" title={`Welcome, ${user.name.split(" ")[0]}`} description="Explore imported projects, monitor processing, and continue understanding your code." action={<Link to="/import"><Button><FiPlus /> Import repository</Button></Link>} />

        {repositories.length > 0 && (
          <>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {dashboardStats.map((stat) => (
                <article key={stat.label} className="rounded-xl border border-t-2 border-stone-200 bg-white p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                      <p className="mt-1.5 text-2xl font-semibold tracking-[-0.04em] text-slate-950">{stat.value}</p>
                    </div>
                    <span className={`flex h-9 w-9 items-center justify-center rounded-lg border-t-2 ${stat.color}`}><stat.icon size={16} /></span>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-4 border-b border-stone-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold tracking-[-0.02em] text-slate-950">Your repositories</h2>
                <p className="mt-1 text-xs text-slate-500">Open a workspace or find a project by name.</p>
              </div>
              <label className="relative block w-full sm:w-72">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search repositories" className="focus-ring w-full rounded-lg border border-stone-200 bg-white py-2.5 pl-10 pr-4 text-sm" />
              </label>
            </div>
          </>
        )}

        <div className={repositories.length > 0 ? "mt-5" : "mt-8"}>
          {loading ? <div className="flex min-h-64 items-center justify-center"><LoadingSpinner /></div> : repositories.length === 0 ? <EmptyState icon={FiPlus} title="No repositories yet" description="Upload a ZIP file or import a public GitHub repository to create your first codebase workspace." action={<Link to="/import"><Button>Import your first repository</Button></Link>} /> : visibleRepositories.length === 0 ? <EmptyState title="No repositories found" description="Try a different repository name." /> : <div className="grid items-start gap-5 sm:grid-cols-2 xl:grid-cols-3">{visibleRepositories.map((repository) => <RepositoryCard key={repository._id} repository={repository} onDelete={setRepositoryToDelete} />)}</div>}
        </div>
      </main>
      <ConfirmModal open={Boolean(repositoryToDelete)} title="Delete repository?" description={`This permanently deletes ${repositoryToDelete?.name || "this repository"}, its indexed source code, and all related chat history.`} loading={deleting} onCancel={() => setRepositoryToDelete(null)} onConfirm={confirmDelete} />
    </div>
  );
}
