import SwiftUI
import UIKit

private enum RiskFilter: String, CaseIterable, Identifiable {
    case all
    case red
    case yellow
    case green

    var id: String { rawValue }

    var title: String {
        switch self {
        case .all: return "全部"
        case .red: return "🔴 高风险"
        case .yellow: return "🟡 中风险"
        case .green: return "🟢 低风险"
        }
    }
}

private enum CacheKeys {
    static let latestAnalyzeResponse = "latest_analyze_response"
}

struct ContentView: View {
    @State private var inputText: String = "请粘贴租房合同文本（MVP阶段可先手动粘贴）"
    @State private var result: AnalyzeLeaseResponse?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var useMock = true
    @State private var selectedFilter: RiskFilter = .all
    @State private var shareText: String = ""
    @State private var isShareSheetPresented = false

    private var filteredClauses: [ClauseResult] {
        guard let clauses = result?.clauses else { return [] }
        switch selectedFilter {
        case .all: return clauses
        case .red: return clauses.filter { $0.riskLevel == .red }
        case .yellow: return clauses.filter { $0.riskLevel == .yellow }
        case .green: return clauses.filter { $0.riskLevel == .green }
        }
    }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 12) {
                Toggle("使用 Mock 模式（无需 LLM Key）", isOn: $useMock)

                TextEditor(text: $inputText)
                    .frame(minHeight: 170)
                    .padding(8)
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.gray.opacity(0.4)))

                HStack(spacing: 8) {
                    Button(action: analyze) {
                        HStack {
                            if isLoading {
                                ProgressView().progressViewStyle(.circular)
                            }
                            Text(isLoading ? "分析中..." : "分析")
                                .fontWeight(.semibold)
                        }
                        .frame(maxWidth: .infinity)
                    }
                    .disabled(isLoading || inputText.trimmingCharacters(in: .whitespacesAndNewlines).count < 20)
                    .buttonStyle(.borderedProminent)

                    Button("重新分析") {
                        analyze()
                    }
                    .disabled(isLoading || result == nil)
                    .buttonStyle(.bordered)
                }

                if let errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                        .font(.footnote)
                }

                if let result {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("摘要：\(result.summary)")
                            .font(.callout)

                        Picker("风险筛选", selection: $selectedFilter) {
                            ForEach(RiskFilter.allCases) { filter in
                                Text(filter.title).tag(filter)
                            }
                        }
                        .pickerStyle(.segmented)

                        HStack(spacing: 10) {
                            Button("复制结果") {
                                UIPasteboard.general.string = makeExportText(from: result)
                            }
                            .buttonStyle(.bordered)

                            Button("导出文本") {
                                shareText = makeExportText(from: result)
                                isShareSheetPresented = true
                            }
                            .buttonStyle(.bordered)
                        }
                    }
                    .padding(.top, 2)

                    List(filteredClauses) { clause in
                        DisclosureGroup {
                            Text(clause.excerpt)
                                .font(.footnote)
                                .foregroundColor(.secondary)
                                .padding(.top, 4)
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text("\(clause.riskLevel.emoji) \(clause.clauseType.displayName)")
                                    .font(.headline)
                                Text(clause.explanation)
                                    .font(.subheadline)
                                Text("触发原因：\(clause.triggerReason)")
                                    .font(.caption)
                                    .foregroundColor(.secondary)
                            }
                            .padding(.vertical, 4)
                        }
                    }
                    .listStyle(.plain)
                } else {
                    Spacer()
                }
            }
            .padding()
            .navigationTitle("租房合同 AI 扫描")
        }
        .onAppear {
            loadCachedResult()
        }
        .sheet(isPresented: $isShareSheetPresented) {
            ActivityView(activityItems: [shareText])
        }
    }

    private func analyze() {
        errorMessage = nil
        isLoading = true

        Task {
            do {
                let response: AnalyzeLeaseResponse
                if useMock {
                    response = try await APIClient.shared.fetchMock()
                } else {
                    response = try await APIClient.shared.analyzeLease(text: inputText)
                }

                await MainActor.run {
                    self.result = response
                    self.selectedFilter = .all
                    self.isLoading = false
                    cacheResult(response)
                }
            } catch {
                await MainActor.run {
                    self.errorMessage = error.localizedDescription
                    self.isLoading = false
                }
            }
        }
    }

    private func cacheResult(_ response: AnalyzeLeaseResponse) {
        guard let data = try? JSONEncoder().encode(response) else { return }
        UserDefaults.standard.set(data, forKey: CacheKeys.latestAnalyzeResponse)
    }

    private func loadCachedResult() {
        guard let data = UserDefaults.standard.data(forKey: CacheKeys.latestAnalyzeResponse),
              let cached = try? JSONDecoder().decode(AnalyzeLeaseResponse.self, from: data) else { return }
        result = cached
    }

    private func makeExportText(from response: AnalyzeLeaseResponse) -> String {
        var lines: [String] = []
        lines.append("租房合同 AI 扫描结果")
        lines.append("摘要：\(response.summary)")
        lines.append("")

        for (idx, clause) in response.clauses.enumerated() {
            lines.append("\(idx + 1). \(clause.riskLevel.emoji) \(clause.clauseType.displayName)")
            lines.append("解释：\(clause.explanation)")
            lines.append("触发原因：\(clause.triggerReason)")
            lines.append("原文：\(clause.excerpt)")
            lines.append("")
        }

        return lines.joined(separator: "\n")
    }
}

private struct ActivityView: UIViewControllerRepresentable {
    let activityItems: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: activityItems, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}

#Preview {
    ContentView()
}
