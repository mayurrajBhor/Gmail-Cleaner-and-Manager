import { Filter, Search } from "lucide-react";

export type FilterState = {
  sender: string;
  query: string;
  dateFrom: string;
  dateTo: string;
  attachments: boolean;
  unread: boolean;
  important: boolean;
};

type Props = {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  onApply: () => void;
};

export function FilterBar({ filters, onChange, onApply }: Props) {
  return (
    <div className="panel p-3">
      <div className="grid gap-3 xl:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden />
          <input
            className="field w-full pl-9"
            placeholder="Search Gmail"
            value={filters.query}
            onChange={(event) => onChange({ ...filters, query: event.target.value })}
          />
        </label>
        <input
          className="field"
          placeholder="Sender"
          value={filters.sender}
          onChange={(event) => onChange({ ...filters, sender: event.target.value })}
        />
        <input
          className="field"
          type="date"
          value={filters.dateFrom}
          onChange={(event) => onChange({ ...filters, dateFrom: event.target.value })}
        />
        <input
          className="field"
          type="date"
          value={filters.dateTo}
          onChange={(event) => onChange({ ...filters, dateTo: event.target.value })}
        />
        <button className="primary-button h-10" type="button" onClick={onApply}>
          <Filter className="h-4 w-4" aria-hidden />
          Apply
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {[
          ["attachments", "Attachments"],
          ["unread", "Unread"],
          ["important", "Important"]
        ].map(([key, label]) => (
          <label
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300"
            key={key}
          >
            <input
              checked={Boolean(filters[key as keyof FilterState])}
              type="checkbox"
              onChange={(event) => onChange({ ...filters, [key]: event.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
    </div>
  );
}
