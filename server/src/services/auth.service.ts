import { randomBytes } from "node:crypto";
import type { Session } from "express-session";
import { google } from "googleapis";
import { env } from "../config/env.js";
import { CleanPolicy } from "../models/CleanPolicy.js";
import { User } from "../models/User.js";
import { encryptSecret } from "../utils/crypto.js";
import { AppError } from "../utils/http.js";

const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send"
];

export function createOAuthClient() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError(500, "Google OAuth credentials are not configured");
  }

  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI
  );
}

export function getGoogleAuthUrl(session: Session & Partial<{ oauthState: string }>) {
  const oauth2Client = createOAuthClient();
  const state = randomBytes(24).toString("hex");
  session.oauthState = state;

  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    include_granted_scopes: true,
    prompt: "consent",
    scope: SCOPES,
    state
  });
}

export async function handleGoogleCallback(params: {
  code?: string;
  state?: string;
  expectedState?: string;
}) {
  if (!params.code) {
    throw new AppError(400, "Missing Google OAuth code");
  }

  if (!params.state || params.state !== params.expectedState) {
    throw new AppError(400, "Invalid OAuth state");
  }

  const oauth2Client = createOAuthClient();
  const { tokens } = await oauth2Client.getToken(params.code);
  oauth2Client.setCredentials(tokens);

  const oauth2 = google.oauth2({ auth: oauth2Client, version: "v2" });
  const { data: profile } = await oauth2.userinfo.get();

  if (!profile.id || !profile.email) {
    throw new AppError(400, "Google profile did not include an id and email");
  }

  const existingUser = await User.findOne({ googleId: profile.id });
  const refreshToken = tokens.refresh_token
    ? encryptSecret(tokens.refresh_token)
    : existingUser?.tokens.refreshToken;

  const user = await User.findOneAndUpdate(
    { googleId: profile.id },
    {
      googleId: profile.id,
      email: profile.email,
      name: profile.name ?? profile.email,
      avatarUrl: profile.picture ?? "",
      tokens: {
        accessToken: encryptSecret(tokens.access_token),
        refreshToken,
        expiryDate: tokens.expiry_date,
        scope: tokens.scope,
        tokenType: tokens.token_type
      },
      lastLoginAt: new Date()
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  await CleanPolicy.findOneAndUpdate(
    { userId: user._id },
    { $setOnInsert: { userId: user._id, maxPerRun: 500, dailyAutomationTime: "08:00" } },
    { upsert: true }
  );

  return user;
}
