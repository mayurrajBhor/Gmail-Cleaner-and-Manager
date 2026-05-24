import type { UserDocument } from "../models/User.js";
import { generateDigest } from "./ai.service.js";
import { listEmails, sendEmail, type EmailSummary } from "./gmail.service.js";

const DAILY_DIGEST_MAX_MESSAGES = 500;

export type DailyDigestResult = {
  digest: string;
  emails: EmailSummary[];
  scanned: number;
  resultSizeEstimate: number;
};

export async function buildDailyDigest(user: UserDocument): Promise<DailyDigestResult> {
  const emails: EmailSummary[] = [];
  let pageToken: string | undefined;
  let resultSizeEstimate = 0;

  do {
    const page = await listEmails(user, {
      mailbox: "all",
      query: "newer_than:1d -in:trash",
      pageToken,
      maxResults: Math.min(100, DAILY_DIGEST_MAX_MESSAGES - emails.length)
    });

    emails.push(...page.emails);
    resultSizeEstimate = Math.max(resultSizeEstimate, page.resultSizeEstimate);
    pageToken = page.nextPageToken ?? undefined;
  } while (pageToken && emails.length < DAILY_DIGEST_MAX_MESSAGES);

  const digest = await generateDigest(emails, {
    scanned: emails.length,
    resultSizeEstimate,
    windowLabel: "last 24 hours"
  });

  return {
    digest,
    emails,
    scanned: emails.length,
    resultSizeEstimate
  };
}

export async function sendDailyDigestEmail(user: UserDocument) {
  const digest = await buildDailyDigest(user);
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "medium"
  }).format(new Date());
  const estimate =
    digest.resultSizeEstimate > digest.scanned
      ? `\nGmail estimate: ${digest.resultSizeEstimate} matching messages. Summarized latest ${digest.scanned}.`
      : "";

  const text = [
    `Daily Gmail Digest - ${date}`,
    `Account: ${user.email}`,
    `Window: last 24 hours`,
    `Messages summarized: ${digest.scanned}${estimate}`,
    "",
    digest.digest
  ].join("\n");

  const message = await sendEmail(user, {
    to: user.email,
    subject: `Daily Gmail Digest - ${date}`,
    text
  });

  return {
    sent: true,
    messageId: message.id,
    scanned: digest.scanned,
    resultSizeEstimate: digest.resultSizeEstimate
  };
}
