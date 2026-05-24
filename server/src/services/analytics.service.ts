import type { UserDocument } from "../models/User.js";
import { getProfile, listEmails, searchResultCount } from "./gmail.service.js";

export async function getDashboardAnalytics(user: UserDocument) {
  const profile = await getProfile(user);
  const [inbox, unread, promotions, social, spam, recent] = await Promise.all([
    searchResultCount(user, { labelIds: ["INBOX"] }),
    searchResultCount(user, { q: "is:unread" }),
    searchResultCount(user, { labelIds: ["CATEGORY_PROMOTIONS"] }),
    searchResultCount(user, { labelIds: ["CATEGORY_SOCIAL"] }),
    searchResultCount(user, { labelIds: ["SPAM"], includeSpamTrash: true }),
    listEmails(user, { mailbox: "all", maxResults: 100 })
  ]);

  const frequentSenders = senderDistribution(recent.emails).slice(0, 8);
  const storageUsageMb = estimateStorageMb(recent.emails, profile.messagesTotal ?? 0);
  const weeklyActivity = await getWeeklyActivity(user);

  return {
    emailAddress: profile.emailAddress,
    totalEmails: profile.messagesTotal ?? 0,
    totalThreads: profile.threadsTotal ?? 0,
    unreadEmails: unread,
    storageUsageMb,
    storageEstimate: true,
    frequentSenders,
    categoryDistribution: [
      { name: "Inbox", value: inbox },
      { name: "Unread", value: unread },
      { name: "Promotions", value: promotions },
      { name: "Social", value: social },
      { name: "Spam", value: spam }
    ],
    weeklyActivity
  };
}

function senderDistribution(emails: Awaited<ReturnType<typeof listEmails>>["emails"]) {
  const counts = new Map<string, { sender: string; email: string; count: number }>();
  for (const email of emails) {
    const key = email.senderEmail.toLowerCase();
    const existing = counts.get(key) ?? { sender: email.senderName || email.senderEmail, email: key, count: 0 };
    existing.count += 1;
    counts.set(key, existing);
  }

  return [...counts.values()].sort((a, b) => b.count - a.count);
}

function estimateStorageMb(emails: Awaited<ReturnType<typeof listEmails>>["emails"], totalEmails: number) {
  if (emails.length === 0 || totalEmails === 0) return 0;
  const sampledBytes = emails.reduce((sum, email) => sum + email.sizeEstimate, 0);
  const average = sampledBytes / emails.length;
  return Math.round((average * totalEmails) / 1024 / 1024);
}

async function getWeeklyActivity(user: UserDocument) {
  const days = [...Array(7)].map((_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return date;
  });

  return Promise.all(
    days.map(async (date) => {
      const next = new Date(date);
      next.setDate(next.getDate() + 1);
      const yyyy = date.toISOString().slice(0, 10).replace(/-/g, "/");
      const yyyyNext = next.toISOString().slice(0, 10).replace(/-/g, "/");
      const count = await searchResultCount(user, { q: `after:${yyyy} before:${yyyyNext}` });
      return {
        day: date.toLocaleDateString("en", { weekday: "short" }),
        count
      };
    })
  );
}
