import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    code: "NOT_FOUND",
    message: `路由不存在: ${req.method} ${req.path}`
  });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "请求参数校验失败",
      details: err.flatten()
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {})
    });
    return;
  }

  logger.error("Unhandled error", { err: (err as Error)?.message ?? String(err) });
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "服务内部错误"
  });
}
