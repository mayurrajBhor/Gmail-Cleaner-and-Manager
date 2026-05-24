import type { gmail_v1 } from "googleapis";

export function getHeader(
  headers: gmail_v1.Schema$MessagePartHeader[] | undefined,
  name: string
) {
  return headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

export function decodeBase64Url(data?: string | null) {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

export function extractTextFromPayload(payload?: gmail_v1.Schema$MessagePart | null): string {
  if (!payload) return "";

  const mimeType = payload.mimeType ?? "";
  if (mimeType === "text/plain" && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  if (mimeType === "text/html" && payload.body?.data) {
    return stripHtml(decodeBase64Url(payload.body.data));
  }

  const parts = payload.parts ?? [];
  const plain = parts
    .map((part) => extractTextFromPayload(part))
    .filter(Boolean)
    .join("\n\n");

  return plain.trim();
}

export function stripHtml(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseSender(from: string) {
  const match = from.match(/^(.*?)\s*<([^>]+)>$/);
  if (!match) {
    return {
      name: from,
      email: from
    };
  }

  return {
    name: match[1]?.replace(/^"|"$/g, "").trim() || match[2] || from,
    email: match[2] ?? from
  };
}

export function toGmailDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  const yyyy = date.getUTCFullYear();
  const mm = `${date.getUTCMonth() + 1}`.padStart(2, "0");
  const dd = `${date.getUTCDate()}`.padStart(2, "0");
  return `${yyyy}/${mm}/${dd}`;
}

export function safeQueryValue(value: string) {
  if (/[\s(){}]/.test(value)) {
    return `"${value.replace(/"/g, '\\"')}"`;
  }

  return value;
}
