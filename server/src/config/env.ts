import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  CLIENT_URL: z.string().url().default("http://localhost:5173"),
  SERVER_URL: z.string().url().default("http://localhost:4000"),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/gmail-cleaner"),
  SESSION_SECRET: z.string().min(16).default("dev-session-secret-change-me"),
  TOKEN_ENCRYPTION_KEY: z.string().min(16).default("dev-token-key-change-me"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().url().default("http://localhost:4000/api/auth/google/callback"),
  AI_PROVIDER: z.enum(["openai", "gemini", "groq", "heuristic"]).default("openai"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-5.4-mini"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-1.5-flash"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  ENABLE_SCHEDULER: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  AUTO_CLEAN_CRON: z.string().default("0 8 * * *"),
  DAILY_WORKFLOW_POLL_CRON: z.string().default("*/5 * * * *"),
  SAFE_DELETE_MODE: z.enum(["trash", "archive"]).default("trash")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export const isProduction = env.NODE_ENV === "production";
