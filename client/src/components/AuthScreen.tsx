import { MailCheck, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { api } from "../lib/api";

export function AuthScreen() {
  return (
    <main className="min-h-screen bg-slate-100 text-slate-950 dark:bg-slate-950 dark:text-white">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-6 py-10">
        <div className="max-w-3xl">
          <div className="mb-7 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-white shadow-sm dark:bg-slate-900">
            <MailCheck className="h-6 w-6 text-coral" aria-hidden />
          </div>
          <h1 className="text-4xl font-semibold tracking-normal sm:text-5xl">
            Gmail Cleaner & AI Summarizer
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-300">
            Connect Gmail, scan up to 500 messages, keep important mail, and move safe cleanup candidates to Trash.
          </p>
          <a className="primary-button mt-8" href={api.loginUrl}>
            <ShieldCheck className="h-4 w-4" aria-hidden />
            Connect Gmail
          </a>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          <div className="panel p-5">
            <Sparkles className="mb-4 h-5 w-5 text-plum" aria-hidden />
            <h2 className="text-sm font-semibold">Smart Inbox Cleaner</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Groq-assisted segregation protects finance, work, personal, security, and deadline mail.
            </p>
          </div>
          <div className="panel p-5">
            <Trash2 className="mb-4 h-5 w-5 text-coral" aria-hidden />
            <h2 className="text-sm font-semibold">Automatic Cleanup</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Promotions, spam, newsletters, and blocked senders can be trashed by policy.
            </p>
          </div>
          <div className="panel p-5">
            <MailCheck className="mb-4 h-5 w-5 text-mint" aria-hidden />
            <h2 className="text-sm font-semibold">Bulk Gmail Actions</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Archive, mark read, and clean by sender with Gmail API-backed actions.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
