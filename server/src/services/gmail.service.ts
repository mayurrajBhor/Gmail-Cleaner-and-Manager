import { Buffer } from "node:buffer";
import { google, type gmail_v1 } from "googleapis";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import type { UserDocument } from "../models/User.js";
import { decryptSecret, encryptSecret } from "../utils/crypto.js";
import { AppError } from "../utils/http.js";
import {
  extractTextFromPayload,
  getHeader,
  parseSender,
  safeQueryValue,
  toGmailDate
} from "../utils/gmail.js";

export type Mailbox = "inbox" | "promotions" | "social" | "spam" | "unread" | "all";

const METADATA_FETCH_CONCURRENCY = 4;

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

export type EmailListParams = {
  mailbox?: Mailbox;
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
};

export type TrashMatchingMessagesParams = {
  q?: string;
  labelIds?: string[];
  includeSpamTrash?: boolean;
  pageSize?: number;
};

export type TrashMatchingMessagesResult = {
  requested: number;
  affected: number;
  errors: string[];
  iterations: number;
};

export type SendEmailParams = {
  to: string;
  subject: string;
  text: string;
};

export async function getGmail(user: UserDocument) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(500, "Google OAuth credentials are not configured");
  }

  const oauth2Client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI
  );

  oauth2Client.setCredentials({
    access_token: decryptSecret(user.tokens.accessToken),
    refresh_token: decryptSecret(user.tokens.refreshToken),
    expiry_date: user.tokens.expiryDate ?? undefined,
    scope: user.tokens.scope ?? undefined,
    token_type: user.tokens.tokenType ?? undefined
  });

  oauth2Client.on("tokens", (tokens) => {
    const update: Record<string, unknown> = {};
    if (tokens.access_token) update["tokens.accessToken"] = encryptSecret(tokens.access_token);
    if (tokens.refresh_token) update["tokens.refreshToken"] = encryptSecret(tokens.refresh_token);
    if (tokens.expiry_date) update["tokens.expiryDate"] = tokens.expiry_date;
    if (tokens.scope) update["tokens.scope"] = tokens.scope;
    if (tokens.token_type) update["tokens.tokenType"] = tokens.token_type;

    if (Object.keys(update).length > 0) {
      void User.updateOne({ _id: user._id }, { $set: update }).catch(console.error);
    }
  });

  return google.gmail({ version: "v1", auth: oauth2Client });
}

export async function getProfile(user: UserDocument) {
  const gmail = await getGmail(user);
  const { data } = await gmail.users.getProfile({ userId: "me" });
  return data;
}

export async function listEmails(user: UserDocument, params: EmailListParams) {
  const gmail = await getGmail(user);
  const { labelIds, query, includeSpamTrash } = buildListQuery(params);
  const maxResults = Math.min(params.maxResults ?? 20, 100);

  const response = await gmail.users.messages.list({
    userId: "me",
    labelIds,
    q: query,
    pageToken: params.pageToken,
    maxResults,
    includeSpamTrash
  });

  const messageIds = (response.data.messages ?? [])
    .map((message) => message.id)
    .filter((id): id is string => Boolean(id));
  const emails = await getEmailMetadataWithClient(gmail, messageIds);

  return {
    emails: emails.filter((email): email is EmailSummary => Boolean(email)),
    nextPageToken: response.data.nextPageToken,
    resultSizeEstimate: response.data.resultSizeEstimate ?? 0
  };
}

export async function getEmail(user: UserDocument, messageId: string): Promise<EmailDetail> {
  const gmail = await getGmail(user);
  const { data } = await gmail.users.messages.get({
    userId: "me",
    id: messageId,
    format: "full"
  });

  return toEmailDetail(data);
}

export async function listAllMessageIds(
  user: UserDocument,
  params: {
    q?: string;
    labelIds?: string[];
    max?: number;
    includeSpamTrash?: boolean;
  }
) {
  const gmail = await getGmail(user);
  const max = Math.min(params.max ?? 500, 5000);
  const ids: string[] = [];
  let pageToken: string | undefined;

  do {
    const response = await gmail.users.messages.list({
      userId: "me",
      q: params.q,
      labelIds: params.labelIds,
      pageToken,
      maxResults: Math.min(100, max - ids.length),
      includeSpamTrash: params.includeSpamTrash
    });

    ids.push(...(response.data.messages ?? []).map((message) => message.id).filter(Boolean) as string[]);
    pageToken = response.data.nextPageToken ?? undefined;
  } while (pageToken && ids.length < max);

  return ids.slice(0, max);
}

export async function getEmailMetadataByIds(user: UserDocument, messageIds: string[]) {
  const gmail = await getGmail(user);
  return getEmailMetadataWithClient(gmail, messageIds);
}

export async function trashEmails(user: UserDocument, messageIds: string[]) {
  const gmail = await getGmail(user);
  const results = await runBatchModifyInChunks(gmail, messageIds, {
    addLabelIds: ["TRASH"]
  });

  return summarizeSettled(results);
}

