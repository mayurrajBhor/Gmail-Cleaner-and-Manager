import { EmailAnalysis } from "../models/EmailAnalysis.js";
import type { UserDocument } from "../models/User.js";
import { env } from "../config/env.js";
import type { EmailDetail, EmailSummary } from "./gmail.service.js";

export type EmailCategory =
  | "important"
  | "promotions"
  | "newsletters"
  | "spam-like"
  | "finance"
  | "work"
  | "personal";

export type ActionItem = {
  title: string;
  deadline?: string;
  confidence: number;
};

export type AnalysisResult = {
  summary: string;
  bullets: string[];
  actionItems: ActionItem[];
  meetings: string[];
  deadlines: string[];
  category: EmailCategory;
  priority: number;
  urgent: boolean;
  safeToDelete: boolean;
  deletionReason: string;
  provider: "openai" | "gemini" | "groq" | "heuristic";
};

export type DigestMetadata = {
  scanned?: number;
  resultSizeEstimate?: number;
  windowLabel?: string;
};

const categoryValues: EmailCategory[] = [
  "important",
  "promotions",
  "newsletters",
  "spam-like",
  "finance",
  "work",
  "personal"
];

export async function analyzeAndStoreEmail(
  user: UserDocument,
  email: EmailDetail,
  force = false
) {
  if (!force) {
    const cached = await EmailAnalysis.findOne({ userId: user._id, messageId: email.id }).lean();
    if (cached) return cached;
  }

  const analysis = await analyzeEmail(email);

  return EmailAnalysis.findOneAndUpdate(
    { userId: user._id, messageId: email.id },
    {
      userId: user._id,
      messageId: email.id,
      ...analysis
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
}

export async function analyzeEmail(email: EmailDetail | EmailSummary): Promise<AnalysisResult> {
  const body = "body" in email ? email.body : email.snippet;

  if (env.AI_PROVIDER === "openai" && env.OPENAI_API_KEY) {
    try {
      return await analyzeWithOpenAI(email, body);
    } catch (error) {
      console.warn("OpenAI analysis failed; using heuristic fallback", error);
    }
  }

  if (env.AI_PROVIDER === "gemini" && env.GEMINI_API_KEY) {
    try {
      return await analyzeWithGemini(email, body);
    } catch (error) {
      console.warn("Gemini analysis failed; using heuristic fallback", error);
    }
  }

  if (env.AI_PROVIDER === "groq" && env.GROQ_API_KEY) {
    try {
      return await analyzeWithGroq(email, body);
    } catch (error) {
      console.warn("Groq analysis failed; using heuristic fallback", error);
    }
  }

  return heuristicAnalyze(email, body);
}

export async function generateReplyDraft(email: EmailDetail, tone: "concise" | "friendly" | "formal") {
  const prompt = {
    subject: email.subject,
    from: email.from,
    body: email.body.slice(0, 8000),
    tone
  };

  if (env.OPENAI_API_KEY) {
    const text = await callOpenAI(
      "Write a useful reply draft. Return only the draft email text, no surrounding commentary.",
      JSON.stringify(prompt)
    );
    return text.trim();
  }

  return `Hi,\n\nThanks for your email. I reviewed your message and will follow up with the requested details.\n\nBest,`;
}

export async function generateDigest(emails: EmailSummary[], metadata: DigestMetadata = {}) {
  const compact = emails.slice(0, 100).map((email) => ({
    from: email.from,
    subject: email.subject,
    snippet: email.snippet,
    labels: email.labels,
    unread: email.unread,
    important: email.important,
    starred: email.starred
  }));
  const prompt = {
    window: metadata.windowLabel ?? "recent email",
    scanned: metadata.scanned ?? emails.length,
    resultSizeEstimate: metadata.resultSizeEstimate ?? emails.length,
    emails: compact
  };

  if (env.OPENAI_API_KEY) {
    const text = await callOpenAI(
      "Create a concise daily Gmail digest with sections: urgent, action items, worth reading, can ignore, and cleanup candidates. Return markdown only.",
      JSON.stringify(prompt)
    );
    return text.trim();
  }

  if (env.AI_PROVIDER === "groq" && env.GROQ_API_KEY) {
    const response = await callGroqJson<{ digest?: string }>(
      "Create a concise daily Gmail digest. Return JSON only: {\"digest\":\"markdown text\"}. Include sections: urgent, action items, worth reading, can ignore, cleanup candidates.",
      prompt
    );
    if (response.digest) return response.digest.trim();
  }

  const unread = emails.filter((email) => email.unread).length;
  const important = emails.filter((email) => email.important).length;
  const topSubjects = emails
    .filter((email) => email.important || email.unread)
    .slice(0, 8)
    .map((email) => `- ${email.subject} (${email.senderName || email.senderEmail})`)
    .join("\n");

  return [
    "## Daily Digest",
    "",
    `- ${emails.length} messages scanned.`,
    `- ${unread} unread messages.`,
    `- ${important} messages marked important.`,
    "",
    "## Worth reading",
    topSubjects || "- No high-signal messages found in this scan.",
    "",
    "## Cleanup candidates",
    "- Promotions, newsletters, social notifications, and spam-like messages are best handled by the daily category sweep."
  ].join("\n");
}

async function analyzeWithOpenAI(email: EmailDetail | EmailSummary, body: string) {
  const text = await callOpenAI(systemPrompt(), JSON.stringify(emailPrompt(email, body)));
  return normalizeAnalysis(parseJson(text), "openai", email, body);
}

async function analyzeWithGemini(email: EmailDetail | EmailSummary, body: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `${systemPrompt()}\n\n${JSON.stringify(emailPrompt(email, body))}` }]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 900
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Gemini request failed with ${response.status}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  return normalizeAnalysis(parseJson(text), "gemini", email, body);
}

