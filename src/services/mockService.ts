import { AnalyzeLeaseResponse } from "../schemas/analyze";

export function getMockAnalyzeResult(): AnalyzeLeaseResponse {
  return {
    clauses: [
      {
        clauseType: "deposit",
        excerpt: "乙方应支付押金为三个月租金，退租时根据甲方验房结果决定是否退还。",
        riskLevel: "yellow",
        explanation: "押金偏高且退还条件偏向房东，需关注扣款标准。",
        triggerReason: "押金超过2个月租金"
      },
      {
        clauseType: "unilateral_termination",
        excerpt: "甲方有权在提前3日通知后单方解除合同，乙方不得异议。",
        riskLevel: "red",
        explanation: "房东可单方面解约，租客稳定性风险很高。",
        triggerReason: "存在房东单方解除权"
      },
      {
        clauseType: "additional_fees",
        excerpt: "物业费标准由甲方根据市场情况调整，乙方应按通知缴纳。",
        riskLevel: "red",
        explanation: "附加费用允许房东单方调整，未来成本不确定。",
        triggerReason: "附加费用允许房东单方调整"
      }
    ],
    summary: "Mock模式：返回固定3条结果，供 iOS 联调使用。"
  };
}
