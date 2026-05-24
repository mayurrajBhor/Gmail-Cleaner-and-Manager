import { Schema, model, type InferSchemaType } from "mongoose";

const cleanPolicySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    enabled: { type: Boolean, default: false },
    action: { type: String, enum: ["trash", "archive"], default: "trash" },
    promotionsOlderThanDays: { type: Number, min: 1, default: 30 },
    spamOlderThanDays: { type: Number, min: 1, default: 7 },
    newslettersOlderThanDays: { type: Number, min: 1, default: 45 },
    archiveInboxOlderThanDays: { type: Number, min: 1, default: 120 },
    senderDenylist: [{ type: String }],
    excludeImportant: { type: Boolean, default: true },
    excludeStarred: { type: Boolean, default: true },
    maxPerRun: { type: Number, min: 1, max: 500, default: 500 },
    lastRunAt: { type: Date },
    dailyDigestEnabled: { type: Boolean, default: false },
    dailyCategorySweepEnabled: { type: Boolean, default: false },
    dailyAutomationTime: {
      type: String,
      default: "08:00",
      match: /^([01]\d|2[0-3]):([0-5]\d)$/
    },
    dailyAutomationLastRunAt: { type: Date },
    dailyDigestLastSentAt: { type: Date },
    dailyCleanupLastRunAt: { type: Date },
    dailyAutomationLastError: { type: String, default: "" }
  },
  { timestamps: true }
);

export type CleanPolicyDocument = InferSchemaType<typeof cleanPolicySchema>;
export const CleanPolicy = model("CleanPolicy", cleanPolicySchema);
