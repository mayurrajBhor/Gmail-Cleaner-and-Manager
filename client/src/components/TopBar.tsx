import { LogOut, Moon, RefreshCw, Sun } from "lucide-react";
import type { User } from "../types";

type Props = {
  user: User;
  darkMode: boolean;
  onThemeToggle: () => void;
  onRefresh: () => void;
  onLogout: () => void;
};

export function TopBar({ user, darkMode, onThemeToggle, onRefresh, onLogout }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-normal text-slate-500">Gmail Cleaner</p>
          <h1 className="truncate text-lg font-semibold">{user.email}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button className="icon-button" title="Refresh" type="button" onClick={onRefresh}>
            <RefreshCw className="h-4 w-4" aria-hidden />
          </button>
          <button className="icon-button" title="Toggle dark mode" type="button" onClick={onThemeToggle}>
            {darkMode ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
          </button>
          <button className="icon-button" title="Log out" type="button" onClick={onLogout}>
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
          {user.avatarUrl ? (
            <img
              className="h-9 w-9 rounded-full border border-slate-200 dark:border-slate-700"
              src={user.avatarUrl}
              alt=""
            />
          ) : null}
        </div>
      </div>
    </header>
  );
}
