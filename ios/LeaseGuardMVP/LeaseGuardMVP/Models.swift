import Foundation

enum ClauseType: String, Codable {
    case deposit
    case earlyTermination = "early_termination"
    case penalty
    case repairResponsibility = "repair_responsibility"
    case subleaseRestriction = "sublease_restriction"
    case unilateralTermination = "unilateral_termination"
    case additionalFees = "additional_fees"

    var displayName: String {
        switch self {
        case .deposit: return "押金"
        case .earlyTermination: return "提前解约"
        case .penalty: return "违约金"
        case .repairResponsibility: return "维修责任"
        case .subleaseRestriction: return "转租限制"
        case .unilateralTermination: return "单方解除权"
        case .additionalFees: return "附加费用"
        }
    }
}

enum RiskLevel: String, Codable {
    case green
    case yellow
    case red

    var emoji: String {
        switch self {
        case .green: return "🟢"
        case .yellow: return "🟡"
        case .red: return "🔴"
        }
    }
}

struct ClauseResult: Codable, Identifiable {
    let clauseType: ClauseType
    let excerpt: String
    let riskLevel: RiskLevel
    let explanation: String
    let triggerReason: String

    var id: String {
        "\(clauseType.rawValue)-\(excerpt.prefix(20))"
    }
}

struct AnalyzeLeaseResponse: Codable {
    let clauses: [ClauseResult]
    let summary: String
}

struct AnalyzeLeaseRequest: Codable {
    let text: String
    let locale: String
}

struct APIErrorResponse: Codable {
    let code: String
    let message: String
}
