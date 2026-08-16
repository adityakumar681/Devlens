/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FiActivity, FiAlertCircle, FiArrowUp, FiBookOpen, FiCheck, FiChevronLeft, FiChevronRight, FiClipboard, FiClock, FiCode,
  FiDatabase, FiFileText, FiGithub, FiKey, FiLayers, FiMenu, FiMessageSquare, FiPlus,
  FiRefreshCw, FiSearch, FiServer, FiShield, FiTrash2, FiUploadCloud, FiZap
} from "react-icons/fi";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import Button from "../components/Button";
import ChatMessage from "../components/ChatMessage";
import ConfirmModal from "../components/ConfirmModal";
import EmptyState from "../components/EmptyState";
import FileList from "../components/FileList";
import FilePreview from "../components/FilePreview";
import LoadingSpinner from "../components/LoadingSpinner";
import MarkdownContent from "../components/MarkdownContent";
import Sidebar from "../components/Sidebar";
import SourceReference from "../components/SourceReference";
import StatCard from "../components/StatCard";
import Textarea from "../components/Textarea";
import UserMenu from "../components/UserMenu";
import { useRepositoryValue as useRepositories } from "../context/repositoryContextValue";
import api, { getErrorMessage } from "../services/api";
import { normalizeGeneratedMarkdown } from "../utils/markdownUtils";

const fallbackSuggestions = [
  "Where is authentication handled?",
  "Explain the main API request flow.",
  "Which database models are available?",
  "What should I explain in an interview?"
];

