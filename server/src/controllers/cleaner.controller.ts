import type { Request, Response } from "express";
import { z } from "zod";
import type { UserDocument } from "../models/User.js";
import {
  getCleanHistory,
  getOrCreatePolicy,
  runCleanPolicy,
  updatePolicy
} from "../services/cleaner.service.js";

function userFrom(res: Response) {
  return res.locals.user as UserDocument;
}

export async function getPolicy(_req: Request, res: Response) {
  res.json({ policy: await getOrCreatePolicy(userFrom(res)) });
}

export async function savePolicy(req: Request, res: Response) {
  res.json({ policy: await updatePolicy(userFrom(res), req.body) });
}

export async function runPolicy(req: Request, res: Response) {
  const input = z.object({ dryRun: z.boolean().default(true) }).parse(req.body ?? {});
  res.json({ run: await runCleanPolicy(userFrom(res), input.dryRun) });
}

export async function history(_req: Request, res: Response) {
  res.json({ runs: await getCleanHistory(userFrom(res)) });
}