export async function archiveEmails(user: UserDocument, messageIds: string[]) {
  const gmail = await getGmail(user);
  const results = await runBatchModifyInChunks(gmail, messageIds, {
    removeLabelIds: ["INBOX"]
  });

  return summarizeSettled(results);
}

export async function markEmails(user: UserDocument, messageIds: string[], unread: boolean) {
  const gmail = await getGmail(user);
  const results = await runBatchModifyInChunks(gmail, messageIds, unread ? { addLabelIds: ["UNREAD"] } : { removeLabelIds: ["UNREAD"] });

  return summarizeSettled(results);
}

export async function searchResultCount(
  user: UserDocument,
  params: { q?: string; labelIds?: string[]; includeSpamTrash?: boolean }
) {
  const gmail = await getGmail(user);
  const { data } = await gmail.users.messages.list({
    userId: "me",
    q: params.q,
    labelIds: params.labelIds,
    maxResults: 1,
    includeSpamTrash: params.includeSpamTrash
  });

  return data.resultSizeEstimate ?? 0;
}

export async function trashMatchingMessages(
  user: UserDocument,
  params: TrashMatchingMessagesParams
): Promise<TrashMatchingMessagesResult> {
  const gmail = await getGmail(user);
  const pageSize = Math.min(params.pageSize ?? 500, 500);
  const seenIds = new Set<string>();
  const errors: string[] = [];
  let requested = 0;
  let affected = 0;
  let iterations = 0;

  while (true) {
    const response = await gmail.users.messages.list({
      userId: "me",
      q: params.q,
      labelIds: params.labelIds,
      maxResults: pageSize,
      includeSpamTrash: params.includeSpamTrash
    });

    const messageIds = (response.data.messages ?? [])
      .map((message) => message.id)
      .filter((id): id is string => Boolean(id))
      .filter((id) => !seenIds.has(id));

    if (messageIds.length === 0) break;

    iterations += 1;
    messageIds.forEach((id) => seenIds.add(id));
    requested += messageIds.length;

    const result = summarizeSettled(
      await runBatchModifyInChunks(gmail, messageIds, {
        addLabelIds: ["TRASH"]
      })
    );
    affected += result.affected;
    errors.push(...result.errors);
  }

  return { requested, affected, errors, iterations };
}

export async function sendEmail(user: UserDocument, params: SendEmailParams) {
  if (!user.tokens.scope?.split(/\s+/).includes("https://www.googleapis.com/auth/gmail.send")) {
    throw new AppError(403, "Reconnect Gmail to grant digest email send permission");
  }

  const gmail = await getGmail(user);
  const { data } = await gmail.users.messages.send({
    userId: "me",
    requestBody: {
      raw: toBase64Url(createPlainTextMimeMessage(params))
    }
  });

  return data;
}

async function getEmailMetadata(gmail: gmail_v1.Gmail, id: string): Promise<EmailSummary> {
  const { data } = await withRetry(() =>
    gmail.users.messages.get({
      userId: "me",
      id,
      format: "metadata",
      metadataHeaders: ["From", "Subject", "Date", "List-Unsubscribe"]
    })
  );

  return toEmailSummary(data);
}

async function getEmailMetadataWithClient(gmail: gmail_v1.Gmail, messageIds: string[]) {
  const uniqueIds = [...new Set(messageIds)];
  const emails = await mapWithConcurrency(uniqueIds, METADATA_FETCH_CONCURRENCY, (id) => getEmailMetadata(gmail, id));
  return emails.filter((email): email is EmailSummary => Boolean(email));
}

function toEmailSummary(message: gmail_v1.Schema$Message): EmailSummary {
  const headers = message.payload?.headers ?? [];
  const from = getHeader(headers, "From");
  const sender = parseSender(from);
  const labels = message.labelIds ?? [];

  return {
    id: message.id ?? "",
    threadId: message.threadId ?? "",
    subject: getHeader(headers, "Subject") || "(No subject)",
    from,
    senderName: sender.name,
    senderEmail: sender.email,
    date: getHeader(headers, "Date") || new Date(Number(message.internalDate ?? Date.now())).toISOString(),
    snippet: message.snippet ?? "",
    labels,
    sizeEstimate: message.sizeEstimate ?? 0,
    hasAttachments: hasAttachments(message.payload),
    listUnsubscribe: getHeader(headers, "List-Unsubscribe"),
    unread: labels.includes("UNREAD"),
    important: labels.includes("IMPORTANT"),
    starred: labels.includes("STARRED")
  };
}

function toEmailDetail(message: gmail_v1.Schema$Message): EmailDetail {
  const summary = toEmailSummary(message);
  const headers = message.payload?.headers ?? [];

  return {
    ...summary,
    to: getHeader(headers, "To"),
    cc: getHeader(headers, "Cc"),
    body: extractTextFromPayload(message.payload),
    attachments: collectAttachments(message.payload)
  };
}