export default function RepositoryWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { selectedRepository, loading, fetchRepository, deleteRepository } = useRepositories();
  const [activeSection, setActiveSection] = useState("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [repositoryToDelete, setRepositoryToDelete] = useState(false);
  const [deletingRepository, setDeletingRepository] = useState(false);
  const [sourceTarget, setSourceTarget] = useState(null);
  const [draftQuestion, setDraftQuestion] = useState("");

  const loadConversations = async () => {
    const response = await api.get(`/conversations/${id}`);
    setConversations(response.data.conversations);
    return response.data.conversations;
  };

  useEffect(() => {
    const loadWorkspace = async () => {
      try {
        const repository = await fetchRepository(id);
        if (repository.status === "ready") {
          const loaded = await loadConversations();
          if (loaded.length) setCurrentConversation(loaded[0]);
        }
      } catch (error) {
        toast.error(getErrorMessage(error, "Could not open repository"));
        navigate("/dashboard");
      }
    };
    loadWorkspace();
  }, [id]);

  useEffect(() => {
    if (selectedRepository?.status !== "processing") return undefined;
    let cancelled = false;
    let timeout;

    const pollRepository = async () => {
      try {
        const repository = await fetchRepository(id, { silent: true });
        if (cancelled) return;
        if (repository.status === "ready") {
          const loaded = await loadConversations();
          if (loaded.length) setCurrentConversation(loaded[0]);
          toast.success("Repository intelligence is ready");
          return;
        }
        if (repository.status === "processing") timeout = setTimeout(pollRepository, 1500);
      } catch (error) {
        if (!cancelled) toast.error(getErrorMessage(error, "Could not refresh processing status"));
      }
    };

    timeout = setTimeout(pollRepository, 800);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [selectedRepository?.status, id]);

  const openSource = (source) => {
    setSourceTarget({ ...source, requestId: Date.now() });
    setActiveSection("files");
  };

  const askSuggestedQuestion = (question) => {
    setDraftQuestion(question);
    setActiveSection("chat");
  };

  const reprocessRepository = async () => {
    await api.post(`/repositories/${id}/reprocess`);
    return fetchRepository(id, { silent: true });
  };

  const handleDeleteRepository = async () => {
    setDeletingRepository(true);
    try {
      await deleteRepository(id);
      toast.success("Repository deleted");
      navigate("/dashboard");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete repository"));
    } finally {
      setDeletingRepository(false);
    }
  };

  if (loading || !selectedRepository || selectedRepository._id !== id) {
    return <div className="flex min-h-screen items-center justify-center bg-stone-50"><LoadingSpinner /></div>;
  }

  const repository = selectedRepository;
  const sectionProps = { repository, conversations, currentConversation, setCurrentConversation, loadConversations };
  const isUnavailable = repository.status !== "ready";

  return (
    <div className="flex h-screen overflow-hidden bg-stone-50">
      <Sidebar repository={repository} activeSection={activeSection} onChange={setActiveSection} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-stone-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-stone-100 lg:hidden" aria-label="Open sidebar"><FiMenu /></button>
            <div className="min-w-0"><p className="truncate text-sm font-semibold capitalize text-slate-900">{activeSection === "readme" ? "Generate README" : activeSection === "review" ? "Codebase review" : activeSection}</p><p className="hidden text-xs text-slate-400 sm:block">{repository.name}</p></div>
          </div>
          <UserMenu compact />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          {isUnavailable ? <ProcessingSection repository={repository} onReprocess={reprocessRepository} /> : (
            <>
              {activeSection === "overview" && <OverviewSection {...sectionProps} onNavigate={setActiveSection} onAskQuestion={askSuggestedQuestion} onReprocess={reprocessRepository} />}
              {activeSection === "chat" && <ChatSection {...sectionProps} draftQuestion={draftQuestion} clearDraft={() => setDraftQuestion("")} onOpenSource={openSource} />}
              {activeSection === "files" && <FilesSection repository={repository} sourceTarget={sourceTarget} />}
              {activeSection === "readme" && <GenerationSection repository={repository} type="readme" onOpenSource={openSource} onSaved={() => fetchRepository(id)} />}
              {activeSection === "architecture" && <GenerationSection repository={repository} type="architecture" onOpenSource={openSource} onSaved={() => fetchRepository(id)} />}
              {activeSection === "review" && <ReviewSection repository={repository} onOpenSource={openSource} onSaved={() => fetchRepository(id)} />}
              {activeSection === "settings" && <SettingsSection repository={repository} onDelete={() => setRepositoryToDelete(true)} />}
            </>
          )}
        </main>
      </div>
      <ConfirmModal open={repositoryToDelete} title="Delete repository?" description={`This permanently deletes ${repository.name}, all indexed source code, and every conversation.`} loading={deletingRepository} onCancel={() => setRepositoryToDelete(false)} onConfirm={handleDeleteRepository} />
    </div>
  );
}

function SectionShell({ title, description, action, children }) {
  return <div className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-7"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><h1 className="text-xl font-semibold tracking-[-0.02em] text-slate-950">{title}</h1>{description && <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}</div>{action}</div><div className="mt-6">{children}</div></div>;
}

function ProcessingSection({ repository, onReprocess }) {
  const progress = repository.progress || {};
  const stagePercentage = progress.percentage || 0;
  const failed = repository.status === "failed";
  const [retrying, setRetrying] = useState(false);
  const stage = progress.stage || "queued";
  const overallPercentage = Math.round({
    queued: 3,
    scanning: 5 + (stagePercentage * 0.15),
    chunking: 20 + (stagePercentage * 0.1),
    embedding: 30 + (stagePercentage * 0.6),
    saving: 90 + (stagePercentage * 0.06),
    analyzing: 97,
    complete: 100
  }[stage] || 3);

  const steps = [
    { id: "scanning", label: "Scan source files", detail: "Filter and inspect useful code", icon: FiSearch },
    { id: "chunking", label: "Create code chunks", detail: "Preserve symbols and line ranges", icon: FiCode },
    { id: "embedding", label: "Generate embeddings", detail: "Prepare semantic repository search", icon: FiZap },
    { id: "preparing", label: "Prepare intelligence", detail: "Save analysis and repository map", icon: FiDatabase }
  ];
  const stageOrder = { queued: -1, scanning: 0, chunking: 1, embedding: 2, saving: 3, analyzing: 3, complete: 4 };
  const activeIndex = stageOrder[stage] ?? -1;

  const retryProcessing = async () => {
    setRetrying(true);
    try {
      await onReprocess();
      toast.success("Repository reprocessing started");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not reprocess repository"));
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-3xl items-center px-4 py-10 sm:px-6">
      <div className="w-full overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="border-b border-stone-100 px-5 py-6 sm:px-7 sm:py-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${failed ? "bg-red-50 text-red-600" : "bg-orange-50 text-orange-600"}`}>
                {!failed && <span className="absolute inset-0 animate-ping rounded-xl bg-orange-100 opacity-50" />}
                {failed ? <FiAlertCircle className="relative text-lg" /> : <FiActivity className="relative text-lg" />}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-orange-600">Repository setup</p>
                <h1 className="mt-1 truncate text-xl font-semibold tracking-[-0.025em] text-slate-950">{failed ? "Processing interrupted" : repository.name}</h1>
                <p className="mt-1.5 max-w-xl text-sm leading-6 text-slate-500" aria-live="polite">{progress.message || "Preparing your repository"}</p>
              </div>
            </div>
            {!failed && <span className="shrink-0 rounded-full border border-orange-100 bg-orange-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-orange-700">{overallPercentage}%</span>}
          </div>

          {!failed && <div className="mt-6"><div className="h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="relative h-full rounded-full bg-orange-500 transition-[width] duration-700 ease-out" style={{ width: `${Math.max(overallPercentage, 3)}%` }}><span className="absolute inset-y-0 right-0 w-8 animate-pulse bg-gradient-to-r from-transparent to-orange-300" /></div></div><div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-slate-400"><span>Overall progress</span><span className="capitalize">{stage.replace("_", " ")}</span></div></div>}

          {failed && <Button className="mt-5" onClick={retryProcessing} loading={retrying}><FiRefreshCw /> Retry processing</Button>}
        </div>

        <div className="px-5 py-3 sm:px-7">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const complete = index < activeIndex || stage === "complete";
            const active = index === activeIndex;
            return <div key={step.id} className={`flex items-center gap-3.5 border-b border-stone-100 py-3.5 last:border-0 ${!active && !complete ? "opacity-50" : ""}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm ${complete ? "bg-emerald-50 text-emerald-600" : active ? "bg-orange-50 text-orange-600" : "bg-stone-100 text-slate-400"}`}>{complete ? <FiCheck /> : <StepIcon className={active ? "animate-pulse" : ""} />}</span><div className="min-w-0 flex-1"><p className={`text-sm font-medium ${active || complete ? "text-slate-800" : "text-slate-500"}`}>{step.label}</p><p className="mt-0.5 truncate text-xs text-slate-400">{step.detail}</p></div><span className={`shrink-0 text-[11px] font-medium ${complete ? "text-emerald-600" : active ? "text-orange-600" : "text-slate-400"}`}>{complete ? "Done" : active ? "In progress" : "Waiting"}</span></div>;
          })}
        </div>

        {!failed && <div className="border-t border-stone-100 bg-stone-50/70 px-5 py-3 text-center text-xs text-slate-400 sm:px-7">Progress updates automatically. You can leave this page and return later.</div>}
      </div>
    </div>
  );
}

function OverviewSection({ repository, conversations, onNavigate, onAskQuestion, onReprocess }) {
  const [refreshing, setRefreshing] = useState(false);
  const languages = Object.entries(repository.languages || {}).sort((a, b) => b[1] - a[1]);
  const intelligence = repository.intelligence || {};
  const SourceIcon = repository.sourceType === "github" ? FiGithub : FiUploadCloud;
  const languageTotal = languages.reduce((total, [, count]) => total + count, 0);
  const questionCount = conversations.reduce((total, item) => total + item.messages.filter((message) => message.role === "user").length, 0);

  const refreshAnalysis = async () => {
    setRefreshing(true);
    try {
      await onReprocess();
      toast.success("Repository analysis refresh started");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not refresh repository analysis"));
    } finally {
      setRefreshing(false);
    }
  };

  const intelligenceItems = [
    { label: "Frontend", value: intelligence.frontendFramework || "Not detected", icon: FiLayers, border: "border-t-orange-500", iconStyle: "bg-orange-50 text-orange-700" },
    { label: "Backend", value: intelligence.backendFramework || "Not detected", icon: FiServer, border: "border-t-sky-500", iconStyle: "bg-sky-50 text-sky-700" },
    { label: "Database", value: intelligence.database || "Not detected", icon: FiDatabase, border: "border-t-violet-500", iconStyle: "bg-violet-50 text-violet-700" },
    { label: "Authentication", value: intelligence.authentication || "Not detected", icon: FiKey, border: "border-t-emerald-500", iconStyle: "bg-emerald-50 text-emerald-700" }
  ];

  return (
    <SectionShell
      title={repository.name}
      description="Detected stack, verified API structure, and the most useful starting points for this codebase."
      action={(
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button variant="secondary" onClick={refreshAnalysis} loading={refreshing} loadingLabel="Refreshing…"><FiRefreshCw /> Refresh analysis</Button>
          <Button onClick={() => onNavigate("chat")}><FiMessageSquare /> Ask a question</Button>
        </div>
      )}
    >
      <section aria-label="Detected technology stack">
        <div className="mb-3 flex items-end justify-between gap-4">
          <div><h2 className="text-sm font-semibold text-slate-950">Detected stack</h2><p className="mt-1 text-xs text-slate-400">Inferred from repository files, imports, and configuration.</p></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {intelligenceItems.map((item) => (
            <article key={item.label} className={`rounded-xl border border-t-2 border-stone-200 ${item.border} bg-white p-4`}>
              <div className="flex items-center gap-3">
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.iconStyle}`}><item.icon size={15} /></span>
                <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.label}</p><p className="mt-1 truncate text-sm font-semibold text-slate-900" title={item.value}>{item.value}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Source files" value={repository.totalFiles.toLocaleString()} icon={FiFileText} hint="Supported files indexed" accent="orange" />
        <StatCard label="Total lines" value={repository.totalLines.toLocaleString()} icon={FiCode} hint="Across indexed files" accent="sky" />
        <StatCard label="API routes" value={intelligence.apiCount || 0} icon={FiZap} hint="Detected from route definitions" accent="violet" />
        <StatCard label="Questions asked" value={questionCount} icon={FiMessageSquare} hint="Saved in chat history" accent="emerald" />
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <CodebaseMap intelligence={intelligence} />
        <aside className="self-start overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
            <div><h2 className="text-sm font-semibold text-slate-950">Repository details</h2><p className="mt-1 text-xs text-slate-400">Current index information</p></div>
            {repository.githubUrl && <a href={repository.githubUrl} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-orange-100 px-2.5 py-1.5 text-[11px] font-semibold text-orange-700 hover:bg-orange-50"><FiGithub /> Open</a>}
          </div>
          <dl className="grid grid-cols-2 divide-x divide-stone-100 border-b border-stone-100 text-sm">
            <div className="px-5 py-3"><dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Source</dt><dd className="mt-1.5 flex items-center gap-2 text-xs font-semibold capitalize text-slate-800"><SourceIcon className="text-orange-600" />{repository.sourceType}</dd></div>
            <div className="px-5 py-3"><dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Created</dt><dd className="mt-1.5 text-xs font-semibold text-slate-800">{new Date(repository.createdAt).toLocaleDateString()}</dd></div>
          </dl>
          <div className="px-5 py-4">
            <div className="flex items-center justify-between"><h3 className="text-xs font-semibold text-slate-800">Primary languages</h3><span className="text-[10px] text-slate-400">{languages.length} detected</span></div>
            <div className="mt-3 space-y-2.5">
              {languages.slice(0, 3).map(([language, count]) => {
                const percentage = languageTotal ? Math.max(Math.round((count / languageTotal) * 100), 1) : 0;
                return <div key={language}><div className="mb-1.5 flex items-center justify-between gap-3 text-[11px]"><span className="truncate font-medium text-slate-600">{language}</span><span className="shrink-0 tabular-nums text-slate-400">{percentage}%</span></div><div className="h-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-orange-500" style={{ width: `${percentage}%` }} /></div></div>;
              })}
              {!languages.length && <p className="text-xs text-slate-400">No language data detected.</p>}
            </div>
          </div>
        </aside>
      </div>

      <section className="mt-6 overflow-hidden rounded-xl border border-stone-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-sm text-orange-600"><FiZap /></span><div><h2 className="text-sm font-semibold text-slate-900">Questions worth asking</h2><p className="mt-0.5 text-xs text-slate-400">Suggested from this repository’s detected structure</p></div></div>
          <span className="hidden text-[11px] font-medium text-slate-400 sm:block">Open in AI chat</span>
        </div>
        <div className="grid gap-px bg-stone-100 md:grid-cols-2">{(repository.suggestedQuestions?.length ? repository.suggestedQuestions : fallbackSuggestions).map((question, index, questions) => <button key={question} onClick={() => onAskQuestion(question)} className={`group flex min-h-16 items-center gap-3 bg-white px-5 py-3.5 text-left transition-colors hover:bg-orange-50/50 ${questions.length % 2 === 1 && index === questions.length - 1 ? "md:col-span-2" : ""}`}><span className="text-[10px] font-semibold tabular-nums text-slate-300">{String(index + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1 text-sm font-medium leading-5 text-slate-700 group-hover:text-slate-950">{question}</span><FiChevronRight className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-500" /></button>)}</div>
      </section>
    </SectionShell>
  );
}

function CodebaseMap({ intelligence }) {
  const [activeMapSection, setActiveMapSection] = useState("entryPoints");
  const sections = [
    { id: "entryPoints", title: "Entry points", icon: FiZap, values: intelligence.entryPoints || [] },
    { id: "models", title: "Data models", icon: FiDatabase, values: intelligence.models || [] },
    { id: "components", title: "Components", icon: FiLayers, values: (intelligence.components || []).slice(0, 12) },
    { id: "flows", title: "API flows", icon: FiServer, values: (intelligence.connections || []).slice(0, 10) }
  ];
  const activeSection = sections.find((section) => section.id === activeMapSection) || sections[0];
  const ActiveIcon = activeSection.icon;

  return (
    <section className="self-start overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
        <div><h2 className="text-sm font-semibold text-slate-900">Codebase map</h2><p className="mt-0.5 text-xs text-slate-400">Detected directly from source structure</p></div>
        <FiCode className="text-orange-500" />
      </div>
      <div className="overflow-x-auto border-b border-stone-100" role="tablist" aria-label="Codebase map categories">
        <div className="flex min-w-max px-2">
          {sections.map((section) => {
            const SectionIcon = section.icon;
            const selected = activeSection.id === section.id;
            return <button key={section.id} type="button" role="tab" aria-selected={selected} onClick={() => setActiveMapSection(section.id)} className={`relative flex items-center gap-2 px-3 py-3 text-xs font-medium transition ${selected ? "text-orange-700" : "text-slate-500 hover:text-slate-900"}`}><SectionIcon /><span>{section.title}</span><span className={`rounded px-1.5 py-0.5 text-[10px] ${selected ? "bg-orange-50 text-orange-700" : "bg-stone-100 text-slate-400"}`}>{section.values.length}</span>{selected && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-orange-500" />}</button>;
          })}
        </div>
      </div>
      <div className="p-5" role="tabpanel">
        <div className="mb-4 flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-md bg-orange-50 text-xs text-orange-600"><ActiveIcon /></span><div><p className="text-xs font-semibold text-slate-800">{activeSection.title}</p><p className="text-[10px] text-slate-400">{activeSection.values.length} detected</p></div></div>
        {activeSection.id === "flows" ? (
          activeSection.values.length ? <div className="divide-y divide-stone-100 rounded-lg border border-stone-200 px-3">{activeSection.values.map((connection, index) => <div key={`${connection.method}-${connection.path}-${index}`} className="grid gap-1 py-3 text-xs sm:grid-cols-[70px_1fr_auto] sm:items-center"><span className="font-mono font-semibold text-orange-700">{connection.method}</span><span className="truncate font-mono text-slate-700">{connection.path}</span><span className="truncate text-[11px] text-slate-400">{connection.handler || connection.routeFile}</span></div>)}</div> : <p className="rounded-lg border border-dashed border-stone-200 p-4 text-xs text-slate-400">No frontend-to-route API flows detected.</p>
        ) : (
          activeSection.values.length ? <div className="grid gap-2 sm:grid-cols-2">{activeSection.values.map((value, index, values) => <div key={value} className={`flex min-w-0 items-center gap-2 rounded-lg border border-stone-200 px-3 py-2.5 ${values.length % 2 === 1 && index === values.length - 1 ? "sm:col-span-2" : ""}`}><ActiveIcon className="shrink-0 text-orange-500" /><span className="truncate font-mono text-xs text-slate-700" title={value}>{value}</span></div>)}</div> : <p className="rounded-lg border border-dashed border-stone-200 p-4 text-xs text-slate-400">No {activeSection.title.toLowerCase()} detected.</p>
        )}
      </div>
    </section>
  );
}

function ChatSection({ repository, conversations, currentConversation, setCurrentConversation, loadConversations, draftQuestion, clearDraft, onOpenSource }) {
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(() => window.innerWidth >= 768 && localStorage.getItem("devlens_chat_history_open") !== "false");
  const bottomRef = useRef(null);
  const messages = currentConversation?.messages || [];

  const toggleHistory = () => {
    setHistoryOpen((value) => {
      localStorage.setItem("devlens_chat_history_open", String(!value));
      return !value;
    });
  };

  const selectConversation = (conversation) => {
    setCurrentConversation(conversation);
    if (window.innerWidth < 768) setHistoryOpen(false);
  };

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length, sending]);
  useEffect(() => { if (draftQuestion) { setQuestion(draftQuestion); clearDraft(); } }, [draftQuestion]);

  const sendQuestion = async () => {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || sending) return;
    setQuestion("");
    setSending(true);
    const previousConversation = currentConversation;
    const optimisticMessages = [...messages, { role: "user", content: trimmedQuestion, sources: [] }];
    setCurrentConversation(currentConversation ? { ...currentConversation, messages: optimisticMessages } : { _id: null, title: trimmedQuestion, messages: optimisticMessages });

    try {
      const response = await api.post("/ai/ask", { repositoryId: repository._id, question: trimmedQuestion, conversationId: currentConversation?._id });
      setCurrentConversation(response.data.conversation);
      await loadConversations();
    } catch (error) {
      toast.error(getErrorMessage(error, "Question failed"));
      setCurrentConversation(previousConversation || null);
    } finally {
      setSending(false);
    }
  };

  const deleteConversation = async () => {
    setDeleting(true);
    try {
      await api.delete(`/conversations/${conversationToDelete._id}`);
      const updated = await loadConversations();
      setCurrentConversation(updated[0] || null);
      setConversationToDelete(null);
      toast.success("Conversation deleted");
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete conversation"));
    } finally {
      setDeleting(false);
    }
  };

  const suggestions = repository.suggestedQuestions?.length ? repository.suggestedQuestions : fallbackSuggestions;
  return (
    <div className="relative flex h-full min-h-[calc(100vh-4rem)] flex-col bg-white">
      <div className="flex min-h-14 items-center gap-2 border-b border-stone-200 bg-white px-3 py-2 sm:px-5">
        <button type="button" onClick={toggleHistory} className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${historyOpen ? "border-orange-200 bg-orange-50 text-orange-700" : "border-transparent text-slate-500 hover:border-stone-200 hover:bg-stone-50 hover:text-slate-900"}`} aria-label={historyOpen ? "Collapse chat history" : "Open chat history"}><FiClock /><span className="hidden sm:inline">History</span>{historyOpen && <FiChevronLeft className="hidden md:block" />}</button>
        <Button variant="secondary" onClick={() => setCurrentConversation(null)} className="rounded-lg px-3 py-2 text-xs"><FiPlus /> New chat</Button>
        <p className="min-w-0 flex-1 truncate px-2 text-center text-xs font-medium text-slate-600">{currentConversation?.title || `Ask about ${repository.name}`}</p>
        {currentConversation?._id && <button onClick={() => setConversationToDelete(currentConversation)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete conversation"><FiTrash2 /></button>}
      </div>

      <div className="relative flex min-h-0 flex-1">
        {historyOpen && <button type="button" className="absolute inset-0 z-20 bg-slate-950/20 md:hidden" onClick={toggleHistory} aria-label="Close chat history" />}
        {historyOpen && (
          <aside className="absolute inset-y-0 left-0 z-30 flex w-72 shrink-0 flex-col border-r border-stone-200 bg-stone-50/80 md:static md:z-auto" aria-label="Chat history">
            <div className="flex items-center justify-between border-b border-stone-200 bg-white/70 px-4 py-3"><div><p className="text-xs font-semibold text-slate-800">Chat history</p><p className="mt-0.5 text-[10px] text-slate-400">{conversations.length} saved</p></div><button type="button" onClick={toggleHistory} className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700" aria-label="Collapse chat history"><FiChevronLeft /></button></div>
            <div className="flex-1 overflow-y-auto p-2">
              {conversations.length ? conversations.map((conversation) => {
                const active = currentConversation?._id === conversation._id;
                return <button key={conversation._id} type="button" onClick={() => selectConversation(conversation)} className={`mb-1 w-full rounded-lg border px-3 py-2.5 text-left transition ${active ? "border-orange-200 bg-white text-slate-900" : "border-transparent text-slate-600 hover:border-stone-200 hover:bg-white"}`}><p className="truncate text-xs font-medium">{conversation.title}</p><p className="mt-1 text-[10px] text-slate-400">{new Date(conversation.updatedAt || conversation.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p></button>;
              }) : <div className="px-3 py-8 text-center"><FiMessageSquare className="mx-auto text-slate-300" /><p className="mt-2 text-xs text-slate-400">No saved conversations yet</p></div>}
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto px-4 py-7 sm:px-6 sm:py-9"><div className="mx-auto max-w-3xl">{!messages.length && <div className="mx-auto max-w-2xl py-5 sm:py-8"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-200 bg-white text-orange-600"><FiMessageSquare /></span><h1 className="mt-5 text-lg font-semibold tracking-[-0.025em] text-slate-950">What would you like to understand?</h1><p className="mt-2 text-sm leading-6 text-slate-500">Ask about a flow, symbol, route, model, or component. Answers include clickable source references.</p><div className="mt-6 grid gap-2 sm:grid-cols-2">{suggestions.slice(0, 4).map((suggestion) => <button key={suggestion} onClick={() => setQuestion(suggestion)} className="group flex min-h-16 items-center justify-between rounded-xl border border-stone-200 border-l-2 border-l-orange-400 bg-white px-4 py-3 text-left text-xs font-medium leading-5 text-slate-600 transition hover:-translate-y-0.5 hover:border-orange-300 hover:text-slate-900"><span>{suggestion}</span><FiChevronRight className="shrink-0 text-slate-300 group-hover:text-orange-500" /></button>)}</div></div>}<div className="space-y-6">{messages.map((message, index) => <ChatMessage key={`${message.role}-${index}`} message={message} onOpenSource={onOpenSource} />)}{sending && <div className="flex items-center gap-3 px-1 py-2 text-xs text-slate-500"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600"><LoadingSpinner size="small" light /></span><div><p className="font-medium text-slate-700">DevLens is thinking</p><p className="mt-0.5 text-[11px] text-slate-400">Finding the strongest source matches…</p></div></div>}<div ref={bottomRef} /></div></div></div>
          <div className="shrink-0 border-t border-stone-200 bg-white/95 px-3 py-2.5 backdrop-blur sm:px-5"><div className="mx-auto flex max-w-3xl items-center gap-1 rounded-full border border-orange-300 bg-white p-1 pl-4 transition focus-within:border-orange-500"><Textarea aria-label="Ask about this repository" rows="1" wrapperClassName="min-w-0 flex-1" value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendQuestion(); } }} placeholder={`Ask about ${repository.name}`} className="h-8 max-h-24 min-h-0 border-0 bg-transparent px-0 py-1.5 text-[13px] leading-5 shadow-none placeholder:text-slate-400 focus:ring-0" /><button type="button" onClick={sendQuestion} disabled={sending || !question.trim()} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-600 text-sm text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300" aria-label="Send question">{sending ? <LoadingSpinner size="small" light /> : <FiArrowUp />}</button></div><p className="mx-auto mt-1.5 max-w-3xl text-center text-[10px] text-slate-400">Press Enter to send · Shift + Enter for a new line</p></div>
        </div>
      </div>
      <ConfirmModal open={Boolean(conversationToDelete)} title="Delete conversation?" description="This removes the complete question and answer history for this conversation." loading={deleting} onCancel={() => setConversationToDelete(null)} onConfirm={deleteConversation} />
    </div>
  );
}

function FilesSection({ repository, sourceTarget }) {
  const [files, setFiles] = useState([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [loadingPreview, setLoadingPreview] = useState(false);

  useEffect(() => {
    api.get(`/repositories/${repository._id}/files`).then((response) => setFiles(response.data.files)).catch((error) => toast.error(getErrorMessage(error, "Could not load files"))).finally(() => setLoadingFiles(false));
  }, [repository._id]);

  const selectFile = async (file, target = null) => {
    if (!file) return;
    setLoadingPreview(true);
    try {
      const response = await api.get(`/repositories/${repository._id}/files`, { params: { fileId: file._id } });
      setSelectedFile(response.data.file);
      setHighlight(target ? { startLine: target.startLine || target.lineNumber || 1, endLine: target.endLine || target.startLine || target.lineNumber || 1 } : null);
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not preview file"));
    } finally {
      setLoadingPreview(false);
    }
  };

  useEffect(() => {
    if (!sourceTarget || !files.length) return;
    const file = files.find((item) => item._id === sourceTarget.codeFileId || item.filePath === sourceTarget.filePath);
    if (file) selectFile(file, sourceTarget);
  }, [sourceTarget?.requestId, files.length]);

  useEffect(() => {
    if (search.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      return undefined;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const response = await api.get(`/repositories/${repository._id}/search`, { params: { q: search.trim() } });
        setSearchResults(response.data.results);
      } catch (error) {
        toast.error(getErrorMessage(error, "Code search failed"));
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [search, repository._id]);

  const visibleFiles = useMemo(() => files.filter((file) => file.filePath.toLowerCase().includes(search.toLowerCase())), [files, search]);
  const selectSearchResult = (result) => {
    const file = files.find((item) => item._id === result.codeFileId || item.filePath === result.filePath);
    selectFile(file, result);
  };

  return (
    <SectionShell title="Source explorer" description="Find files, symbols, routes, components, and exact references without opening a full IDE.">
      <div className="grid min-h-[620px] overflow-hidden rounded-xl border border-stone-200 bg-white lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="border-b border-stone-200 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between px-4 pb-2 pt-4"><div><h2 className="text-xs font-semibold text-slate-800">Repository files</h2><p className="mt-0.5 text-[11px] text-slate-400">{files.length} indexed files</p></div><FiFileText className="text-orange-500" /></div>
          <div className="border-b border-stone-100 px-3 pb-3 pt-2"><label className="relative block"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search files or symbols" className="focus-ring w-full rounded-lg border border-stone-200 bg-stone-50/70 py-2.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white" /></label><p className="mt-2 px-1 text-[10px] text-slate-400">Try a function, class, route, or API path</p></div>
          <div className="max-h-80 overflow-y-auto lg:max-h-[620px]">{loadingFiles ? <div className="flex h-40 items-center justify-center"><LoadingSpinner /></div> : search.trim().length >= 2 ? <SymbolSearchResults results={searchResults} loading={searching} onSelect={selectSearchResult} /> : <FileList files={visibleFiles} selectedFileId={selectedFile?._id} onSelect={selectFile} />}</div>
        </aside>
        <div className="min-w-0 bg-stone-50/70 p-3 sm:p-4"><FilePreview file={selectedFile} loading={loadingPreview} highlight={highlight} /></div>
      </div>
    </SectionShell>
  );
}

function SymbolSearchResults({ results, loading, onSelect }) {
  if (loading) return <div className="flex h-40 items-center justify-center"><LoadingSpinner /></div>;
  if (!results.length) return <EmptyState title="No symbols found" description="Try a function, class, component, route, API path, or filename." />;
  return <div className="divide-y divide-stone-100">{results.map((result, index) => <button key={`${result.filePath}-${result.lineNumber}-${index}`} onClick={() => onSelect(result)} className="w-full px-4 py-3.5 text-left transition-colors hover:bg-orange-50/50"><div className="flex items-center gap-2"><span className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${result.matchType === "definition" ? "bg-orange-50 text-orange-700" : "bg-stone-100 text-slate-500"}`}>{result.matchType}</span>{result.symbolName && <span className="truncate font-mono text-xs font-medium text-slate-800">{result.symbolName}</span>}</div><p className="mt-1.5 truncate text-[11px] text-slate-500">{result.filePath}:{result.lineNumber}</p><pre className="mt-2 line-clamp-2 overflow-hidden whitespace-pre-wrap text-[10px] leading-4 text-slate-400">{result.snippet}</pre></button>)}</div>;
}

