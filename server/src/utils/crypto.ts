import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../config/env.js";

function encryptionKey() {
  const raw = env.TOKEN_ENCRYPTION_KEY;
  const base64 = Buffer.from(raw, "base64");
  if (base64.length === 32) return base64;

  const hex = Buffer.from(raw, "hex");
  if (hex.length === 32) return hex;

  return createHash("sha256").update(raw).digest();
}

export function encryptSecret(value?: string | null) {
  if (!value) return undefined;

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [iv, tag, encrypted].map((part) => part.toString("base64url")).join(".");
}

export function decryptSecret(value?: string | null) {
  if (!value) return undefined;

  const [ivRaw, tagRaw, encryptedRaw] = value.split(".");
  if (!ivRaw || !tagRaw || !encryptedRaw) return undefined;

  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivRaw, "base64url"));
  decipher.setAuthTag(Buffer.from(tagRaw, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedRaw, "base64url")),
    decipher.final()
  ]);

  return decrypted.toString("utf8");
}
