import { Router } from "express";
import {
  analyzeMessage,
  bulkArchive,
  bulkMarkRead,
  bulkMarkUnread,
  bulkTrash,
  cleanupBySender,
  cleanupCategories,
  cleanupOlderThan,
  getEmailDetails,
  getEmails,
  listSenders,
  replyDraft,
  smartCleanup,
  unsubscribeAssistant
} from "../controllers/email.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/http.js";

export const emailRouter = Router();

emailRouter.use(requireAuth);
emailRouter.get("/", asyncHandler(getEmails));
emailRouter.post("/bulk/trash", asyncHandler(bulkTrash));
emailRouter.post("/bulk/archive", asyncHandler(bulkArchive));
emailRouter.post("/bulk/read", asyncHandler(bulkMarkRead));
emailRouter.post("/bulk/unread", asyncHandler(bulkMarkUnread));
emailRouter.post("/cleanup/older-than", asyncHandler(cleanupOlderThan));
emailRouter.post("/cleanup/by-sender", asyncHandler(cleanupBySender));
emailRouter.post("/cleanup/categories", asyncHandler(cleanupCategories));
emailRouter.post("/cleanup/smart", asyncHandler(smartCleanup));
emailRouter.get("/senders", asyncHandler(listSenders));
emailRouter.get("/:id", asyncHandler(getEmailDetails));
emailRouter.post("/:id/analyze", asyncHandler(analyzeMessage));
emailRouter.post("/:id/reply", asyncHandler(replyDraft));
emailRouter.get("/:id/unsubscribe", asyncHandler(unsubscribeAssistant));
