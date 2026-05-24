export type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
};

export type Mailbox = "inbox" | "promotions" | "social" | "spam" | "unread" | "all";

export type EmailSummary = {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  senderName: string;
  senderEmail: string;
  date: string;
  snippet: string;
  labels: string[];
  sizeEstimate: number;
  hasAttachments: boolean;
  listUnsubscribe: string;
  unread: boolean;
  important: boolean;
  starred: boolean;
};

export type EmailDetail = EmailSummary & {
  to: string;
  cc: string;
  body: string;
  attachments: Array<{ filename: string; mimeType: string; size: number; attachmentId?: string }>;
};

export type Analysis = {
  summary: string;
  bullets: string[];
  actionItems: Array<{ title: string; deadline?: string; confidence: number }>;
  meetings: string[];
  deadlines: string[];
  category: string;
  priority: number;
  urgent: boolean;
  safeToDelete: boolean;
  deletionReason: string;
  provider: string;
};

export type DashboardAnalytics = {
  emailAddress: string;
  totalEmails: number;
  totalThreads: number;
  unreadEmails: number;
  storageUsageMb: number;
  storageEstimate: boolean;
  frequentSenders: Array<{ sender: string; email: string; count: number }>;
  categoryDistribution: Array<{ name: string; value: number }>;
  weeklyActivity: Array<{ day: string; count: number }>;
};

export type CleanPolicy = {
  enabled: boolean;
  action: "trash" | "archive";
  promotionsOlderThanDays: number;
  spamOlderThanDays: number;
  newslettersOlderThanDays: number;
  archiveInboxOlderThanDays: number;
  senderDenylist: string[];
  excludeImportant: boolean;
  excludeStarred: boolean;
  maxPerRun: number;
  lastRunAt?: string;
  dailyDigestEnabled: boolean;
  dailyCategorySweepEnabled: boolean;
  dailyAutomationTime: string;
  dailyAutomationLastRunAt?: string;
  dailyDigestLastSentAt?: string;
  dailyCleanupLastRunAt?: string;
  dailyAutomationLastError?: string;
};

export type CleanRun = {
  _id: string;
  dryRun: boolean;
  action: "trash" | "archive";
  candidateCount: number;
  affectedCount: number;
  skippedCount: number;
  candidates: Array<{ id: string; subject: string; from: string; reason: string }>;
  errors: string[];
  createdAt: string;
};

export type CategoryCleanupCategory = "promotions" | "social" | "updates" | "forums" | "spam";

export type CategoryCleanupResult = {
  dryRun: boolean;
  categories: Array<{
    category: CategoryCleanupCategory;
    label: string;
    matched: number;
    affected: number;
    errors: string[];
  }>;
  candidateCount: number;
  affected: number;
  errors: string[];
};

export type DailyDigestSendResult = {
  sent: boolean;
  messageId?: string;
  scanned: number;
  resultSizeEstimate: number;
};

export type PriorityEmail = EmailSummary & {
  priority: number;
  urgent: boolean;
  category: string;
  safeToDelete: boolean;
  deletionReason: string;
};

export type SenderGroup = {
  sender: string;
  email: string;
  count: number;
  unreadCount: number;
  importantCount: number;
  latestDate: string;
  subjects: string[];
};

export type SmartCleanCategory =
  | "important"
  | "finance"
  | "work"
  | "personal"
  | "promotions"
  | "newsletters"
  | "spam-like"
  | "automated";

export type SmartCleanRun = {
  dryRun: boolean;
  scanned: number;
  safeToDeleteCount: number;
  keepCount: number;
  affectedCount: number;
  categories: Array<{ category: SmartCleanCategory; count: number }>;
  candidates: Array<{
    id: string;
    subject: string;
    from: string;
    category: SmartCleanCategory;
    reason: string;
    confidence: number;
  }>;
  errors: string[];
  provider: "groq" | "heuristic";
};
