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

type ExtractedClause = {
  clauseType: ClauseType;
  excerpt: string;
  explanation: string;
};

export async function analyzeLease(input: AnalyzeLeaseRequest): Promise<AnalyzeLeaseResponse> {
  if (env.ANALYZE_MODE === "mock") {
    return getMockAnalyzeResult();
  }

  const chunks = chunkLeaseText(input.text);
  logger.info("Text chunked", { chunkCount: chunks.length });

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

  return analyzeLeaseResponseSchema.parse(response);
}
