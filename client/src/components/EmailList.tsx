import clsx from "clsx";
import { Archive, CheckCheck, Loader2, Paperclip, RefreshCw, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { EmailSummary } from "../types";
import { SkeletonRows } from "./Skeleton";

type Props = {
  emails: EmailSummary[];
  selectedId?: string;
  checkedIds: string[];
  loading: boolean;
  hasMore: boolean;
  onSelect: (email: EmailSummary) => void;
  onToggleChecked: (id: string) => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  onTrash: () => void;
  onArchive: () => void;
  onMarkRead: () => void;
};

export function EmailList({
  emails,
  selectedId,
  checkedIds,
  loading,
  hasMore,
  onSelect,
  onToggleChecked,
  onRefresh,
  onLoadMore,
  onTrash,
  onArchive,
  onMarkRead
}: Props) {
  const selectedCount = checkedIds.length;

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold">Messages</h2>
          <p className="text-xs text-slate-500">{emails.length} loaded</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="icon-button" title="Refresh list" type="button" onClick={onRefresh}>
            <RefreshCw className="h-4 w-4" aria-hidden />
          </button>
          <button className="icon-button" title="Archive selected" type="button" disabled={!selectedCount} onClick={onArchive}>
            <Archive className="h-4 w-4" aria-hidden />
          </button>
          <button className="icon-button" title="Mark selected read" type="button" disabled={!selectedCount} onClick={onMarkRead}>
            <CheckCheck className="h-4 w-4" aria-hidden />
          </button>
          <button className="icon-button" title="Trash selected" type="button" disabled={!selectedCount} onClick={onTrash}>
            <Trash2 className="h-4 w-4 text-coral" aria-hidden />
          </button>
        </div>
      </div>

      <div className="max-h-[760px] overflow-y-auto p-2">
        {loading && emails.length === 0 ? <SkeletonRows rows={6} /> : null}
        {!loading && emails.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm text-slate-500">No matching messages.</div>
        ) : null}
        <div className="space-y-2">
          {emails.map((email) => (
            <article
              className={clsx(
                "grid cursor-pointer grid-cols-[auto_1fr] gap-3 rounded-md border p-3 transition",
                selectedId === email.id
                  ? "border-mint bg-mint/10"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-slate-700"
              )}
              key={email.id}
              onClick={() => onSelect(email)}
            >
              <input
                aria-label={`Select ${email.subject}`}
                checked={checkedIds.includes(email.id)}
                className="mt-1"
                type="checkbox"
                onClick={(event) => event.stopPropagation()}
                onChange={() => onToggleChecked(email.id)}
              />
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <p className={clsx("truncate text-sm", email.unread ? "font-bold" : "font-semibold")}>
                    {email.senderName || email.senderEmail}
                  </p>
                  <time className="shrink-0 text-xs text-slate-500">{relativeDate(email.date)}</time>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  {email.unread ? <span className="h-2 w-2 rounded-full bg-mint" /> : null}
                  <h3 className="truncate text-sm font-semibold">{email.subject}</h3>
                  {email.hasAttachments ? <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden /> : null}
                </div>
                <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-600 dark:text-slate-300">
                  {email.snippet}
                </p>
              </div>
            </article>
          ))}
        </div>
        {hasMore ? (
          <button className="secondary-button mt-3 w-full" type="button" onClick={onLoadMore} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Load more
          </button>
        ) : null}
      </div>
    </section>
  );
}

function relativeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNow(date, { addSuffix: true });
}
