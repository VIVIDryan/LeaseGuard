import { Router } from "express";
import { analyzeLeaseHandler, analyzeLeaseMockHandler } from "../controllers/analyzeLeaseController";

export const analyzeLeaseRouter = Router();

analyzeLeaseRouter.post("/api/analyze-lease", analyzeLeaseHandler);
analyzeLeaseRouter.get("/api/analyze-lease/mock", analyzeLeaseMockHandler);
