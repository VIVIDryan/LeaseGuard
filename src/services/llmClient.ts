import { env } from "../config/env";
import { buildUserPrompt, SYSTEM_PROMPT } from "../prompts/leasePrompt";
import { llmChunkOutputSchema } from "../schemas/analyze";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";

export async function extractClausesFromChunk(chunkText: string): Promise<{
  clauses: Array<{ clauseType: string; excerpt: string; explanation: string }>;
}> {
  if (!env.LLM_API_KEY) {
    throw new AppError(
      "LLM_KEY_MISSING",
      "缺少 LLM_API_KEY。可切换 ANALYZE_MODE=mock 或配置真实 Key。",
      500
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.LLM_TIMEOUT_MS);

  try {
    const response = await fetch(`${env.LLM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.LLM_API_KEY}`
      },
      body: JSON.stringify({
        model: env.LLM_MODEL,
        temperature: 0,
        max_tokens: env.LLM_MAX_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPrompt(chunkText) }
        ]
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const text = await response.text();
      logger.error("LLM HTTP error", { status: response.status, body: text.slice(0, 800) });
      throw new AppError("LLM_HTTP_ERROR", `LLM 请求失败: HTTP ${response.status}`, 502);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      throw new AppError("LLM_EMPTY_RESPONSE", "LLM 返回为空或格式异常", 502);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new AppError("LLM_JSON_PARSE_ERROR", "LLM 未返回有效 JSON", 502, { raw: content.slice(0, 500) });
    }

    const validated = llmChunkOutputSchema.safeParse(parsed);
    if (!validated.success) {
      throw new AppError("LLM_SCHEMA_INVALID", "LLM 返回 JSON 不符合预期 schema", 502, validated.error.flatten());
    }

    return validated.data;
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw new AppError("LLM_TIMEOUT", `LLM 请求超时（>${env.LLM_TIMEOUT_MS}ms）`, 504);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
