import { NextFunction, Request, Response } from "express";
import { randomUUID } from "crypto";

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const requestIdHeader = req.header("x-request-id");
  const requestId = requestIdHeader && requestIdHeader.trim() ? requestIdHeader.trim() : randomUUID();
  res.locals.requestId = requestId;
  res.locals.requestStartAt = Date.now();
  res.setHeader("x-request-id", requestId);
  next();
}
