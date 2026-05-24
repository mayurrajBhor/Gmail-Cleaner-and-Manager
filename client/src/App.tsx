import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { api } from "./lib/api";
import type {
  Analysis,
  CategoryCleanupResult,
  CleanPolicy,
  CleanRun,
  DashboardAnalytics,
  EmailDetail as EmailDetailType,
  EmailSummary,
  Mailbox,
  PriorityEmail,
  SenderGroup,
  SmartCleanRun,
  User
} from "./types";
import { AnalyticsPanel } from "./components/AnalyticsPanel";
import { AuthScreen } from "./components/AuthScreen";
import { CleanerPanel } from "./components/CleanerPanel";
import { EmailDetail } from "./components/EmailDetail";
import { EmailList } from "./components/EmailList";
import { FilterBar, type FilterState } from "./components/FilterBar";
import { PriorityPanel } from "./components/PriorityPanel";
import { Sidebar } from "./components/Sidebar";
import { SenderSegregationPanel } from "./components/SenderSegregationPanel";
import { SmartCleanPanel } from "./components/SmartCleanPanel";
import { TopBar } from "./components/TopBar";

const defaultFilters: FilterState = {
  sender: "",
  query: "",
  dateFrom: "",
  dateTo: "",
  attachments: false,
  unread: false,
  important: false
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("theme") === "dark");
  const [mailbox, setMailbox] = useState<Mailbox>("inbox");
  const [filters, setFilters] = useState(defaultFilters);
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>();
  const [emailsLoading, setEmailsLoading] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<EmailDetailType | null>(null);
  const [selectedSummary, setSelectedSummary] = useState<EmailSummary | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [replyDraft, setReplyDraft] = useState("");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [priorityEmails, setPriorityEmails] = useState<PriorityEmail[]>([]);
  const [priorityLoading, setPriorityLoading] = useState(false);
  const [senderGroups, setSenderGroups] = useState<SenderGroup[]>([]);
  const [senderLoading, setSenderLoading] = useState(false);
  const [busySender, setBusySender] = useState<string | null>(null);
  const [policy, setPolicy] = useState<CleanPolicy | null>(null);
  const [policyLoading, setPolicyLoading] = useState(false);
  const [cleanRun, setCleanRun] = useState<CleanRun | null>(null);
  const [cleanerBusy, setCleanerBusy] = useState(false);
  const [categoryRun, setCategoryRun] = useState<CategoryCleanupResult | null>(null);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [digestBusy, setDigestBusy] = useState(false);
  const [smartRun, setSmartRun] = useState<SmartCleanRun | null>(null);
  const [smartBusy, setSmartBusy] = useState(false);
  const [smartMailbox, setSmartMailbox] = useState<Mailbox>("all");
  const [smartMaxScan, setSmartMaxScan] = useState(500);
  const [smartUseAi, setSmartUseAi] = useState(true);
  const [notice, setNotice] = useState<{ type: "ok" | "error"; message: string } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    api
      .me()
      .then(({ user: sessionUser }) => setUser(sessionUser))
      .catch((error) => setNotice({ type: "error", message: error.message }))
      .finally(() => setSessionLoading(false));
  }, []);

  const query = useMemo(
    () => ({
      mailbox,
      sender: filters.sender,
      query: filters.query,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      attachments: filters.attachments,
      unread: filters.unread,
      important: filters.important
    }),
    [filters, mailbox]
  );

  const loadEmails = useCallback(
    async (mode: "reset" | "append" = "reset") => {
      if (!user) return;
      setEmailsLoading(true);
      try {
        const response = await api.emails({
          ...query,
          maxResults: 100,
          pageToken: mode === "append" ? nextPageToken : undefined
        });
        setEmails((current) => (mode === "append" ? [...current, ...response.emails] : response.emails));
        setNextPageToken(response.nextPageToken);
        if (mode === "reset") {
          setCheckedIds([]);
          setSelectedEmail(null);
          setSelectedSummary(null);
          setAnalysis(null);
          setReplyDraft("");
        }
      } catch (error) {
        setNotice({ type: "error", message: error instanceof Error ? error.message : "Email load failed" });
      } finally {
        setEmailsLoading(false);
      }
    },
    [nextPageToken, query, user]
  );

  const loadAnalytics = useCallback(async () => {
    if (!user) return;
    setAnalyticsLoading(true);
    try {
      setAnalytics(await api.analytics());
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Analytics failed" });
    } finally {
      setAnalyticsLoading(false);
    }
  }, [user]);

  const loadPriority = useCallback(async () => {
    if (!user) return;
    setPriorityLoading(true);
    try {
      const response = await api.priority();
      setPriorityEmails(response.emails);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Priority inbox failed" });
    } finally {
      setPriorityLoading(false);
    }
  }, [user]);

  const loadPolicy = useCallback(async () => {
    if (!user) return;
    setPolicyLoading(true);
    try {
      const response = await api.policy();
      setPolicy(response.policy);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Policy load failed" });
    } finally {
      setPolicyLoading(false);
    }
  }, [user]);

  const loadSenders = useCallback(async () => {
    if (!user) return;
    setSenderLoading(true);
    try {
      const response = await api.senderGroups({ mailbox: "all", maxScan: 500, limit: 40 });
      setSenderGroups(response.senders);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Sender grouping failed" });
    } finally {
      setSenderLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadEmails("reset");
  }, [mailbox, user]);

  useEffect(() => {
    if (!user) return;
    void loadAnalytics();
    void loadPriority();
    void loadPolicy();
    void loadSenders();
  }, [user, loadAnalytics, loadPolicy, loadPriority, loadSenders]);

  const refreshAll = async () => {
    await Promise.all([loadEmails("reset"), loadAnalytics(), loadPriority(), loadPolicy(), loadSenders()]);
  };

  const selectEmail = async (email: EmailSummary) => {
    setSelectedSummary(email);
    setDetailLoading(true);
    setAnalysis(null);
    setReplyDraft("");
    try {
      const response = await api.email(email.id);
      setSelectedEmail(response.email);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Email load failed" });
    } finally {
      setDetailLoading(false);
    }
  };

  const analyzeSelected = async () => {
    const id = selectedEmail?.id ?? selectedSummary?.id;
    if (!id) return;
    setAnalyzing(true);
    try {
      const response = await api.analyze(id);
      setAnalysis(response.analysis);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Analysis failed" });
    } finally {
      setAnalyzing(false);
    }
  };

  const mutateSelected = async (action: "trash" | "archive" | "read", ids = checkedIds) => {
    if (ids.length === 0) return;
    try {
      if (action === "trash") await api.bulkTrash(ids);
      if (action === "archive") await api.bulkArchive(ids);
      if (action === "read") await api.bulkRead(ids);
      setEmails((current) => current.filter((email) => !ids.includes(email.id)));
      setCheckedIds([]);
      setNotice({ type: "ok", message: "Gmail action completed" });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Action failed" });
    }
  };

  const toggleChecked = (id: string) => {
    setCheckedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const savePolicy = async () => {
    if (!policy) return;
    setCleanerBusy(true);
    try {
      const response = await api.savePolicy(policy);
      setPolicy(response.policy);
      setNotice({ type: "ok", message: "Cleaner policy saved" });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Save failed" });
    } finally {
      setCleanerBusy(false);
    }
  };

  const runCleaner = async (dryRun: boolean) => {
    if (!policy) return;
    setCleanerBusy(true);
    try {
      await api.savePolicy(policy);
      const response = await api.runCleaner(dryRun);
      setCleanRun(response.run);
      setNotice({
        type: "ok",
        message: dryRun ? "Cleanup preview ready" : `${response.run.affectedCount} messages processed`
      });
      if (!dryRun) await refreshAll();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Cleaner failed" });
    } finally {
      setCleanerBusy(false);
    }
  };

  const runSmartCleanup = async (dryRun: boolean) => {
    setSmartBusy(true);
    try {
      const response = await api.smartCleanup({
        dryRun,
        mailbox: smartMailbox,
        maxScan: smartMaxScan,
        useAi: smartUseAi
      });
      setSmartRun(response.run);
      setNotice({
        type: "ok",
        message: dryRun
          ? `${response.run.safeToDeleteCount} safe cleanup candidates found`
          : `${response.run.affectedCount} safe emails moved to Trash`
      });
      if (!dryRun) await refreshAll();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Smart cleanup failed" });
    } finally {
      setSmartBusy(false);
    }
  };

  const runCategoryCleanup = async (dryRun: boolean) => {
    if (!dryRun && !window.confirm("Move all Promotions, Social, Updates, and Spam messages to Trash?")) return;
    setCategoryBusy(true);
    try {
      const response = await api.cleanupCategories(dryRun);
      setCategoryRun(response);
      setNotice({
        type: "ok",
        message: dryRun
          ? `${response.candidateCount} category messages found`
          : `${response.affected} category messages moved to Trash`
      });
      if (!dryRun) await refreshAll();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Category cleanup failed" });
    } finally {
      setCategoryBusy(false);
    }
  };

  const sendDigestNow = async () => {
    setDigestBusy(true);
    try {
      const response = await api.sendDigest();
      setNotice({
        type: "ok",
        message: `Digest sent with ${response.scanned} summarized messages`
      });
    } catch (error) {
      setNotice({
        type: "error",
        message: error instanceof Error ? error.message : "Digest send failed"
      });
    } finally {
      setDigestBusy(false);
    }
  };

  const speakSummary = () => {
    const text = analysis?.summary;
    if (!text || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const createReply = async () => {
    const id = selectedEmail?.id ?? selectedSummary?.id;
    if (!id) return;
    try {
      const response = await api.reply(id);
      setReplyDraft(response.draft);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Reply generation failed" });
    }
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
  };

  const previewSenderCleanup = async (sender: string) => {
    setBusySender(sender);
    try {
      const response = await api.cleanupBySender(sender, true, 500);
      setNotice({ type: "ok", message: `${response.candidateCount} messages found for ${sender}` });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Sender preview failed" });
    } finally {
      setBusySender(null);
    }
  };

  const runSenderCleanup = async (sender: string) => {
    setBusySender(sender);
    try {
      const response = await api.cleanupBySender(sender, false, 500);
      setNotice({ type: "ok", message: `${response.affected ?? 0} messages processed for ${sender}` });
      await refreshAll();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Sender cleanup failed" });
    } finally {
      setBusySender(null);
    }
  };

  const filterBySender = (sender: string) => {
    setFilters((current) => ({ ...current, sender }));
    setNotice({ type: "ok", message: `Sender filter set to ${sender}. Click Apply to load that sender.` });
  };

  if (sessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-950">
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" aria-hidden />
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950 dark:bg-slate-950 dark:text-white">
      <TopBar
        user={user}
        darkMode={darkMode}
        onThemeToggle={() => setDarkMode((value) => !value)}
        onRefresh={refreshAll}
        onLogout={logout}
      />

      {notice ? (
        <div className="fixed right-4 top-20 z-30 max-w-sm rounded-md border border-slate-200 bg-white p-3 shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <div className="flex gap-2 text-sm">
            {notice.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-coral" aria-hidden />
            )}
            <span>{notice.message}</span>
            <button className="ml-2 text-slate-500" type="button" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid lg:grid-cols-[220px_1fr]">
        <Sidebar active={mailbox} onChange={setMailbox} />
        <main className="min-w-0 p-3 sm:p-5">
          <div className="mb-4">
            <FilterBar filters={filters} onChange={setFilters} onApply={() => loadEmails("reset")} />
          </div>

          <div className="grid gap-4 2xl:grid-cols-[minmax(360px,0.85fr)_minmax(420px,1.15fr)_420px]">
            <EmailList
              emails={emails}
              selectedId={selectedSummary?.id}
              checkedIds={checkedIds}
              loading={emailsLoading}
              hasMore={Boolean(nextPageToken)}
              onSelect={selectEmail}
              onToggleChecked={toggleChecked}
              onRefresh={() => loadEmails("reset")}
              onLoadMore={() => loadEmails("append")}
              onTrash={() => mutateSelected("trash")}
              onArchive={() => mutateSelected("archive")}
              onMarkRead={() => mutateSelected("read")}
            />

            <EmailDetail
              email={selectedEmail}
              analysis={analysis}
              loading={detailLoading}
              analyzing={analyzing}
              replyDraft={replyDraft}
              onAnalyze={analyzeSelected}
              onTrash={() => selectedEmail && mutateSelected("trash", [selectedEmail.id])}
              onArchive={() => selectedEmail && mutateSelected("archive", [selectedEmail.id])}
              onSpeak={speakSummary}
              onReply={createReply}
            />

            <div className="space-y-4">
              <SmartCleanPanel
                run={smartRun}
                loading={smartBusy}
                maxScan={smartMaxScan}
                mailbox={smartMailbox}
                useAi={smartUseAi}
                onMaxScanChange={setSmartMaxScan}
                onMailboxChange={setSmartMailbox}
                onUseAiChange={setSmartUseAi}
                onPreview={() => runSmartCleanup(true)}
                onRun={() => runSmartCleanup(false)}
              />
              <CleanerPanel
                policy={policy}
                run={cleanRun}
                loading={policyLoading}
                busy={cleanerBusy}
                onChange={setPolicy}
                onSave={savePolicy}
                onDryRun={() => runCleaner(true)}
                onExecute={() => runCleaner(false)}
                categoryRun={categoryRun}
                categoryBusy={categoryBusy}
                onCategoryPreview={() => runCategoryCleanup(true)}
                onCategoryRun={() => runCategoryCleanup(false)}
                digestBusy={digestBusy}
                onSendDigest={sendDigestNow}
              />
              <SenderSegregationPanel
                senders={senderGroups}
                loading={senderLoading}
                busySender={busySender}
                onPreview={previewSenderCleanup}
                onDelete={runSenderCleanup}
                onFilter={filterBySender}
              />
              <PriorityPanel emails={priorityEmails} loading={priorityLoading} onSelect={selectEmail} />
            </div>
          </div>

          <div className="mt-4">
            <AnalyticsPanel data={analytics} loading={analyticsLoading} />
          </div>
        </main>
      </div>
    </div>
  );
}
