import { Router } from "express";
import {
  dailyDigest,
  dashboardAnalytics,
  priorityInbox,
  sendDigest
} from "../controllers/analytics.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/http.js";

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);
analyticsRouter.get("/", asyncHandler(dashboardAnalytics));
analyticsRouter.get("/priority", asyncHandler(priorityInbox));
analyticsRouter.get("/digest", asyncHandler(dailyDigest));
analyticsRouter.post("/digest/send", asyncHandler(sendDigest));