function collectAttachments(payload?: gmail_v1.Schema$MessagePart | null): EmailDetail["attachments"] {
  if (!payload) return [];
  const current: EmailDetail["attachments"] =
    payload.filename && payload.body?.attachmentId
      ? [
          {
            filename: payload.filename,
            mimeType: payload.mimeType ?? "application/octet-stream",
            size: payload.body.size ?? 0,
            attachmentId: payload.body.attachmentId
          }
        ]
      : [];

  return [...current, ...(payload.parts ?? []).flatMap((part) => collectAttachments(part))];
}

function hasAttachments(payload?: gmail_v1.Schema$MessagePart | null): boolean {
  if (!payload) return false;
  if (payload.filename && payload.body?.attachmentId) return true;
  return (payload.parts ?? []).some((part) => hasAttachments(part));
}

function summarizeSettled(results: PromiseSettledResult<unknown>[]) {
  const errors = results
    .filter((result): result is PromiseRejectedResult => result.status === "rejected")
    .map((result) => (result.reason instanceof Error ? result.reason.message : String(result.reason)));

  return {
    requested: results.length,
    affected: results.length - errors.length,
    errors
  };
}

async function runInChunks<T>(
  items: T[],
  chunkSize: number,
  worker: (item: T) => Promise<unknown>
) {
  const results: PromiseSettledResult<unknown>[] = [];

  for (let index = 0; index < items.length; index += chunkSize) {
    const chunk = items.slice(index, index + chunkSize);
    results.push(...(await Promise.allSettled(chunk.map(worker))));
  }

  return results;
}

async function mapWithConcurrency<T, TResult>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<TResult>
) {
  const results: Array<TResult | undefined> = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      try {
        results[index] = await worker(items[index] as T);
      } catch (error) {
        console.warn("Gmail metadata fetch failed", error);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, next));
  return results;
}

async function withRetry<T>(operation: () => Promise<T>, retries = 3): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === retries) break;
      await delay(300 * 2 ** attempt);
    }
  }

  throw lastError;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createPlainTextMimeMessage(params: SendEmailParams) {
  return [
    `To: ${params.to}`,
    `Subject: ${encodeMimeHeader(params.subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    params.text
  ].join("\r\n");
}

function encodeMimeHeader(value: string) {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function toBase64Url(value: string) {
  return Buffer.from(value, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function runBatchModifyInChunks(
  gmail: gmail_v1.Gmail,
  messageIds: string[],
  labels: { addLabelIds?: string[]; removeLabelIds?: string[] }
) {
  const uniqueIds = [...new Set(messageIds)];
  const chunkSize = 1000; // Gmail API batchModify allows up to 1000 ids/request.
  const results: PromiseSettledResult<unknown>[] = [];

  for (let index = 0; index < uniqueIds.length; index += chunkSize) {
    const chunk = uniqueIds.slice(index, index + chunkSize);
    try {
      await gmail.users.messages.batchModify({
        userId: "me",
        requestBody: {
          ids: chunk,
          addLabelIds: labels.addLabelIds,
          removeLabelIds: labels.removeLabelIds
        }
      });
      results.push(
        ...chunk.map(
          () =>
            ({
              status: "fulfilled",
              value: undefined
            }) satisfies PromiseFulfilledResult<unknown>
        )
      );
    } catch (error) {
      // Fallback to per-message modify for partial progress when batch call fails.
      const fallback = await runInChunks(chunk, 50, (id) =>
        gmail.users.messages.modify({
          userId: "me",
          id,
          requestBody: {
            addLabelIds: labels.addLabelIds,
            removeLabelIds: labels.removeLabelIds
          }
        })
      );
      results.push(...fallback);
      if (fallback.length === 0) {
        results.push({
          status: "rejected",
          reason: error
        });
      }
    }
  }

  return results;
}

export function buildListQuery(params: EmailListParams) {
  const labelIds: string[] = [];
  const queryParts: string[] = [];
  let includeSpamTrash = false;

  switch (params.mailbox ?? "inbox") {
    case "inbox":
      labelIds.push("INBOX");
      break;
    case "promotions":
      labelIds.push("CATEGORY_PROMOTIONS");
      break;
    case "social":
      labelIds.push("CATEGORY_SOCIAL");
      break;
    case "spam":
      labelIds.push("SPAM");
      includeSpamTrash = true;
      break;
    case "unread":
      queryParts.push("is:unread");
      break;
    case "all":
      break;
  }

  if (params.sender) queryParts.push(`from:${safeQueryValue(params.sender)}`);
  if (params.dateFrom) {
    const value = toGmailDate(params.dateFrom);
    if (value) queryParts.push(`after:${value}`);
  }
  if (params.dateTo) {
    const value = toGmailDate(params.dateTo);
    if (value) queryParts.push(`before:${value}`);
  }
  if (params.label) queryParts.push(`label:${safeQueryValue(params.label)}`);
  if (params.attachments) queryParts.push("has:attachment");
  if (params.unread) queryParts.push("is:unread");
  if (params.important) queryParts.push("is:important");
  if (params.query) queryParts.push(params.query);

  return {
    labelIds: labelIds.length > 0 ? labelIds : undefined,
    query: queryParts.join(" ") || undefined,
    includeSpamTrash
  };
}
