import SwiftUI

struct ContentView: View {
    @State private var inputText: String = "请粘贴租房合同文本（MVP阶段可先手动粘贴）"
    @State private var result: AnalyzeLeaseResponse?
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var useMock = true

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 12) {
                Toggle("使用 Mock 模式（无需 LLM Key）", isOn: $useMock)

                TextEditor(text: $inputText)
                    .frame(minHeight: 180)
                    .padding(8)
                    .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.gray.opacity(0.4)))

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

                if let errorMessage {
                    Text(errorMessage)
                        .foregroundColor(.red)
                        .font(.footnote)
                }

                if let result {
                    Text("摘要：\(result.summary)")
                        .font(.callout)
                        .padding(.top, 4)

                    List(result.clauses) { clause in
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
    }

    private func analyze() {
        errorMessage = nil
        result = nil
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
                    self.isLoading = false
                }
            } catch {
                await MainActor.run {
                    self.errorMessage = error.localizedDescription
                    self.isLoading = false
                }
            }
        }
    }
}

#Preview {
    ContentView()
}
