import { ClauseType, RiskLevel } from "../schemas/analyze";

export type RuleTrigger = {
  risk: RiskLevel;
  reason: string;
};

export const RULE_CONFIG = {
  deposit: {
    redMonthsStrictGt: 3,
    yellowMonthsStrictGt: 2,
    unclearRisk: "yellow" as RiskLevel
  },
  penalty: {
    redMonthsGte: 2
  },
  unilateralTermination: {
    existsRisk: "red" as RiskLevel
  },
  repair: {
    fullTenantNoExceptionRisk: "red" as RiskLevel
  },
  additionalFees: {
    unclearRisk: "yellow" as RiskLevel,
    unilateralAdjustRisk: "red" as RiskLevel
  }
};

export const DEFAULT_RISK_BY_TYPE: Record<ClauseType, RiskLevel> = {
  deposit: "green",
  early_termination: "yellow",
  penalty: "yellow",
  repair_responsibility: "yellow",
  sublease_restriction: "yellow",
  unilateral_termination: "yellow",
  additional_fees: "yellow"
};
