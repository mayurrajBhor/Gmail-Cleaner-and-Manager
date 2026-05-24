import { Archive, Bot, CheckCircle2, Loader2, Mic, Reply, Sparkles, Trash2 } from "lucide-react";
import type { Analysis, EmailDetail as EmailDetailType } from "../types";
import { SkeletonRows } from "./Skeleton";

type Props = {
  email: EmailDetailType | null;
  analysis: Analysis | null;
  loading: boolean;
  analyzing: boolean;
  replyDraft: string;
  onAnalyze: () => void;
  onTrash: () => void;
  onArchive: () => void;
  onSpeak: () => void;
  onReply: () => void;
};

export function EmailDetail({
  email,
  analysis,
  loading,
  analyzing,
  replyDraft,
  onAnalyze,
  onTrash,
  onArchive,
  onSpeak,
  onReply
}: Props) {
  if (loading) {
    return (
      <section className="panel p-4">
        <SkeletonRows rows={4} />
      </section>
    );
  }

  if (!email) {
    return (
      <section className="panel flex min-h-[420px] items-center justify-center p-6 text-center text-sm text-slate-500">
        Select a message.
      </section>
    );
  }

  return (
    <section className="panel overflow-hidden">
      <div className="border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold">{email.subject}</h2>
            <p className="mt-1 break-words text-sm text-slate-500">{email.from}</p>
          </div>
          <div className="flex items-center gap-2">
            <button className="icon-button" title="Archive" type="button" onClick={onArchive}>
              <Archive className="h-4 w-4" aria-hidden />
            </button>
            <button className="icon-button" title="Move to Trash" type="button" onClick={onTrash}>
              <Trash2 className="h-4 w-4 text-coral" aria-hidden />
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="primary-button" type="button" onClick={onAnalyze} disabled={analyzing}>
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
            Summarize
          </button>
          <button className="secondary-button" type="button" onClick={onSpeak} disabled={!analysis}>
            <Mic className="h-4 w-4" aria-hidden />
            Voice
          </button>
          <button className="secondary-button" type="button" onClick={onReply}>
            <Reply className="h-4 w-4" aria-hidden />
            Reply
          </button>
        </div>
      </div>

      {analysis ? (
        <div className="grid gap-4 border-b border-slate-200 p-4 dark:border-slate-800 xl:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-plum/10 px-2 py-1 text-xs font-semibold text-plum">{analysis.category}</span>
              <span className="rounded-md bg-mint/10 px-2 py-1 text-xs font-semibold text-teal-700 dark:text-mint">
                Priority {analysis.priority}
              </span>
              {analysis.urgent ? <span className="rounded-md bg-coral/10 px-2 py-1 text-xs font-semibold text-coral">Urgent</span> : null}
              {analysis.safeToDelete ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" aria-hidden />
                  Safe cleanup
                </span>
              ) : null}
            </div>
            <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">{analysis.summary}</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              {analysis.bullets.map((bullet) => (
                <li className="flex gap-2" key={bullet}>
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-mint" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Bot className="h-4 w-4 text-plum" aria-hidden />
              Action Items
            </h3>
            {analysis.actionItems.length ? (
              analysis.actionItems.map((item) => (
                <div className="rounded-md border border-slate-200 p-3 text-sm dark:border-slate-800" key={item.title}>
                  <p className="font-semibold">{item.title}</p>
                  {item.deadline ? <p className="mt-1 text-xs text-coral">{item.deadline}</p> : null}
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No action items detected.</p>
            )}
          </div>
        </div>
      ) : null}

      {replyDraft ? (
        <div className="border-b border-slate-200 p-4 dark:border-slate-800">
          <h3 className="mb-2 text-sm font-semibold">Reply Draft</h3>
          <textarea className="field h-32 w-full resize-y py-3" readOnly value={replyDraft} />
        </div>
      ) : null}

      <article className="max-h-[520px] overflow-y-auto whitespace-pre-wrap p-4 text-sm leading-6 text-slate-700 dark:text-slate-200">
        {email.body || email.snippet}
      </article>
    </section>
  );
}
