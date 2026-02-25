import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional().default("development"),
  PORT: z.coerce.number().default(3000),
  ANALYZE_MODE: z.enum(["mock", "live"]).default("mock"),
  LLM_PROVIDER: z.enum(["openai", "openai_compatible", "vapi"]).default("openai"),
  LLM_API_KEY: z.string().optional().default(""),
  LLM_BASE_URL: z.string().url().default("https://api.openai.com"),
  LLM_CHAT_COMPLETIONS_PATH: z.string().default("/v1/chat/completions"),
  LLM_MODEL: z.string().default("gpt-4o-mini"),
  LLM_MAX_TOKENS: z.coerce.number().default(1200),
  LLM_TIMEOUT_MS: z.coerce.number().default(30000),
  LLM_RETRY_MAX: z.coerce.number().int().min(0).max(5).default(2),
  LLM_RETRY_BASE_MS: z.coerce.number().int().min(100).max(10000).default(1200),
  ANALYZE_MAX_CHUNKS: z.coerce.number().int().min(1).max(500).default(80),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX: z.coerce.number().default(30),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info")
});

export const env = envSchema.parse(process.env);
