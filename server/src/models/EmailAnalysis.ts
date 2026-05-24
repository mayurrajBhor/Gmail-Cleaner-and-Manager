import { Schema, model, type InferSchemaType } from "mongoose";

const analysisSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    messageId: { type: String, required: true, index: true },
    summary: { type: String, required: true },
    bullets: [{ type: String }],
    actionItems: [
      {
        title: { type: String, required: true },
        deadline: { type: String },
        confidence: { type: Number, min: 0, max: 1, default: 0.5 }
      }
    ],
    meetings: [{ type: String }],
    deadlines: [{ type: String }],
    category: {
      type: String,
      enum: ["important", "promotions", "newsletters", "spam-like", "finance", "work", "personal"],
      required: true
    },
    priority: { type: Number, min: 0, max: 100, default: 40 },
    urgent: { type: Boolean, default: false },
    safeToDelete: { type: Boolean, default: false },
    deletionReason: { type: String, default: "" },
    provider: { type: String, default: "heuristic" }
  },
  { timestamps: true }
);

analysisSchema.index({ userId: 1, messageId: 1 }, { unique: true });

export type EmailAnalysisDocument = InferSchemaType<typeof analysisSchema>;
export const EmailAnalysis = model("EmailAnalysis", analysisSchema);
