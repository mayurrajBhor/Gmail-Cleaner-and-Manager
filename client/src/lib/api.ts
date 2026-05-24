import type {
  Analysis,
  CategoryCleanupCategory,
  CategoryCleanupResult,
  CleanPolicy,
  CleanRun,
  DashboardAnalytics,
  DailyDigestSendResult,
  EmailDetail,
  EmailSummary,
  Mailbox,
  PriorityEmail,
  SenderGroup,
  SmartCleanRun,
  User
} from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

type RequestOptions = RequestInit & {
  query?: Record<string, string | number | boolean | undefined>;
};

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${API_URL}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {})
    },
    ...options
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(payload.error ?? "Request failed");
  }

  return response.json() as Promise<T>;
}

export const api = {
  loginUrl: `${API_URL}/auth/google`,
  me: () => apiRequest<{ user: User | null }>("/auth/me"),
  logout: () => apiRequest<{ ok: boolean }>("/auth/logout", { method: "POST" }),
  emails: (query: {
    mailbox: Mailbox;
    pageToken?: string;
    maxResults?: number;
    sender?: string;
    dateFrom?: string;
    dateTo?: string;
    label?: string;
    attachments?: boolean;
    unread?: boolean;
    important?: boolean;
    query?: string;
  }) =>
    apiRequest<{ emails: EmailSummary[]; nextPageToken?: string; resultSizeEstimate: number }>(
      "/emails",
      { query }
    ),
  email: (id: string) => apiRequest<{ email: EmailDetail }>(`/emails/${id}`),
  analyze: (id: string) => apiRequest<{ analysis: Analysis }>(`/emails/${id}/analyze`, { method: "POST" }),
  reply: (id: string, tone = "concise") =>
    apiRequest<{ draft: string }>(`/emails/${id}/reply`, {
      method: "POST",
      body: JSON.stringify({ tone })
    }),
  unsubscribe: (id: string) => apiRequest(`/emails/${id}/unsubscribe`),
  bulkTrash: (messageIds: string[]) =>
    apiRequest("/emails/bulk/trash", { method: "POST", body: JSON.stringify({ messageIds }) }),
  bulkArchive: (messageIds: string[]) =>
    apiRequest("/emails/bulk/archive", { method: "POST", body: JSON.stringify({ messageIds }) }),
  bulkRead: (messageIds: string[]) =>
    apiRequest("/emails/bulk/read", { method: "POST", body: JSON.stringify({ messageIds }) }),
  senderGroups: (query: { mailbox?: Mailbox; maxScan?: number; limit?: number }) =>
    apiRequest<{ senders: SenderGroup[]; scanned: number }>("/emails/senders", { query }),
  cleanupBySender: (sender: string, dryRun: boolean, max = 500) =>
    apiRequest<{ dryRun: boolean; candidateCount: number; messageIds?: string[]; requested?: number; affected?: number; errors?: string[] }>(
      "/emails/cleanup/by-sender",
      {
        method: "POST",
        body: JSON.stringify({ sender, dryRun, max })
      }
    ),
  cleanupCategories: (dryRun: boolean, categories: CategoryCleanupCategory[] = ["promotions", "social", "updates", "spam"]) =>
    apiRequest<CategoryCleanupResult>("/emails/cleanup/categories", {
      method: "POST",
      body: JSON.stringify({ dryRun, categories })
    }),
  smartCleanup: (input: { dryRun: boolean; mailbox: Mailbox; maxScan: number; useAi: boolean }) =>
    apiRequest<{ run: SmartCleanRun }>("/emails/cleanup/smart", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  analytics: () => apiRequest<DashboardAnalytics>("/analytics"),
  priority: () => apiRequest<{ emails: PriorityEmail[] }>("/analytics/priority"),
  digest: () => apiRequest<{ digest: string; scanned: number; resultSizeEstimate: number }>("/analytics/digest"),
  sendDigest: () => apiRequest<DailyDigestSendResult>("/analytics/digest/send", { method: "POST" }),
  policy: () => apiRequest<{ policy: CleanPolicy }>("/cleaner/policy"),
  savePolicy: (policy: Partial<CleanPolicy>) =>
    apiRequest<{ policy: CleanPolicy }>("/cleaner/policy", {
      method: "PUT",
      body: JSON.stringify(policy)
    }),
  runCleaner: (dryRun: boolean) =>
    apiRequest<{ run: CleanRun }>("/cleaner/run", {
      method: "POST",
      body: JSON.stringify({ dryRun })
    }),
  cleanHistory: () => apiRequest<{ runs: CleanRun[] }>("/cleaner/history")
};
