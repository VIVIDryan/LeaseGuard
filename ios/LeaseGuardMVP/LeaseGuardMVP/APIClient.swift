import Foundation

enum APIClientError: Error, LocalizedError {
    case invalidURL
    case server(String)
    case decoding

    var errorDescription: String? {
        switch self {
        case .invalidURL:
            return "后端地址无效"
        case .server(let msg):
            return msg
        case .decoding:
            return "解析服务端返回失败"
        }
    }
}

final class APIClient {
    static let shared = APIClient()

    private init() {}

    func analyzeLease(text: String) async throws -> AnalyzeLeaseResponse {
        guard let url = URL(string: "\(AppConfig.baseURL)/api/analyze-lease") else {
            throw APIClientError.invalidURL
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 45
        request.httpBody = try JSONEncoder().encode(AnalyzeLeaseRequest(text: text, locale: "zh"))

        let (data, response) = try await URLSession.shared.data(for: request)

        guard let httpResponse = response as? HTTPURLResponse else {
            throw APIClientError.server("无效响应")
        }

        if !(200...299).contains(httpResponse.statusCode) {
            if let apiError = try? JSONDecoder().decode(APIErrorResponse.self, from: data) {
                throw APIClientError.server("\(apiError.code): \(apiError.message)")
            }
            throw APIClientError.server("请求失败，HTTP \(httpResponse.statusCode)")
        }

        guard let decoded = try? JSONDecoder().decode(AnalyzeLeaseResponse.self, from: data) else {
            throw APIClientError.decoding
        }

        return decoded
    }

    func fetchMock() async throws -> AnalyzeLeaseResponse {
        guard let url = URL(string: "\(AppConfig.baseURL)/api/analyze-lease/mock") else {
            throw APIClientError.invalidURL
        }

        let (data, response) = try await URLSession.shared.data(from: url)
        guard let httpResponse = response as? HTTPURLResponse, (200...299).contains(httpResponse.statusCode) else {
            throw APIClientError.server("Mock 接口请求失败")
        }

        guard let decoded = try? JSONDecoder().decode(AnalyzeLeaseResponse.self, from: data) else {
            throw APIClientError.decoding
        }

        return decoded
    }
}
