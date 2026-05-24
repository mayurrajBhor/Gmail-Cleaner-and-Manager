import { env } from "../config/env.js";
import type { UserDocument } from "../models/User.js";
import { callGroqJson } from "./ai.service.js";
import {
  listEmails,
  trashEmails,
  type EmailSummary,
  type Mailbox
} from "./gmail.service.js";

const MAX_SMART_SCAN = 500;

export type SmartCategory =
  | "important"
  | "finance"
  | "work"
  | "personal"
  | "promotions"
  | "newsletters"
  | "spam-like"
  | "automated";

export type SmartCleanCandidate = {
  id: string;
  subject: string;
  from: string;
  category: SmartCategory;
  reason: string;
  confidence: number;
};

export type SmartCleanResult = {
  dryRun: boolean;
  scanned: number;
  safeToDeleteCount: number;
  keepCount: number;
  affectedCount: number;
  categories: Array<{ category: SmartCategory; count: number }>;
  candidates: SmartCleanCandidate[];
  errors: string[];
  provider: "groq" | "heuristic";
};

type SmartClassification = {
  id: string;
  category: SmartCategory;
  keep: boolean;
  safeToDelete: boolean;
  confidence: number;
  reason: string;
};

export async function runSmartClean(
  user: UserDocument,
  input: {
    dryRun: boolean;
    mailbox: Mailbox;
    maxScan: number;
    useAi: boolean;
  }
): Promise<SmartCleanResult> {
  const maxScan = Math.min(input.maxScan, MAX_SMART_SCAN);
  const emails = await scanEmails(user, input.mailbox, maxScan);
  const classifications = input.useAi
    ? await classifyWithAiOrFallback(emails)
    : emails.map(classifyHeuristically);
  const byId = new Map(classifications.map((item) => [item.id, item]));

  const candidates = emails
    .map((email) => toCandidate(email, byId.get(email.id) ?? classifyHeuristically(email)))
    .filter((candidate): candidate is SmartCleanCandidate => Boolean(candidate))
    .slice(0, maxScan);

  let affectedCount = 0;
  let errors: string[] = [];

  if (!input.dryRun && candidates.length > 0) {
    const result = await trashEmails(user, candidates.map((candidate) => candidate.id));
    affectedCount = result.affected;
    errors = result.errors;
  }

  return {
    dryRun: input.dryRun,
    scanned: emails.length,
    safeToDeleteCount: candidates.length,
    keepCount: Math.max(0, emails.length - candidates.length),
    affectedCount,
    categories: categoryCounts(classifications),
    candidates: candidates.slice(0, 100),
    errors,
    provider: input.useAi && env.AI_PROVIDER === "groq" && env.GROQ_API_KEY ? "groq" : "heuristic"
  };
}

async function scanEmails(user: UserDocument, mailbox: Mailbox, maxScan: number) {
  const emails: EmailSummary[] = [];
  let pageToken: string | undefined;

  do {
    const page = await listEmails(user, {
      mailbox,
      pageToken,
      maxResults: Math.min(100, maxScan - emails.length)
    });
    emails.push(...page.emails);
    pageToken = page.nextPageToken ?? undefined;
  } while (pageToken && emails.length < maxScan);

  return emails.slice(0, maxScan);
}

