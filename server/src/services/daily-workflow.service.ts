import cron from "node-cron";
import { env } from "../config/env.js";
import { CleanPolicy } from "../models/CleanPolicy.js";
import { User, type UserDocument } from "../models/User.js";
import { cleanupCategoryMail } from "./category-cleanup.service.js";
import { sendDailyDigestEmail } from "./digest.service.js";

type DailyPolicy = {
  _id: unknown;
  userId: unknown;
  dailyDigestEnabled?: boolean;
  dailyCategorySweepEnabled?: boolean;
  dailyAutomationTime?: string;
  dailyAutomationLastRunAt?: Date;
};

const runningPolicies = new Set<string>();

export function startDailyWorkflowScheduler() {
  if (!env.ENABLE_SCHEDULER) {
    console.log("Daily workflow scheduler disabled");
    return;
  }

  cron.schedule(env.DAILY_WORKFLOW_POLL_CRON, () => {
    void runDueDailyWorkflows().catch((error) => {
      console.error("Daily workflow scheduler failed", error);
    });
  });

  console.log(`Daily workflow scheduler active: ${env.DAILY_WORKFLOW_POLL_CRON}`);
}

export async function runDueDailyWorkflows(now = new Date()) {
  const policies = (await CleanPolicy.find({
    $or: [{ dailyDigestEnabled: true }, { dailyCategorySweepEnabled: true }]
  }).lean()) as DailyPolicy[];

  for (const policy of policies) {
    const policyId = String(policy._id);
    if (!isPolicyDue(policy, now) || runningPolicies.has(policyId)) continue;

    runningPolicies.add(policyId);
    try {
      const user = await User.findById(policy.userId);
      if (!user) continue;
      await runDailyWorkflow(user as UserDocument, policy);
    } finally {
      runningPolicies.delete(policyId);
    }
  }
}

async function runDailyWorkflow(user: UserDocument, policy: DailyPolicy) {
  const updates: Record<string, unknown> = {
    dailyAutomationLastRunAt: new Date(),
    dailyAutomationLastError: ""
  };
  const errors: string[] = [];

  if (policy.dailyDigestEnabled) {
    try {
      await sendDailyDigestEmail(user);
      updates.dailyDigestLastSentAt = new Date();
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (policy.dailyCategorySweepEnabled) {
    try {
      await cleanupCategoryMail(user, { dryRun: false });
      updates.dailyCleanupLastRunAt = new Date();
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  if (errors.length > 0) {
    updates.dailyAutomationLastError = errors.join(" | ").slice(0, 1000);
  }

  await CleanPolicy.updateOne({ _id: policy._id }, { $set: updates });
}

function isPolicyDue(policy: DailyPolicy, now: Date) {
  const scheduledAt = scheduledDateFor(policy.dailyAutomationTime ?? "08:00", now);
  if (now.getTime() < scheduledAt.getTime()) return false;
  const lastRunAt = policy.dailyAutomationLastRunAt ? new Date(policy.dailyAutomationLastRunAt) : undefined;
  return !lastRunAt || lastRunAt.getTime() < scheduledAt.getTime();
}

function scheduledDateFor(time: string, now: Date) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  const hours = match ? Number(match[1]) : 8;
  const minutes = match ? Number(match[2]) : 0;
  const scheduledAt = new Date(now);
  scheduledAt.setHours(hours, minutes, 0, 0);
  return scheduledAt;
}
