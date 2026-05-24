import { BarChart3, Database, Inbox, MailOpen, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { DashboardAnalytics } from "../types";
import { SkeletonRows } from "./Skeleton";

type Props = {
  data: DashboardAnalytics | null;
  loading: boolean;
};

const colors = ["#2dd4bf", "#f97316", "#8b5cf6", "#64748b", "#ef4444"];

export function AnalyticsPanel({ data, loading }: Props) {
  if (loading && !data) {
    return (
      <section className="space-y-4">
        <SkeletonRows rows={3} />
      </section>
    );
  }

  if (!data) return null;

  const metrics = [
    { label: "Total", value: data.totalEmails, icon: Inbox },
    { label: "Unread", value: data.unreadEmails, icon: MailOpen },
    { label: "Threads", value: data.totalThreads, icon: BarChart3 },
    { label: data.storageEstimate ? "Storage est." : "Storage", value: `${data.storageUsageMb} MB`, icon: Database }
  ];

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <div className="panel p-4" key={metric.label}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500">{metric.label}</p>
                <Icon className="h-4 w-4 text-slate-400" aria-hidden />
              </div>
              <p className="mt-3 text-2xl font-semibold">{metric.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="panel p-4">
          <h2 className="mb-4 text-sm font-semibold">Weekly Activity</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" fill="#2dd4bf" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel p-4">
          <h2 className="mb-4 text-sm font-semibold">Category Distribution</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.categoryDistribution} dataKey="value" nameKey="name" innerRadius={48} outerRadius={82}>
                  {data.categoryDistribution.map((entry, index) => (
                    <Cell fill={colors[index % colors.length]} key={entry.name} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="panel p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Users className="h-4 w-4 text-plum" aria-hidden />
          Frequent Senders
        </h2>
        <div className="grid gap-2 md:grid-cols-2">
          {data.frequentSenders.map((sender) => (
            <div className="flex items-center justify-between gap-4 rounded-md border border-slate-200 px-3 py-2 text-sm dark:border-slate-800" key={sender.email}>
              <span className="min-w-0 truncate">{sender.sender}</span>
              <span className="shrink-0 font-semibold text-slate-500">{sender.count}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
