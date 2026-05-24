import { Router } from "express";
import { getPolicy, history, runPolicy, savePolicy } from "../controllers/cleaner.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/http.js";

export const cleanerRouter = Router();

cleanerRouter.use(requireAuth);
cleanerRouter.get("/policy", asyncHandler(getPolicy));
cleanerRouter.put("/policy", asyncHandler(savePolicy));
cleanerRouter.post("/run", asyncHandler(runPolicy));
cleanerRouter.get("/history", asyncHandler(history));
