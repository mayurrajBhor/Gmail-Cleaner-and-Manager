import clsx from "clsx";
import { Archive, Inbox, Mail, Megaphone, ShieldAlert, Users } from "lucide-react";
import type { Mailbox } from "../types";

const items: Array<{ id: Mailbox; label: string; icon: typeof Inbox }> = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "unread", label: "Unread", icon: Mail },
  { id: "promotions", label: "Promotions", icon: Megaphone },
  { id: "social", label: "Social", icon: Users },
  { id: "spam", label: "Spam", icon: ShieldAlert },
  { id: "all", label: "All Mail", icon: Archive }
];

type Props = {
  active: Mailbox;
  onChange: (mailbox: Mailbox) => void;
};

export function Sidebar({ active, onChange }: Props) {
  return (
    <aside className="border-b border-slate-200 bg-white px-3 py-3 dark:border-slate-800 dark:bg-slate-950 lg:min-h-[calc(100vh-4rem)] lg:border-b-0 lg:border-r">
      <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              className={clsx(
                "flex min-w-fit items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition",
                active === item.id
                  ? "bg-ink text-white dark:bg-white dark:text-ink"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"
              )}
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {item.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