async function analyzeWithGroq(email: EmailDetail | EmailSummary, body: string) {
  const text = await callGroq(systemPrompt(), JSON.stringify(emailPrompt(email, body)));
  return normalizeAnalysis(parseJson(text), "groq", email, body);
}

async function callOpenAI(system: string, user: string) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      input: [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      max_output_tokens: 1200
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI request failed with ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  return extractOpenAIText(data);
}

export async function callGroqJson<T>(system: string, user: unknown): Promise<T> {
  const text = await callGroq(system, JSON.stringify(user));
  return parseJson(text) as T;
}

async function callGroq(system: string, user: string) {
  if (!env.GROQ_API_KEY) {
    throw new Error("Groq API key is not configured");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: env.GROQ_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ],
      temperature: 0,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq request failed with ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "{}";
}

function systemPrompt() {
  return [
    "You analyze Gmail messages for inbox cleanup.",
    "Return only JSON with keys: summary, bullets, actionItems, meetings, deadlines, category, priority, urgent, safeToDelete, deletionReason.",
    "category must be one of: important, promotions, newsletters, spam-like, finance, work, personal.",
    "priority is 0-100. safeToDelete should only be true for obvious promotions, newsletters, spam-like messages, duplicate alerts, expired offers, or non-personal notifications.",
    "Never mark legal, finance, health, personal, work, password, security, travel, or deadline-bearing emails as safe to delete."
  ].join(" ");
}

function emailPrompt(email: EmailDetail | EmailSummary, body: string) {
  return {
    from: email.from,
    subject: email.subject,
    date: email.date,
    labels: email.labels,
    listUnsubscribe: email.listUnsubscribe,
    snippet: email.snippet,
    body: body.slice(0, 12000)
  };
}

function parseJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("AI response was not valid JSON");
  }
}

function normalizeAnalysis(
  raw: unknown,
  provider: AnalysisResult["provider"],
  email: EmailDetail | EmailSummary,
  body: string
): AnalysisResult {
  const fallback = heuristicAnalyze(email, body);
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const category = categoryValues.includes(value.category as EmailCategory)
    ? (value.category as EmailCategory)
    : fallback.category;

  return {
    summary: stringValue(value.summary, fallback.summary),
    bullets: stringArray(value.bullets, fallback.bullets).slice(0, 5),
    actionItems: normalizeActionItems(value.actionItems, fallback.actionItems),
    meetings: stringArray(value.meetings, fallback.meetings).slice(0, 5),
    deadlines: stringArray(value.deadlines, fallback.deadlines).slice(0, 5),
    category,
    priority: numberRange(value.priority, fallback.priority, 0, 100),
    urgent: booleanValue(value.urgent, fallback.urgent),
    safeToDelete: booleanValue(value.safeToDelete, fallback.safeToDelete) && canSafelyDelete(category, email, body),
    deletionReason: stringValue(value.deletionReason, fallback.deletionReason),
    provider
  };
}

function normalizeActionItems(raw: unknown, fallback: ActionItem[]) {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .map<ActionItem | undefined>((item) => {
      if (!item || typeof item !== "object") return undefined;
      const record = item as Record<string, unknown>;
      const title = stringValue(record.title, "");
      if (!title) return undefined;
      return {
        title,
        deadline: typeof record.deadline === "string" ? record.deadline : undefined,
        confidence: numberRange(record.confidence, 0.5, 0, 1)
      };
    })
    .filter((item): item is ActionItem => Boolean(item))
    .slice(0, 6);
}

