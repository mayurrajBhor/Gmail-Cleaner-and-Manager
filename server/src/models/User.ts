import { Schema, model, type InferSchemaType } from "mongoose";

const tokenSchema = new Schema(
  {
    accessToken: { type: String },
    refreshToken: { type: String },
    expiryDate: { type: Number },
    scope: { type: String },
    tokenType: { type: String }
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    googleId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, index: true },
    name: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    tokens: { type: tokenSchema, required: true },
    lastLoginAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: unknown;
};

export const User = model("User", userSchema);
