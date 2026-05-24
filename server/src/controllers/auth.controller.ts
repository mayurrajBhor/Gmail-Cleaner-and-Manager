import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { getGoogleAuthUrl, handleGoogleCallback } from "../services/auth.service.js";

export function startGoogleAuth(req: Request, res: Response) {
  const url = getGoogleAuthUrl(req.session);
  res.redirect(url);
}

export async function googleCallback(req: Request, res: Response) {
  const user = await handleGoogleCallback({
    code: req.query.code?.toString(),
    state: req.query.state?.toString(),
    expectedState: req.session.oauthState
  });

  req.session.userId = String(user._id);
  req.session.oauthState = undefined;
  res.redirect(`${env.CLIENT_URL}/?connected=true`);
}

export async function getSessionUser(req: Request, res: Response) {
  if (!req.session.userId) {
    res.json({ user: null });
    return;
  }

  const user = await User.findById(req.session.userId).lean();
  if (!user) {
    req.session.destroy(() => undefined);
    res.json({ user: null });
    return;
  }

  res.json({
    user: {
      id: user._id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl
    }
  });
}

export function logout(req: Request, res: Response) {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ ok: true });
  });
}
