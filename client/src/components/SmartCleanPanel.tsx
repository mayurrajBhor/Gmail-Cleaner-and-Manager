import { Bot, Loader2, Play, ShieldCheck, Trash2 } from "lucide-react";
import type { Mailbox, SmartCleanRun } from "../types";

type Props = {
  run: SmartCleanRun | null;
  loading: boolean;
  maxScan: number;
  mailbox: Mailbox;
  useAi: boolean;
  onMaxScanChange: (value: number) => void;
  onMailboxChange: (value: Mailbox) => void;
  onUseAiChange: (value: boolean) => void;
  onPreview: () => void;
  onRun: () => void;
};

const mailboxes: Mailbox[] = ["all", "inbox", "promotions", "social", "spam", "unread"];

export function SmartCleanPanel({
  run,
  loading,
  maxScan,
  mailbox,
  useAi,
  onMaxScanChange,
  onMailboxChange,
  onUseAiChange,
  onPreview,
  onRun
}: Props) {
  return (
    <section className="panel p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Bot className="h-4 w-4 text-mint" aria-hidden />
            Smart Inbox Cleaner
          </h2>
          <p className="mt-1 text-xs text-slate-500">Keeps important mail, trashes cleanup candidates.</p>
        </div>
        <span className="rounded-md bg-mint/10 px-2 py-1 text-xs font-semibold text-teal-700 dark:text-mint">
          {run?.provider ?? (useAi ? "groq" : "heuristic")}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-500">
          Scan
          <select
            className="field mt-1 w-full"
            value={mailbox}
            onChange={(event) => onMailboxChange(event.target.value as Mailbox)}
          >
            {mailboxes.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Max emails
          <input
            className="field mt-1 w-full"
            max={500}
            min={100}
            step={100}
            type="number"
            value={maxScan}
            onChange={(event) => onMaxScanChange(Number(event.target.value))}
          />
        </label>
      </div>

      <label className="mt-3 inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input checked={useAi} type="checkbox" onChange={(event) => onUseAiChange(event.target.checked)} />
        Use Groq to protect important emails
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="secondary-button" type="button" onClick={onPreview} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          Smart Preview
        </button>
        <button className="primary-button" type="button" onClick={onRun} disabled={loading || !run?.safeToDeleteCount}>
          <Trash2 className="h-4 w-4" aria-hidden />
          Trash Safe
        </button>
      </div>

      {run ? (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <Metric label="Scanned" value={run.scanned} />
            <Metric label="Keep" value={run.keepCount} />
            <Metric label="Trash" value={run.safeToDeleteCount} />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {run.categories.map((item) => (
              <div className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-slate-800" key={item.category}>
                <span>{item.category}</span>
                <span className="font-semibold">{item.count}</span>
              </div>
            ))}
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto">
            {run.candidates.map((candidate) => (
              <div className="rounded-md bg-slate-50 p-2 text-xs dark:bg-slate-900" key={candidate.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold">{candidate.subject}</p>
                  <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-semibold dark:bg-slate-800">
                    {candidate.category}
                  </span>
                </div>
                <p className="mt-1 truncate text-slate-500">{candidate.from}</p>
                <p className="mt-1 flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-mint" aria-hidden />
                  {candidate.reason}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-slate-200 p-2 dark:border-slate-800">
      <p className="text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
