import { z } from "zod";

export const clauseTypeSchema = z.enum([
  "deposit",
  "early_termination",
  "penalty",
  "repair_responsibility",
  "sublease_restriction",
  "unilateral_termination",
  "additional_fees"
]);

export type ClauseType = z.infer<typeof clauseTypeSchema>;

export const riskLevelSchema = z.enum(["green", "yellow", "red"]);
export type RiskLevel = z.infer<typeof riskLevelSchema>;

export const analyzeLeaseRequestSchema = z.object({
  text: z.string().min(20, "text 太短，无法分析").max(120000, "text 过长，超过MVP限制"),
  locale: z.enum(["zh", "en"]).optional().default("zh")
});

export const llmClauseExtractionSchema = z.object({
  clauseType: clauseTypeSchema,
  excerpt: z.string().min(5),
  explanation: z.string().min(3)
});

export const llmChunkOutputSchema = z.object({
  clauses: z.array(llmClauseExtractionSchema)
});

export const clauseResultSchema = z.object({
  clauseType: clauseTypeSchema,
  excerpt: z.string(),
  riskLevel: riskLevelSchema,
  explanation: z.string(),
  triggerReason: z.string()
});

export const analyzeLeaseResponseSchema = z.object({
  clauses: z.array(clauseResultSchema),
  summary: z.string()
});

export type AnalyzeLeaseRequest = z.infer<typeof analyzeLeaseRequestSchema>;
export type ClauseResult = z.infer<typeof clauseResultSchema>;
export type AnalyzeLeaseResponse = z.infer<typeof analyzeLeaseResponseSchema>;
