import { Request, Response, NextFunction } from "express";
import { analyzeLeaseRequestSchema } from "../schemas/analyze";
import { analyzeLease } from "../services/analyzeLeaseService";
import { getMockAnalyzeResult } from "../services/mockService";
import { logger } from "../utils/logger";

export async function analyzeLeaseHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  const requestId = (res.locals.requestId as string | undefined) ?? "";
  try {
    const payload = analyzeLeaseRequestSchema.parse(req.body);
    logger.info("Analyze lease request received", {
      requestId,
      locale: payload.locale,
      textLength: payload.text.length
    });
    const result = await analyzeLease(payload, { requestId });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export function analyzeLeaseMockHandler(_req: Request, res: Response): void {
  const requestId = (res.locals.requestId as string | undefined) ?? "";
  logger.info("Analyze lease mock request", { requestId });
  res.json(getMockAnalyzeResult());
}