const generationConfig = {
  readme: { title: "README", description: "A saved Markdown guide generated from indexed setup files, routes, and project structure.", endpoint: "/ai/generate-readme", button: "Generate README", icon: FiBookOpen, empty: "No README generated yet", savedField: "generatedReadme" },
  architecture: { title: "Architecture", description: "A saved explanation built from detected routes, frontend calls, models, and entry points.", endpoint: "/ai/explain-architecture", button: "Explain architecture", icon: FiCode, empty: "No architecture explanation yet", savedField: "architectureExplanation" }
};

function GenerationSection({ repository, type, onOpenSource, onSaved }) {
  const config = generationConfig[type];
  const savedArtifact = repository[config.savedField] || {};
  const [content, setContent] = useState(savedArtifact.content || "");
  const [sources, setSources] = useState(savedArtifact.sources || []);
  const [updatedAt, setUpdatedAt] = useState(savedArtifact.updatedAt || null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = async () => {
    setGenerating(true);
    try {
      const response = await api.post(config.endpoint, { repositoryId: repository._id });
      setContent(normalizeGeneratedMarkdown(response.data.content, { simpleTables: true }));
      setSources(response.data.sources || []);
      setUpdatedAt(response.data.updatedAt || new Date().toISOString());
      await onSaved?.();
      toast.success(`${config.title} saved`);
    } catch (error) {
      toast.error(getErrorMessage(error, "Generation failed"));
    } finally {
      setGenerating(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(normalizeGeneratedMarkdown(content, { simpleTables: true }));
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 1800);
  };

  const actions = (
    <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
      {content && (
        <Button variant="secondary" onClick={copy} className="min-w-0 flex-1 whitespace-nowrap sm:flex-none">
          {copied ? <FiCheck /> : <FiClipboard />} {copied ? "Copied" : "Copy"}
        </Button>
      )}
      <Button onClick={generate} loading={generating} className="min-w-0 flex-1 whitespace-nowrap sm:flex-none">
        <config.icon /> {content ? "Regenerate" : config.button}
      </Button>
    </div>
  );

  return (
    <SectionShell title={config.title} description={config.description} action={actions}>
      {updatedAt && <p className="mb-3 break-words text-[11px] text-slate-400">Saved {new Date(updatedAt).toLocaleString()}</p>}

      {generating && !content ? (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white px-5 text-center sm:min-h-96">
          <LoadingSpinner />
          <p className="mt-4 text-sm font-medium leading-6 text-slate-600">Combining detected structure with relevant source…</p>
        </div>
      ) : content ? (
        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_260px]">
          <article className="min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-white p-4 sm:p-6 lg:p-7">
            <div className="markdown generated-document min-w-0 max-w-none">
              <MarkdownContent content={content} simpleTables />
            </div>
          </article>

          <aside className="min-w-0 space-y-2" aria-label={`${config.title} source context`}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Source context</p>
            {sources.length ? sources.slice(0, 8).map((source, index) => (
              <SourceReference key={`${source.filePath}-${index}`} source={source} onOpen={onOpenSource} />
            )) : <p className="rounded-lg border border-dashed border-stone-200 bg-white p-3 text-xs text-slate-400">No source references returned.</p>}
          </aside>
        </div>
      ) : (
        <EmptyState icon={config.icon} title={config.empty} description="Generate an analysis grounded in indexed repository facts and source code." action={<Button onClick={generate}>{config.button}</Button>} />
      )}
    </SectionShell>
  );
}

function ReviewSection({ repository, onOpenSource, onSaved }) {
  const [review, setReview] = useState(repository.codebaseReview || null);
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const response = await api.post("/ai/review-codebase", { repositoryId: repository._id });
      setReview(response.data.review);
      await onSaved?.();
      toast.success("Codebase review saved");
    } catch (error) {
      toast.error(getErrorMessage(error, "Codebase review failed"));
    } finally {
      setLoading(false);
    }
  };

  const reviewAction = (
    <Button
      variant="accent"
      onClick={generate}
      loading={loading}
      loadingLabel="Reviewing…"
      className="w-full sm:w-auto"
    >
      <FiShield /> {review ? "Run review again" : "Run code review"}
    </Button>
  );

  return (
    <SectionShell
      title="Codebase review"
      description="Saved, source-linked findings grouped by security, quality, architecture, error handling, and maintainability."
      action={reviewAction}
    >
      {review?.updatedAt && (
        <p className="mb-3 flex items-center gap-1.5 text-[11px] text-slate-400">
          <FiClock /> Saved {new Date(review.updatedAt).toLocaleString()}
        </p>
      )}

      {loading && !review ? (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="h-0.5 w-full overflow-hidden bg-orange-100">
            <span className="block h-full w-1/3 animate-[review-progress_1.4s_ease-in-out_infinite] bg-orange-500" />
          </div>
          <div className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600">
              <FiShield size={19} />
            </span>
            <h2 className="mt-4 text-sm font-semibold text-slate-900">Reviewing the codebase</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">Running deterministic checks and preparing source-linked findings.</p>
            <div className="mt-5 flex items-center gap-2 text-xs font-medium text-orange-700"><LoadingSpinner size="small" /> This may take a moment</div>
          </div>
        </div>
      ) : review ? (
        <div>
          <div className="rounded-xl border border-t-2 border-stone-200 border-t-orange-500 bg-white p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600"><FiShield /></span>
              <div>
                <p className="text-sm font-semibold text-slate-950">{review.totalFindings} findings · {review.aiAssisted ? "AI-assisted" : "Deterministic review"}</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{review.summary}</p>
                <p className="mt-2 text-xs font-medium text-orange-700">{review.disclaimer}</p>
              </div>
            </div>
          </div>

          <div className="mt-7 space-y-8">
            {review.categories.map((group) => (
              <section key={group.category}>
                <div className="mb-3 flex items-center justify-between border-b border-stone-200 pb-3">
                  <h2 className="text-sm font-semibold text-slate-950">{group.category}</h2>
                  <span className="rounded-md bg-stone-100 px-2 py-1 text-[10px] font-semibold text-slate-500">{group.findings.length} findings</span>
                </div>
                {group.findings.length ? (
                  <div className="space-y-3">
                    {group.findings.map((finding, index) => (
                      <ReviewFinding key={`${finding.filePath}-${finding.lineNumber}-${index}`} finding={finding} onOpenSource={onOpenSource} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-stone-300 bg-white p-4 text-sm text-slate-400">No specific findings in this category.</div>
                )}
              </section>
            ))}
          </div>
        </div>
      ) : (
        <EmptyState
          icon={FiShield}
          title="No review generated yet"
          description="Run specific checks and an AI-assisted review without claiming a security guarantee."
          action={<Button variant="accent" onClick={generate}><FiShield /> Run code review</Button>}
        />
      )}
    </SectionShell>
  );
}

function ReviewFinding({ finding, onOpenSource }) {
  const severityStyles = {
    critical: "border-l-red-500 bg-red-50 text-red-700",
    high: "border-l-orange-500 bg-orange-50 text-orange-700",
    medium: "border-l-amber-500 bg-amber-50 text-amber-700",
    low: "border-l-slate-400 bg-slate-100 text-slate-600"
  };
  const severityStyle = severityStyles[finding.severity] || severityStyles.low;

  return (
    <article className={`rounded-xl border border-l-2 border-stone-200 bg-white p-4 sm:p-5 ${severityStyle.split(" ")[0]}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase ${severityStyle.split(" ").slice(1).join(" ")}`}>{finding.severity}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{finding.source}</span>
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900">{finding.issue}</h3>
      <button onClick={() => onOpenSource({ ...finding, startLine: finding.lineNumber, endLine: finding.lineNumber + 4 })} className="mt-2 inline-flex max-w-full items-center gap-1.5 break-all text-left text-xs font-medium text-orange-700 hover:underline">
        <FiFileText className="shrink-0" /> {finding.filePath}:{finding.lineNumber}
      </button>
      <pre className="mt-3 max-h-44 overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-5 text-slate-200"><code>{finding.snippet}</code></pre>
      <div className="mt-4 grid gap-4 text-sm md:grid-cols-2">
        <div><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Why it matters</p><p className="mt-1.5 leading-6 text-slate-600">{finding.explanation}</p></div>
        <div><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Suggested fix</p><p className="mt-1.5 leading-6 text-slate-600">{finding.suggestedFix}</p></div>
      </div>
    </article>
  );
}

function SettingsSection({ repository, onDelete }) {
  const details = [
    ["Repository name", repository.name],
    ["Source", repository.sourceType === "github" ? "GitHub repository" : "ZIP upload"],
    ["Indexed files", repository.totalFiles.toLocaleString()],
    ["Created", new Date(repository.createdAt).toLocaleString()]
  ];

  return <SectionShell title="Repository settings" description="Review repository metadata and manage permanently stored data."><div className="max-w-3xl space-y-5"><section className="overflow-hidden rounded-xl border border-stone-200 bg-white"><div className="flex items-center gap-3 border-b border-stone-100 px-5 py-4"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-sm text-orange-600"><FiDatabase /></span><div><h2 className="text-sm font-semibold text-slate-900">Repository information</h2><p className="mt-0.5 text-xs text-slate-400">Read-only details from the current index</p></div></div><dl className="divide-y divide-stone-100 px-5">{details.map(([label, value]) => <div key={label} className="grid gap-1 py-3.5 text-sm sm:grid-cols-[160px_1fr] sm:items-center"><dt className="text-xs font-medium text-slate-400">{label}</dt><dd className="break-words text-sm font-medium text-slate-800">{value}</dd></div>)}</dl></section><section className="overflow-hidden rounded-xl border border-red-200 bg-white"><div className="flex items-center justify-between gap-4 border-b border-red-100 px-5 py-4"><div><h2 className="text-sm font-semibold text-red-900">Delete repository</h2><p className="mt-0.5 text-xs text-red-600/70">Permanent action</p></div><FiTrash2 className="text-red-500" /></div><div className="px-5 py-5"><p className="max-w-2xl text-sm leading-6 text-slate-500">Deletes indexed source files, semantic chunks, generated documentation, and every saved conversation associated with this repository.</p><Button variant="danger" onClick={onDelete} className="mt-4"><FiTrash2 /> Delete repository</Button></div></section></div></SectionShell>;
}
