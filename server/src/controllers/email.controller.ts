import type { Request, Response } from "express";
import { z } from "zod";
import type { UserDocument } from "../models/User.js";
import {
  archiveEmails,
  getEmail,
  listAllMessageIds,
  listEmails,
  markEmails,
  trashEmails,
  type Mailbox
} from "../services/gmail.service.js";
import { analyzeAndStoreEmail, generateReplyDraft } from "../services/ai.service.js";
import { cleanupCategoryMail, cleanupCategoryValues, defaultCleanupCategories } from "../services/category-cleanup.service.js";
import { runSmartClean } from "../services/smart-cleaner.service.js";
import { buildUnsubscribeAssistant } from "../services/unsubscribe.service.js";
import { safeQueryValue } from "../utils/gmail.js";
import { AppError } from "../utils/http.js";

const bulkSchema = z.object({
  messageIds: z.array(z.string().min(1)).min(1).max(2000)
});

const MAX_SCAN_LIMIT = 500;
const scanLimitSchema = z.coerce
  .number()
  .int()
  .min(1)
  .default(MAX_SCAN_LIMIT)
  .transform((value) => Math.min(value, MAX_SCAN_LIMIT));
const maxScanSchema = z.coerce
  .number()
  .int()
  .min(100)
  .default(MAX_SCAN_LIMIT)
  .transform((value) => Math.min(value, MAX_SCAN_LIMIT));
const cleanupCategorySchema = z.enum(cleanupCategoryValues);

function userFrom(res: Response) {
  return res.locals.user as UserDocument;
}

function messageIdFrom(req: Request) {
  const id = req.params.id;
  if (!id || Array.isArray(id)) {
    throw new AppError(400, "Message id is required");
  }
  return id;
}

export async function getEmails(req: Request, res: Response) {
  const user = userFrom(res);
  const mailbox = (req.query.mailbox?.toString() ?? "inbox") as Mailbox;

  const data = await listEmails(user, {
    mailbox,
    pageToken: req.query.pageToken?.toString(),
    maxResults: req.query.maxResults ? Number(req.query.maxResults) : 20,
    sender: req.query.sender?.toString(),
    dateFrom: req.query.dateFrom?.toString(),
    dateTo: req.query.dateTo?.toString(),
    label: req.query.label?.toString(),
    attachments: req.query.attachments === "true",
    unread: req.query.unread === "true",
    important: req.query.important === "true",
    query: req.query.query?.toString()
  });

  res.json(data);
}

export async function getEmailDetails(req: Request, res: Response) {
  const email = await getEmail(userFrom(res), messageIdFrom(req));
  res.json({ email });
}

export async function analyzeMessage(req: Request, res: Response) {
  const email = await getEmail(userFrom(res), messageIdFrom(req));
  const analysis = await analyzeAndStoreEmail(userFrom(res), email, req.query.force === "true");
  res.json({ analysis });
}

export async function bulkTrash(req: Request, res: Response) {
  const { messageIds } = bulkSchema.parse(req.body);
  res.json(await trashEmails(userFrom(res), messageIds));
}

export async function bulkArchive(req: Request, res: Response) {
  const { messageIds } = bulkSchema.parse(req.body);
  res.json(await archiveEmails(userFrom(res), messageIds));
}

export async function bulkMarkRead(req: Request, res: Response) {
  const { messageIds } = bulkSchema.parse(req.body);
  res.json(await markEmails(userFrom(res), messageIds, false));
}

export async function bulkMarkUnread(req: Request, res: Response) {
  const { messageIds } = bulkSchema.parse(req.body);
  res.json(await markEmails(userFrom(res), messageIds, true));
}

export async function cleanupOlderThan(req: Request, res: Response) {
  const schema = z.object({
    days: z.coerce.number().int().min(1).max(3650),
    mailbox: z.enum(["promotions", "spam", "inbox", "all"]).default("promotions"),
    dryRun: z.boolean().default(true),
    max: scanLimitSchema
  });
  const input = schema.parse(req.body);
  const labelIds =
    input.mailbox === "promotions"
      ? ["CATEGORY_PROMOTIONS"]
      : input.mailbox === "spam"
        ? ["SPAM"]
        : input.mailbox === "inbox"
          ? ["INBOX"]
          : undefined;
  const ids = await listAllMessageIds(userFrom(res), {
    q: `older_than:${input.days}d`,
    labelIds,
    max: input.max,
    includeSpamTrash: input.mailbox === "spam"
  });

  if (input.dryRun) {
    res.json({ dryRun: true, candidateCount: ids.length, messageIds: ids });
    return;
  }

  const result = await trashEmails(userFrom(res), ids);
  res.json({ dryRun: false, ...result });
}

