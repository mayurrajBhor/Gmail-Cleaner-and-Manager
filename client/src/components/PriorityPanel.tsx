import { AlertTriangle, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import type { PriorityEmail } from "../types";
import { SkeletonRows } from "./Skeleton";

type Props = {
  emails: PriorityEmail[];
  loading: boolean;
  onSelect: (email: PriorityEmail) => void;
};

export function PriorityPanel({ emails, loading, onSelect }: Props) {
  return (
    <section className="panel p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-plum" aria-hidden />
          AI Priority Inbox
        </h2>
      </div>
      {loading ? <SkeletonRows rows={3} /> : null}
      {!loading && emails.length === 0 ? <p className="text-sm text-slate-500">No priority messages loaded.</p> : null}
      <div className="space-y-2">
        {emails.slice(0, 8).map((email) => (
          <button
            className="w-full rounded-md border border-slate-200 p-3 text-left transition hover:border-mint dark:border-slate-800"
            key={email.id}
            type="button"
            onClick={() => onSelect(email)}
          >
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 truncate text-sm font-semibold">{email.subject}</p>
              <span className="shrink-0 rounded-md bg-mint/10 px-2 py-1 text-xs font-semibold text-teal-700 dark:text-mint">
                {email.priority}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-slate-500">{email.from}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {email.urgent ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-coral/10 px-2 py-1 text-xs font-semibold text-coral">
                  <AlertTriangle className="h-3 w-3" aria-hidden />
                  Urgent
                </span>
              ) : null}
              {email.safeToDelete ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                  <Trash2 className="h-3 w-3" aria-hidden />
                  Cleanup
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <ShieldCheck className="h-3 w-3" aria-hidden />
                  Keep
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