function heuristicAnalyze(email: EmailDetail | EmailSummary, body: string): AnalysisResult {
  const text = `${email.subject} ${email.from} ${email.snippet} ${body}`.toLowerCase();
  const category = categorizeText(text, email);
  const urgent = /\b(urgent|asap|today|immediately|deadline|overdue|final notice|action required)\b/i.test(text);
  const actionItems = extractActionItems(text);
  const deadlines = extractDeadlines(text);
  const meetings = extractMeetings(text);
  const priority = scorePriority({ email, category, urgent, actionItems, deadlines });
  const safeToDelete = canSafelyDelete(category, email, body);
  const sentences = (body || email.snippet || email.subject)
    .split(/[.!?]\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  return {
    summary: sentences[0]?.slice(0, 240) || email.snippet || email.subject,
    bullets: sentences.slice(0, 3).map((sentence) => sentence.slice(0, 180)),
    actionItems,
    meetings,
    deadlines,
    category,
    priority,
    urgent,
    safeToDelete,
    deletionReason: safeToDelete
      ? "Looks like promotional, newsletter, or spam-like email without personal action signals."
      : "",
    provider: "heuristic"
  };
}

function categorizeText(text: string, email: EmailDetail | EmailSummary): EmailCategory {
  if (email.important || /\b(action required|security alert|password|invoice overdue|deadline)\b/i.test(text)) {
    return "important";
  }
  if (/\b(bank|statement|invoice|receipt|payment|tax|upi|credit card|debit|portfolio)\b/i.test(text)) {
    return "finance";
  }
  if (/\b(meeting|project|sprint|proposal|client|contract|interview|resume|candidate)\b/i.test(text)) {
    return "work";
  }
  if (email.listUnsubscribe || /\b(newsletter|digest|weekly update|unsubscribe)\b/i.test(text)) {
    return "newsletters";
  }
  if (email.labels.includes("CATEGORY_PROMOTIONS") || /\b(sale|offer|coupon|discount|deal|promo|clearance)\b/i.test(text)) {
    return "promotions";
  }
  if (email.labels.includes("SPAM") || /\b(lottery|winner|crypto giveaway|wire transfer|verify now)\b/i.test(text)) {
    return "spam-like";
  }
  return "personal";
}

function canSafelyDelete(category: EmailCategory, email: EmailDetail | EmailSummary, body: string) {
  if (email.important || email.starred) return false;
  if (/\b(invoice|receipt|statement|password|security|booking|ticket|deadline|meeting|appointment)\b/i.test(body)) {
    return false;
  }
  return ["promotions", "newsletters", "spam-like"].includes(category);
}

function scorePriority(input: {
  email: EmailDetail | EmailSummary;
  category: EmailCategory;
  urgent: boolean;
  actionItems: ActionItem[];
  deadlines: string[];
}) {
  let score = 35;
  if (input.email.important) score += 30;
  if (input.email.unread) score += 10;
  if (input.urgent) score += 25;
  if (input.actionItems.length > 0) score += 15;
  if (input.deadlines.length > 0) score += 10;
  if (["promotions", "newsletters", "spam-like"].includes(input.category)) score -= 20;
  return Math.max(0, Math.min(100, score));
}

function extractActionItems(text: string): ActionItem[] {
  const matches = text.match(/\b(please|kindly|need you to|action required|can you|must|submit|review|approve)[^.?!]{5,140}/gi) ?? [];
  return matches.slice(0, 5).map((title) => ({
    title: title.trim(),
    confidence: /action required|must|submit|approve/i.test(title) ? 0.8 : 0.55
  }));
}

function extractDeadlines(text: string) {
  return (
    text.match(
      /\b(by|before|due|deadline|on)\s+((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|today|tomorrow|monday|tuesday|wednesday|thursday|friday)\b/gi
    ) ?? []
  ).slice(0, 5);
}

function extractMeetings(text: string) {
  return (
    text.match(/\b(meeting|call|webinar|appointment|interview|demo)\b[^.?!]{0,100}/gi) ?? []
  ).slice(0, 5);
}

function extractOpenAIText(data: unknown) {
  const record = data as Record<string, unknown>;
  if (typeof record.output_text === "string") return record.output_text;

  const output = Array.isArray(record.output) ? record.output : [];
  return output
    .flatMap((item) => {
      const content = (item as Record<string, unknown>).content;
      return Array.isArray(content) ? content : [];
    })
    .map((content) => {
      const contentRecord = content as Record<string, unknown>;
      return contentRecord.text ?? contentRecord.output_text ?? "";
    })
    .join("\n");
}

function stringValue(value: unknown, fallback: string) {
  return typeof value === "string" ? value : fallback;
}

function stringArray(value: unknown, fallback: string[]) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : fallback;
}

function booleanValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function numberRange(value: unknown, fallback: number, min: number, max: number) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}
