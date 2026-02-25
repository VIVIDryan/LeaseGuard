import { env } from "../config/env";
import {
  AnalyzeLeaseRequest,
  AnalyzeLeaseResponse,
  ClauseType,
  clauseTypeSchema,
  analyzeLeaseResponseSchema
} from "../schemas/analyze";
import { chunkLeaseText } from "./chunker";
import { extractClausesFromChunk } from "./llmClient";
import { applyRuleEngine, buildSummary, dedupeClauses } from "./ruleEngine";
import { getMockAnalyzeResult } from "./mockService";
import { logger } from "../utils/logger";
import { AppError } from "../utils/errors";

type ExtractedClause = {
  clauseType: ClauseType;
  excerpt: string;
  explanation: string;
};

type AnalyzeLeaseOptions = {
  requestId?: string;
};

export async function analyzeLease(input: AnalyzeLeaseRequest, options?: AnalyzeLeaseOptions): Promise<AnalyzeLeaseResponse> {
  const startedAt = Date.now();
  const requestId = options?.requestId;

  if (env.ANALYZE_MODE === "mock") {
    logger.info("Analyze lease in mock mode", { requestId });
    return getMockAnalyzeResult();
  }

  const chunks = chunkLeaseText(input.text);
  if (chunks.length > env.ANALYZE_MAX_CHUNKS) {
    throw new AppError(
      "CHUNK_LIMIT_EXCEEDED",
      `文本分块数量为 ${chunks.length}，超过上限 ${env.ANALYZE_MAX_CHUNKS}。请精简文本后重试。`,
      413,
      { chunkCount: chunks.length, maxAllowed: env.ANALYZE_MAX_CHUNKS }
    );
  }

  logger.info("Text chunked", { requestId, chunkCount: chunks.length });

  const allExtracted: ExtractedClause[] = [];

  for (const chunk of chunks) {
    const llm = await extractClausesFromChunk(chunk.text);
    for (const c of llm.clauses) {
      const typeCheck = clauseTypeSchema.safeParse(c.clauseType);
      if (!typeCheck.success) continue;
      allExtracted.push({
        clauseType: typeCheck.data,
        excerpt: c.excerpt,
        explanation: c.explanation
      });
    }
  }

  const deduped = dedupeClauses(allExtracted);
  const scored = applyRuleEngine(deduped);
  const response: AnalyzeLeaseResponse = {
    clauses: scored,
    summary: buildSummary(scored, chunks.length)
  };

  logger.info("Analyze lease completed", {
    requestId,
    durationMs: Date.now() - startedAt,
    chunkCount: chunks.length,
    extractedCount: allExtracted.length,
    dedupedCount: deduped.length,
    resultCount: scored.length
  });

  return analyzeLeaseResponseSchema.parse(response);
}
