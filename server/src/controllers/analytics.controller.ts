import type { Request, Response } from "express";
import type { UserDocument } from "../models/User.js";
import { getDashboardAnalytics } from "../services/analytics.service.js";
import { buildDailyDigest, sendDailyDigestEmail } from "../services/digest.service.js";
import { getPriorityInbox } from "../services/priority.service.js";

function userFrom(res: Response) {
  return res.locals.user as UserDocument;
}

export async function dashboardAnalytics(_req: Request, res: Response) {
  res.json(await getDashboardAnalytics(userFrom(res)));
}

export async function priorityInbox(_req: Request, res: Response) {
  res.json({ emails: await getPriorityInbox(userFrom(res)) });
}

export async function dailyDigest(_req: Request, res: Response) {
  const digest = await buildDailyDigest(userFrom(res));
  res.json({
    digest: digest.digest,
    scanned: digest.scanned,
    resultSizeEstimate: digest.resultSizeEstimate
  });
}

export async function sendDigest(_req: Request, res: Response) {
  res.json(await sendDailyDigestEmail(userFrom(res)));
}
