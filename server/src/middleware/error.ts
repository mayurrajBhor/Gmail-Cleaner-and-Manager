import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/http.js";
import { isProduction } from "../config/env.js";

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  const statusCode = error instanceof AppError ? error.statusCode : 500;
  const message = error instanceof Error ? error.message : "Unknown server error";

  if (!isProduction) {
    console.error(error);
  }

  res.status(statusCode).json({
    error: message,
    details: error instanceof AppError ? error.details : undefined
  });
}
