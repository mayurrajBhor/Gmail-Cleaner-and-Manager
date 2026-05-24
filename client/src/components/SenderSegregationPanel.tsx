import { Loader2, MailOpen, ShieldAlert, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { SenderGroup } from "../types";
import { SkeletonRows } from "./Skeleton";

type Props = {
  senders: SenderGroup[];
  loading: boolean;
  busySender: string | null;
  onPreview: (sender: string) => void;
  onDelete: (sender: string) => void;
  onFilter: (sender: string) => void;
};

export function SenderSegregationPanel({
  senders,
  loading,
  busySender,
  onPreview,
  onDelete,
  onFilter
}: Props) {
  return (
    <section className="panel p-4">
      <div className="mb-4">
        <h2 className="text-sm font-semibold">Sender Segregation</h2>
        <p className="mt-1 text-xs text-slate-500">Top senders grouped across scanned mail.</p>
      </div>

      {loading ? <SkeletonRows rows={4} /> : null}
      {!loading && senders.length === 0 ? <p className="text-sm text-slate-500">No sender groups found.</p> : null}

      <div className="space-y-3">
        {senders.map((sender) => {
          const isBusy = busySender === sender.email;
          return (
            <div className="rounded-md border border-slate-200 p-3 dark:border-slate-800" key={sender.email}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <button
                    className="block min-w-0 max-w-full truncate text-left text-sm font-semibold hover:text-coral"
                    type="button"
                    onClick={() => onFilter(sender.email)}
                  >
                    {sender.sender}
                  </button>
                  <p className="truncate text-xs text-slate-500">{sender.email}</p>
                </div>
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {sender.count}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MailOpen className="h-3.5 w-3.5" aria-hidden />
                  {sender.unreadCount} unread
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
                  {sender.importantCount} important
                </span>
                <span>{relativeDate(sender.latestDate)}</span>
              </div>

              {sender.subjects.length > 0 ? (
                <div className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {sender.subjects.map((subject) => (
                    <p className="truncate" key={subject}>
                      {subject}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="mt-3 flex gap-2">
                <button className="secondary-button flex-1" type="button" onClick={() => onPreview(sender.email)} disabled={isBusy}>
                  {isBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                  Preview
                </button>
                <button className="icon-button" title="Delete sender messages" type="button" onClick={() => onDelete(sender.email)} disabled={isBusy}>
                  <Trash2 className="h-4 w-4 text-coral" aria-hidden />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function relativeDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return formatDistanceToNow(date, { addSuffix: true });
}
