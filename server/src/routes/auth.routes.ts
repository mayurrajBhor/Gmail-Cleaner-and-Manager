import { Router } from "express";
import {
  getSessionUser,
  googleCallback,
  logout,
  startGoogleAuth
} from "../controllers/auth.controller.js";
import { asyncHandler } from "../utils/http.js";

export const authRouter = Router();

authRouter.get("/google", startGoogleAuth);
authRouter.get("/google/callback", asyncHandler(googleCallback));
authRouter.get("/me", asyncHandler(getSessionUser));
authRouter.post("/logout", logout);