async function classifyWithAiOrFallback(emails: EmailSummary[]) {
  if (env.AI_PROVIDER !== "groq" || !env.GROQ_API_KEY) {
    return emails.map(classifyHeuristically);
  }

  const results: SmartClassification[] = [];
  const batchSize = 40;

  for (let index = 0; index < emails.length; index += batchSize) {
    const batch = emails.slice(index, index + batchSize);
    try {
      const response = await callGroqJson<{ items?: SmartClassification[] }>(
        [
          "Classify Gmail metadata for inbox cleanup.",
          "Return JSON only: {\"items\":[...]}",
          "Each item must include id, category, keep, safeToDelete, confidence, reason.",
          "category must be one of important, finance, work, personal, promotions, newsletters, spam-like, automated.",
          "Set keep=true and safeToDelete=false for finance, work, personal, account security, travel, tickets, receipts, invoices, deadlines, meetings, legal, health, passwords, or starred/important mail.",
          "Only set safeToDelete=true for obvious marketing, newsletters, spam-like mail, expired offers, social notifications, or non-personal automated updates."
        ].join(" "),
        {
          emails: batch.map((email) => ({
            id: email.id,
            from: email.from,
            subject: email.subject,
            snippet: email.snippet,
            labels: email.labels,
            listUnsubscribe: Boolean(email.listUnsubscribe),
            unread: email.unread,
            important: email.important,
            starred: email.starred
          }))
        }
      );
      const normalized = (response.items ?? [])
        .map(normalizeClassification)
        .filter((item): item is SmartClassification => Boolean(item));
      const normalizedById = new Map(normalized.map((item) => [item.id, item]));
      results.push(...batch.map((email) => normalizedById.get(email.id) ?? classifyHeuristically(email)));
    } catch (error) {
      console.warn("Groq batch classification failed; using heuristic fallback", error);
      results.push(...batch.map(classifyHeuristically));
    }
  }

  return results;
}

function normalizeClassification(raw: SmartClassification): SmartClassification | undefined {
  if (!raw?.id) return undefined;
  const category = isSmartCategory(raw.category) ? raw.category : "automated";
  return {
    id: raw.id,
    category,
    keep: Boolean(raw.keep),
    safeToDelete: Boolean(raw.safeToDelete),
    confidence: clamp(Number(raw.confidence), 0, 1, 0.5),
    reason: typeof raw.reason === "string" ? raw.reason : "Classified by AI."
  };
}

function classifyHeuristically(email: EmailSummary): SmartClassification {
  const text = `${email.from} ${email.subject} ${email.snippet}`.toLowerCase();
  const importantSignals = /\b(security|password|invoice|receipt|statement|payment|tax|ticket|booking|meeting|deadline|action required|verify|account|bank|otp|legal|health)\b/i;
  let category: SmartCategory = "automated";

  if (email.important || email.starred || importantSignals.test(text)) category = "important";
  else if (/\b(bank|statement|invoice|receipt|payment|tax|credit|debit|upi)\b/i.test(text)) category = "finance";
  else if (/\b(project|client|meeting|proposal|contract|interview|job|resume)\b/i.test(text)) category = "work";
  else if (email.listUnsubscribe || /\b(newsletter|digest|weekly update|unsubscribe)\b/i.test(text)) category = "newsletters";
  else if (email.labels.includes("CATEGORY_PROMOTIONS") || /\b(sale|offer|coupon|discount|deal|promo)\b/i.test(text)) category = "promotions";
  else if (email.labels.includes("SPAM") || /\b(lottery|winner|crypto|giveaway|wire transfer)\b/i.test(text)) category = "spam-like";
  else if (!email.listUnsubscribe) category = "personal";

  const keep = ["important", "finance", "work", "personal"].includes(category) || email.important || email.starred;
  const safeToDelete = !keep && ["promotions", "newsletters", "spam-like", "automated"].includes(category);

  return {
    id: email.id,
    category,
    keep,
    safeToDelete,
    confidence: safeToDelete ? 0.72 : 0.82,
    reason: safeToDelete
      ? `Looks like ${category} mail without strong keep signals.`
      : `Kept because it looks like ${category} mail or has important signals.`
  };
}

function toCandidate(
  email: EmailSummary,
  classification: SmartClassification
): SmartCleanCandidate | undefined {
  if (email.important || email.starred) return undefined;
  if (classification.keep || !classification.safeToDelete) return undefined;
  if (["important", "finance", "work", "personal"].includes(classification.category)) return undefined;

  return {
    id: email.id,
    subject: email.subject,
    from: email.from,
    category: classification.category,
    reason: classification.reason,
    confidence: classification.confidence
  };
}

function categoryCounts(classifications: SmartClassification[]) {
  const counts = new Map<SmartCategory, number>();
  for (const item of classifications) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);
}

function isSmartCategory(value: unknown): value is SmartCategory {
  return [
    "important",
    "finance",
    "work",
    "personal",
    "promotions",
    "newsletters",
    "spam-like",
    "automated"
  ].includes(String(value));
}

function clamp(value: number, min: number, max: number, fallback: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}
