import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";

export function notFoundHandler(req: Request, res: Response): void {
  const requestId = (res.locals.requestId as string | undefined) ?? "";
  res.status(404).json({
    code: "NOT_FOUND",
    message: `路由不存在: ${req.method} ${req.path}`,
    ...(requestId ? { requestId } : {})
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = (res.locals.requestId as string | undefined) ?? "";

  if (err instanceof ZodError) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "请求参数校验失败",
      details: err.flatten(),
      ...(requestId ? { requestId } : {})
    });
    return;
  }

  if (err instanceof AppError) {
    logger.warn("App error", {
      requestId,
      path: req.path,
      code: err.code,
      message: err.message,
      statusCode: err.statusCode
    });
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
      ...(requestId ? { requestId } : {})
    });
    return;
  }

  logger.error("Unhandled error", {
    requestId,
    path: req.path,
    err: (err as Error)?.message ?? String(err)
  });
  res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "服务内部错误",
    ...(requestId ? { requestId } : {})
  });
}
