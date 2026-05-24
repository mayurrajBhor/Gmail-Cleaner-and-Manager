import cron from "node-cron";
import { env } from "../config/env.js";
import { CleanPolicy } from "../models/CleanPolicy.js";
import { CleanRun } from "../models/CleanRun.js";
import { User, type UserDocument } from "../models/User.js";
import {
  archiveEmails,
  getEmailMetadataByIds,
  listAllMessageIds,
  trashEmails
} from "./gmail.service.js";
import { safeQueryValue } from "../utils/gmail.js";

type Candidate = {
  id: string;
  subject: string;
  from: string;
  reason: string;
  important: boolean;
  starred: boolean;
};

export async function getOrCreatePolicy(user: UserDocument) {
  const policy = await CleanPolicy.findOneAndUpdate(
    { userId: user._id },
    { $setOnInsert: { userId: user._id, maxPerRun: 500, dailyAutomationTime: "08:00" } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  if (policy.maxPerRun > 500) {
    const upgraded = await CleanPolicy.findOneAndUpdate(
      { userId: user._id, maxPerRun: { $gt: 500 } },
      { $set: { maxPerRun: 500 } },
      { new: true }
    ).lean();
    return withPolicyDefaults(upgraded ?? policy);
  }

  return withPolicyDefaults(policy);
}

export async function updatePolicy(user: UserDocument, body: Record<string, unknown>) {
  const allowed = [
    "enabled",
    "action",
    "promotionsOlderThanDays",
    "spamOlderThanDays",
    "newslettersOlderThanDays",
    "archiveInboxOlderThanDays",
    "senderDenylist",
    "excludeImportant",
    "excludeStarred",
    "maxPerRun",
    "dailyDigestEnabled",
    "dailyCategorySweepEnabled",
    "dailyAutomationTime"
  ];
  const update = Object.fromEntries(Object.entries(body).filter(([key]) => allowed.includes(key)));

  const policy = await CleanPolicy.findOneAndUpdate(
    { userId: user._id },
    { $set: update, $setOnInsert: { userId: user._id } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  ).lean();

  return policy ? withPolicyDefaults(policy) : policy;
}

export async function runCleanPolicy(user: UserDocument, dryRun = true) {
  const policy = await getOrCreatePolicy(user);
  const candidates = await collectCandidates(user, policy);
  const selected = candidates.slice(0, policy.maxPerRun);

  let affectedCount = 0;
  let errors: string[] = [];

  if (!dryRun && selected.length > 0) {
    const ids = selected.map((candidate) => candidate.id);
    const result = policy.action === "archive" ? await archiveEmails(user, ids) : await trashEmails(user, ids);
    affectedCount = result.affected;
    errors = result.errors;
  }

  const run = await CleanRun.create({
    userId: user._id,
    dryRun,
    action: policy.action,
    candidateCount: candidates.length,
    affectedCount,
    skippedCount: Math.max(0, candidates.length - selected.length),
    errors,
    candidates: selected.map((candidate) => ({
      id: candidate.id,
      subject: candidate.subject,
      from: candidate.from,
      reason: candidate.reason
    }))
  });

  await CleanPolicy.updateOne({ userId: user._id }, { $set: { lastRunAt: new Date() } });

  return run.toObject();
}

export async function getCleanHistory(user: UserDocument) {
  return CleanRun.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20).lean();
}

export function startAutoCleanerScheduler() {
  if (!env.ENABLE_SCHEDULER) {
    console.log("Auto-clean scheduler disabled");
    return;
  }

  cron.schedule(env.AUTO_CLEAN_CRON, () => {
    void runScheduledPolicies().catch((error) => {
      console.error("Scheduled auto-clean failed", error);
    });
  });

  console.log(`Auto-clean scheduler active: ${env.AUTO_CLEAN_CRON}`);
}

async function runScheduledPolicies() {
  const policies = await CleanPolicy.find({ enabled: true }).lean();

  for (const policy of policies) {
    const user = await User.findById(policy.userId);
    if (!user) continue;
    await runCleanPolicy(user as UserDocument, false);
  }
}

async function collectCandidates(
  user: UserDocument,
  policy: Awaited<ReturnType<typeof getOrCreatePolicy>>
): Promise<Candidate[]> {
  const bucket = new Map<string, Candidate>();
  const max = Math.min(policy.maxPerRun, 500);

  await addCandidates(bucket, user, {
    q: `older_than:${policy.promotionsOlderThanDays}d`,
    labelIds: ["CATEGORY_PROMOTIONS"],
    max,
    reason: `Promotion older than ${policy.promotionsOlderThanDays} days`
  });

  await addCandidates(bucket, user, {
    q: `older_than:${policy.spamOlderThanDays}d`,
    labelIds: ["SPAM"],
    includeSpamTrash: true,
    max,
    reason: `Spam older than ${policy.spamOlderThanDays} days`
  });

  await addNewsletterCandidates(bucket, user, policy.newslettersOlderThanDays, max);

  for (const sender of policy.senderDenylist ?? []) {
    if (!sender.trim()) continue;
    await addCandidates(bucket, user, {
      q: `from:${safeQueryValue(sender)} older_than:1d`,
      max,
      reason: `Blocked sender: ${sender}`
    });
  }

  if (policy.action === "archive") {
    await addCandidates(bucket, user, {
      q: `older_than:${policy.archiveInboxOlderThanDays}d`,
      labelIds: ["INBOX"],
      max,
      reason: `Inbox message older than ${policy.archiveInboxOlderThanDays} days`
    });
  }

  return [...bucket.values()]
    .filter((candidate) => !(policy.excludeImportant && candidate.important))
    .filter((candidate) => !(policy.excludeStarred && candidate.starred));
}

async function addCandidates(
  bucket: Map<string, Candidate>,
  user: UserDocument,
  input: {
    q: string;
    labelIds?: string[];
    includeSpamTrash?: boolean;
    max: number;
    reason: string;
  }
) {
  const ids = await listAllMessageIds(user, input);
  const emails = await getEmailMetadataByIds(user, ids);

  for (const email of emails) {
    if (!bucket.has(email.id)) {
      bucket.set(email.id, {
        id: email.id,
        subject: email.subject,
        from: email.from,
        reason: input.reason,
        important: email.important,
        starred: email.starred
      });
    }
  }
}

async function addNewsletterCandidates(
  bucket: Map<string, Candidate>,
  user: UserDocument,
  days: number,
  max: number
) {
  const ids = await listAllMessageIds(user, { q: `older_than:${days}d`, max });
  const emails = await getEmailMetadataByIds(user, ids);

  for (const email of emails.filter((item) => item.listUnsubscribe)) {
    if (!bucket.has(email.id)) {
      bucket.set(email.id, {
        id: email.id,
        subject: email.subject,
        from: email.from,
        reason: `Newsletter older than ${days} days`,
        important: email.important,
        starred: email.starred
      });
    }
  }
}

function withPolicyDefaults<T extends {
  dailyDigestEnabled?: boolean;
  dailyCategorySweepEnabled?: boolean;
  dailyAutomationTime?: string;
  dailyAutomationLastError?: string;
}>(policy: T) {
  return {
    ...policy,
    dailyDigestEnabled: policy.dailyDigestEnabled ?? false,
    dailyCategorySweepEnabled: policy.dailyCategorySweepEnabled ?? false,
    dailyAutomationTime: policy.dailyAutomationTime ?? "08:00",
    dailyAutomationLastError: policy.dailyAutomationLastError ?? ""
  };
}
