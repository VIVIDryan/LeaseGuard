import { Request, Response, NextFunction } from "express";
import { analyzeLeaseRequestSchema } from "../schemas/analyze";
import { analyzeLease } from "../services/analyzeLeaseService";
import { getMockAnalyzeResult } from "../services/mockService";

export async function analyzeLeaseHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payload = analyzeLeaseRequestSchema.parse(req.body);
    const result = await analyzeLease(payload);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export function analyzeLeaseMockHandler(_req: Request, res: Response): void {
  res.json(getMockAnalyzeResult());
}
