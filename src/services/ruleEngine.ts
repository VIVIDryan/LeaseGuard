import { DEFAULT_RISK_BY_TYPE, RULE_CONFIG, RuleTrigger } from "../config/riskRules";
import { ClauseResult, ClauseType, RiskLevel } from "../schemas/analyze";

type RuleInput = {
  clauseType: ClauseType;
  excerpt: string;
  explanation: string;
};

function cnNumberToArabic(text: string): number | null {
  const map: Record<string, number> = {
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10
  };

  if (text === "十") return 10;
  if (text.startsWith("十")) return 10 + (map[text[1]] ?? 0);
  if (text.endsWith("十")) return (map[text[0]] ?? 0) * 10;
  if (text.length === 2 && text[1] === "十") return (map[text[0]] ?? 0) * 10;
  if (text.length === 3 && text[1] === "十") return (map[text[0]] ?? 0) * 10 + (map[text[2]] ?? 0);
  return map[text] ?? null;
}

function extractMonthsByKeyword(text: string, keyword: string): number | null {
  const regex = new RegExp(`${keyword}[^。；;\\n]{0,30}?(\\d+(?:\\.\\d+)?)\\s*个?月`, "i");
  const m = text.match(regex);
  if (m) return Number(m[1]);

  const cnRegex = new RegExp(`${keyword}[^。；;\\n]{0,30}?([一二两三四五六七八九十]{1,3})\\s*个?月`, "i");
  const cm = text.match(cnRegex);
  if (cm) return cnNumberToArabic(cm[1]);

  return null;
}

function containsAny(text: string, keywords: string[]): boolean {
  return keywords.some((kw) => text.includes(kw));
}

function evaluate(input: RuleInput): RuleTrigger {
  const text = `${input.excerpt}\n${input.explanation}`;
  const defaultRisk = DEFAULT_RISK_BY_TYPE[input.clauseType];

  if (input.clauseType === "deposit") {
    const months = extractMonthsByKeyword(text, "押金") ?? extractMonthsByKeyword(text, "保证金");
    if (months !== null && months > RULE_CONFIG.deposit.redMonthsStrictGt) {
      return { risk: "red", reason: `押金超过${RULE_CONFIG.deposit.redMonthsStrictGt}个月租金` };
    }
    if (months !== null && months > RULE_CONFIG.deposit.yellowMonthsStrictGt) {
      return { risk: "yellow", reason: `押金超过${RULE_CONFIG.deposit.yellowMonthsStrictGt}个月租金` };
    }
    if (containsAny(text, ["另行约定", "双方协商", "由甲方决定"])) {
      return { risk: RULE_CONFIG.deposit.unclearRisk, reason: "押金规则表述不清晰" };
    }
  }

  if (input.clauseType === "penalty") {
    const months = extractMonthsByKeyword(text, "违约金") ?? extractMonthsByKeyword(text, "赔偿");
    if (months !== null && months >= RULE_CONFIG.penalty.redMonthsGte) {
      return { risk: "red", reason: `违约金达到或超过${RULE_CONFIG.penalty.redMonthsGte}个月租金` };
    }
  }

  if (input.clauseType === "unilateral_termination") {
    if (containsAny(text, ["甲方有权单方", "房东有权单方", "无需乙方同意", "可随时解除"])) {
      return { risk: RULE_CONFIG.unilateralTermination.existsRisk, reason: "存在房东单方解除权" };
    }
  }

  if (input.clauseType === "repair_responsibility") {
    const fullTenant = containsAny(text, ["一切维修", "全部维修", "均由乙方承担", "均由租客承担"]);
    const exception = containsAny(text, ["自然损耗", "房屋主体", "结构性损坏", "房东负责"]);
    if (fullTenant && !exception) {
      return { risk: RULE_CONFIG.repair.fullTenantNoExceptionRisk, reason: "维修责任几乎完全由租客承担且无例外" };
    }
  }

  if (input.clauseType === "additional_fees") {
    if (containsAny(text, ["由甲方调整", "房东可调整", "甲方有权调整", "单方调整"])) {
      return { risk: RULE_CONFIG.additionalFees.unilateralAdjustRisk, reason: "附加费用允许房东单方调整" };
    }
    if (containsAny(text, ["其他费用", "未尽费用", "另行收取", "以实际发生为准"])) {
      return { risk: RULE_CONFIG.additionalFees.unclearRisk, reason: "附加费用条款不明确" };
    }
  }

  return { risk: defaultRisk, reason: "未触发高风险规则，按默认风险输出" };
}

export function applyRuleEngine(inputs: RuleInput[]): ClauseResult[] {
  return inputs.map((item) => {
    const trigger = evaluate(item);
    return {
      clauseType: item.clauseType,
      excerpt: item.excerpt,
      explanation: item.explanation,
      riskLevel: trigger.risk,
      triggerReason: trigger.reason
    };
  });
}

export function buildSummary(results: ClauseResult[], chunkCount: number): string {
  if (results.length === 0) {
    return `已完成 ${chunkCount} 个文本分块分析，但未识别到目标条款（押金/提前解约/违约金/维修责任/转租限制/单方解除权/附加费用）。`;
  }

  const red = results.filter((r) => r.riskLevel === "red").length;
  const yellow = results.filter((r) => r.riskLevel === "yellow").length;
  const green = results.filter((r) => r.riskLevel === "green").length;
  return `共识别 ${results.length} 条目标条款（🔴 ${red} / 🟡 ${yellow} / 🟢 ${green}），已按可解释规则完成风险判定。`;
}

export function dedupeClauses(items: RuleInput[]): RuleInput[] {
  const seen = new Set<string>();
  const normalized = items.map((item) => ({
    ...item,
    excerpt: item.excerpt.trim().replace(/\s+/g, " "),
    explanation: item.explanation.trim()
  }));

  const deduped: RuleInput[] = [];
  for (const item of normalized) {
    const key = `${item.clauseType}::${item.excerpt.slice(0, 120)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }
  return deduped;
}