export async function cleanupBySender(req: Request, res: Response) {
  const schema = z.object({
    sender: z.string().min(3),
    dryRun: z.boolean().default(true),
    max: scanLimitSchema
  });
  const input = schema.parse(req.body);
  const ids = await listAllMessageIds(userFrom(res), {
    q: `from:${safeQueryValue(input.sender)}`,
    max: input.max
  });

  if (input.dryRun) {
    res.json({ dryRun: true, candidateCount: ids.length, messageIds: ids });
    return;
  }

  const result = await trashEmails(userFrom(res), ids);
  res.json({ dryRun: false, ...result });
}

export async function cleanupCategories(req: Request, res: Response) {
  const schema = z.object({
    dryRun: z.boolean().default(true),
    categories: z.array(cleanupCategorySchema).min(1).default(defaultCleanupCategories)
  });
  const input = schema.parse(req.body ?? {});
  res.json(await cleanupCategoryMail(userFrom(res), input));
}

export async function smartCleanup(req: Request, res: Response) {
  const schema = z.object({
    dryRun: z.boolean().default(true),
    mailbox: z.enum(["inbox", "promotions", "social", "spam", "unread", "all"]).default("all"),
    maxScan: maxScanSchema,
    useAi: z.boolean().default(true)
  });
  const input = schema.parse(req.body ?? {});
  res.json({ run: await runSmartClean(userFrom(res), input) });
}

export async function listSenders(req: Request, res: Response) {
  const schema = z.object({
    mailbox: z.enum(["inbox", "promotions", "social", "spam", "unread", "all"]).default("all"),
    maxScan: maxScanSchema,
    limit: z.coerce.number().int().min(1).max(200).default(50)
  });
  const input = schema.parse(req.query);
  const emailData = await listEmails(userFrom(res), {
    mailbox: input.mailbox,
    maxResults: Math.min(input.maxScan, 100)
  });

  const senderMap = new Map<
    string,
    {
      sender: string;
      email: string;
      count: number;
      unreadCount: number;
      importantCount: number;
      latestDate: string;
      subjects: string[];
    }
  >();

  let nextPageToken = emailData.nextPageToken;
  let scanned = emailData.emails.length;
  const seed = [...emailData.emails];

  while (nextPageToken && scanned < input.maxScan) {
    const page = await listEmails(userFrom(res), {
      mailbox: input.mailbox,
      maxResults: Math.min(input.maxScan - scanned, 100),
      pageToken: nextPageToken
    });
    seed.push(...page.emails);
    scanned += page.emails.length;
    nextPageToken = page.nextPageToken;
  }

  for (const email of seed) {
    const key = email.senderEmail.toLowerCase();
    const entry = senderMap.get(key) ?? {
      sender: email.senderName || email.senderEmail,
      email: email.senderEmail,
      count: 0,
      unreadCount: 0,
      importantCount: 0,
      latestDate: email.date,
      subjects: []
    };
    entry.count += 1;
    if (email.unread) entry.unreadCount += 1;
    if (email.important) entry.importantCount += 1;
    if (new Date(email.date).getTime() > new Date(entry.latestDate).getTime()) {
      entry.latestDate = email.date;
    }
    if (entry.subjects.length < 3 && !entry.subjects.includes(email.subject)) {
      entry.subjects.push(email.subject);
    }
    senderMap.set(key, entry);
  }

  const senders = [...senderMap.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, input.limit);

  res.json({ senders, scanned });
}

export async function replyDraft(req: Request, res: Response) {
  const schema = z.object({ tone: z.enum(["concise", "friendly", "formal"]).default("concise") });
  const input = schema.parse(req.body ?? {});
  const email = await getEmail(userFrom(res), messageIdFrom(req));
  const draft = await generateReplyDraft(email, input.tone);
  res.json({ draft });
}

export async function unsubscribeAssistant(req: Request, res: Response) {
  const email = await getEmail(userFrom(res), messageIdFrom(req));
  res.json(buildUnsubscribeAssistant(email));
}
