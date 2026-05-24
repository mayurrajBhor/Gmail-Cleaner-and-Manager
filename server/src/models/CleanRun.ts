import { Schema, model, type InferSchemaType } from "mongoose";

const cleanRunSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    dryRun: { type: Boolean, required: true },
    action: { type: String, enum: ["trash", "archive"], required: true },
    candidateCount: { type: Number, default: 0 },
    affectedCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    candidates: [
      {
        id: { type: String, required: true },
        subject: { type: String, default: "" },
        from: { type: String, default: "" },
        reason: { type: String, default: "" }
      }
    ],
    errors: [{ type: String }]
  },
  { timestamps: true }
);

export type CleanRunDocument = InferSchemaType<typeof cleanRunSchema>;
export const CleanRun = model("CleanRun", cleanRunSchema);
