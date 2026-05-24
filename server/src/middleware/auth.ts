import type { NextFunction, Request, Response } from "express";
import { User } from "../models/User.js";
import { AppError } from "../utils/http.js";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.session.userId) {
      throw new AppError(401, "Authentication required");
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      req.session.destroy(() => undefined);
      throw new AppError(401, "Session user no longer exists");
    }

    res.locals.user = user;
    next();
  } catch (error) {
    next(error);
  }
}
