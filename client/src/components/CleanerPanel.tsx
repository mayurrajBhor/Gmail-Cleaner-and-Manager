import { Archive, Clock, Loader2, MailCheck, Play, Save, Tags, Trash2 } from "lucide-react";
import type { CategoryCleanupResult, CleanPolicy, CleanRun } from "../types";
import { SkeletonRows } from "./Skeleton";

type Props = {
  policy: CleanPolicy | null;
  run: CleanRun | null;
  loading: boolean;
  busy: boolean;
  onChange: (policy: CleanPolicy) => void;
  onSave: () => void;
  onDryRun: () => void;
  onExecute: () => void;
  categoryRun: CategoryCleanupResult | null;
  categoryBusy: boolean;
  onCategoryPreview: () => void;
  onCategoryRun: () => void;
  digestBusy: boolean;
  onSendDigest: () => void;
};

export function CleanerPanel({
  policy,
  run,
  loading,
  busy,
  onChange,
  onSave,
  onDryRun,
  onExecute,
  categoryRun,
  categoryBusy,
  onCategoryPreview,
  onCategoryRun,
  digestBusy,
  onSendDigest
}: Props) {
  if (loading && !policy) {
    return (
      <section className="panel p-4">
        <SkeletonRows rows={4} />
      </section>
    );
  }

  if (!policy) return null;

  const update = <K extends keyof CleanPolicy>(key: K, value: CleanPolicy[K]) => {
    onChange({ ...policy, [key]: value });
  };

  return (
    <section className="panel p-4">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Auto Cleaner</h2>
          <p className="mt-1 text-xs text-slate-500">
            {policy.enabled ? "Enabled" : "Paused"} - {policy.action === "trash" ? "Moves to Trash" : "Archives"}
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <input
            checked={policy.enabled}
            type="checkbox"
            onChange={(event) => update("enabled", event.target.checked)}
          />
          Auto
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-500">
          Promotions older than
          <input
            className="field mt-1 w-full"
            min={1}
            type="number"
            value={policy.promotionsOlderThanDays}
            onChange={(event) => update("promotionsOlderThanDays", Number(event.target.value))}
          />
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Spam older than
          <input
            className="field mt-1 w-full"
            min={1}
            type="number"
            value={policy.spamOlderThanDays}
            onChange={(event) => update("spamOlderThanDays", Number(event.target.value))}
          />
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Newsletters older than
          <input
            className="field mt-1 w-full"
            min={1}
            type="number"
            value={policy.newslettersOlderThanDays}
            onChange={(event) => update("newslettersOlderThanDays", Number(event.target.value))}
          />
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Max per run
          <input
            className="field mt-1 w-full"
            max={500}
            min={1}
            type="number"
            value={policy.maxPerRun}
            onChange={(event) => update("maxPerRun", Number(event.target.value))}
          />
        </label>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-500">
          Action
          <select
            className="field mt-1 w-full"
            value={policy.action}
            onChange={(event) => update("action", event.target.value as CleanPolicy["action"])}
          >
            <option value="trash">Trash</option>
            <option value="archive">Archive</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Blocked senders
          <input
            className="field mt-1 w-full"
            placeholder="a@shop.com, b@alerts.com"
            value={policy.senderDenylist.join(", ")}
            onChange={(event) =>
              update(
                "senderDenylist",
                event.target.value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean)
              )
            }
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            checked={policy.excludeImportant}
            type="checkbox"
            onChange={(event) => update("excludeImportant", event.target.checked)}
          />
          Keep important
        </label>
        <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            checked={policy.excludeStarred}
            type="checkbox"
            onChange={(event) => update("excludeStarred", event.target.checked)}
          />
          Keep starred
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button className="secondary-button" type="button" onClick={onSave} disabled={busy}>
          <Save className="h-4 w-4" aria-hidden />
          Save
        </button>
        <button className="secondary-button" type="button" onClick={onDryRun} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          Preview
        </button>
        <button className="primary-button" type="button" onClick={onExecute} disabled={busy}>
          {policy.action === "trash" ? <Trash2 className="h-4 w-4" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}
          Run {policy.maxPerRun}
        </button>
      </div>

      {run ? (
        <div className="mt-4 rounded-md border border-slate-200 p-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">{run.dryRun ? "Preview" : "Completed"}</span>
            <span className="text-slate-500">
              {run.candidateCount} candidates - {run.affectedCount} affected
            </span>
          </div>
          <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
            {run.candidates.map((candidate) => (
              <div className="rounded-md bg-slate-50 p-2 text-xs dark:bg-slate-900" key={candidate.id}>
                <p className="truncate font-semibold">{candidate.subject}</p>
                <p className="truncate text-slate-500">{candidate.reason}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="mb-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Clock className="h-4 w-4 text-mint" aria-hidden />
            Daily Automation
          </h3>
          <p className="mt-1 text-xs text-slate-500">Digest first, then optional category cleanup.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
          <label className="text-xs font-semibold text-slate-500">
            Time
            <input
              className="field mt-1 w-full"
              type="time"
              value={policy.dailyAutomationTime}
              onChange={(event) => update("dailyAutomationTime", event.target.value)}
            />
          </label>
          <div className="grid content-end gap-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                checked={policy.dailyDigestEnabled}
                type="checkbox"
                onChange={(event) => update("dailyDigestEnabled", event.target.checked)}
              />
              Send daily digest email
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                checked={policy.dailyCategorySweepEnabled}
                type="checkbox"
                onChange={(event) => update("dailyCategorySweepEnabled", event.target.checked)}
              />
              Trash unwanted categories daily
            </label>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button className="secondary-button" type="button" onClick={onSendDigest} disabled={digestBusy}>
            {digestBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <MailCheck className="h-4 w-4" aria-hidden />}
            Send Digest Now
          </button>
        </div>

        {policy.dailyAutomationLastRunAt || policy.dailyAutomationLastError ? (
          <div className="mt-3 rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-500 dark:border-slate-800">
            {policy.dailyAutomationLastRunAt ? <p>Last run: {new Date(policy.dailyAutomationLastRunAt).toLocaleString()}</p> : null}
            {policy.dailyAutomationLastError ? <p className="mt-1 text-coral">{policy.dailyAutomationLastError}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Tags className="h-4 w-4 text-coral" aria-hidden />
              Category Sweep
            </h3>
            <p className="mt-1 text-xs text-slate-500">Promotions, Social, Updates, and Spam.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="secondary-button" type="button" onClick={onCategoryPreview} disabled={categoryBusy}>
            {categoryBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            Preview
          </button>
          <button className="primary-button" type="button" onClick={onCategoryRun} disabled={categoryBusy}>
            <Trash2 className="h-4 w-4" aria-hidden />
            Trash All
          </button>
        </div>

        {categoryRun ? (
          <div className="mt-3 grid gap-2 text-xs">
            {categoryRun.categories.map((item) => (
              <div className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800" key={item.category}>
                <span>{item.label}</span>
                <span className="font-semibold">
                  {categoryRun.dryRun ? item.matched : item.affected}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
