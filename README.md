# LeaseGuard MVP - 租房合同 AI 风险扫描

MVP 目标：仅覆盖“租房合同”场景，支持输入文本，抽取 7 类条款，使用规则引擎输出风险灯。

## 1. 项目目录结构

```text
LeaseGuard/
├── .env.example
├── package.json
├── tsconfig.json
├── README.md
├── src
│   ├── server.ts
│   ├── config
│   │   ├── env.ts
│   │   └── riskRules.ts
│   ├── controllers
│   │   └── analyzeLeaseController.ts
│   ├── middleware
│   │   ├── errorHandler.ts
│   │   ├── rateLimiter.ts
│   │   └── requestLogger.ts
│   ├── prompts
│   │   └── leasePrompt.ts
│   ├── routes
│   │   ├── analyzeLease.ts
│   │   └── health.ts
│   ├── schemas
│   │   └── analyze.ts
│   ├── services
│   │   ├── analyzeLeaseService.ts
│   │   ├── chunker.ts
│   │   ├── llmClient.ts
│   │   ├── mockService.ts
│   │   └── ruleEngine.ts
│   └── utils
│       ├── errors.ts
│       └── logger.ts
└── ios
    └── LeaseGuardMVP
        └── LeaseGuardMVP
            ├── LeaseGuardMVPApp.swift
            ├── ContentView.swift
            ├── APIClient.swift
            ├── Models.swift
            └── Config.swift
```

## 2. 后端能力

- `POST /api/analyze-lease`
  - 输入：`{ "text": string, "locale"?: "zh" | "en" }`
  - 输出：`{ "clauses": ClauseResult[], "summary": string }`
- `GET /api/analyze-lease/mock`
  - 固定 mock 结果（无 Key 也能联调 iOS）
- `GET /health`

说明：
- 所有响应都会带 `x-request-id` 响应头
- 错误响应体也会包含 `requestId` 字段，便于日志排查

### ClauseResult 字段

```json
{
  "clauseType": "deposit",
  "excerpt": "原文片段",
  "riskLevel": "green|yellow|red",
  "explanation": "普通人解释",
  "triggerReason": "规则触发原因"
}
```

## 3. 模式切换（Mock / 真实 LLM）

- `ANALYZE_MODE=mock`：`POST /api/analyze-lease` 直接返回固定 mock（便于前端先跑通）
- `ANALYZE_MODE=live`：走分段切块 + LLM 抽取 + 规则引擎评级
- 无论何种模式，`GET /api/analyze-lease/mock` 都可用

### LLM 供应商切换（OpenAI / 兼容供应商）

- 后端使用 OpenAI 兼容协议（`Bearer` + `POST /v1/chat/completions`）
- 通过环境变量切换：
  - `LLM_PROVIDER=openai` 或 `openai_compatible` 或 `vapi`
  - `LLM_BASE_URL`：供应商网关域名（不带尾部斜杠）
  - `LLM_CHAT_COMPLETIONS_PATH`：默认 `/v1/chat/completions`

## 4. 分段切块策略

`src/services/chunker.ts` 实现：
- 优先按标题/条款分段（如“第X条”“1.”等）
- 合并为约 `1800` 字符级块
- 跨块加入 `120` 字符 overlap，减少边界信息丢失
- 后续抽取结果做去重合并（同类条款 + excerpt 前缀）

## 5. LLM Prompt 设计

文件：`src/prompts/leasePrompt.ts`

- System Prompt（核心要求）
  - 只抽取 7 类条款
  - 先抽取后解释
  - `excerpt` 必须来自原文，禁止编造
  - 未识别不输出
  - 输出必须是严格 JSON
- User Prompt
  - 仅传入当前 chunk 文本并要求按 schema 返回

## 6. 规则引擎（可配置）

文件：`src/config/riskRules.ts` + `src/services/ruleEngine.ts`

当前 MVP 规则：
- 押金 `> 2` 个月租金 => `🟡`
- 押金 `> 3` 个月租金 => `🔴`
- 违约金 `>= 2` 个月租金 => `🔴`
- 存在房东单方解除权 => `🔴`
- 维修责任几乎全由租客承担且无例外 => `🔴`
- 附加费用不明确 => `🟡`
- 附加费用允许房东单方调整 => `🔴`

每条都会返回 `triggerReason`，用于解释命中原因。

## 7. 幻觉防护

- LLM 只负责“分类与抽取 + 解释补充”，风险等级由规则引擎决定
- LLM 响应必须通过 Zod 校验，不合法直接报错
- 若未识别到任何目标条款：
  - 返回 `clauses: []`
  - `summary` 明确说明“未识别到”

## 8. 错误码（示例）

- `VALIDATION_ERROR` 请求参数校验失败
- `LLM_KEY_MISSING` 未配置 Key
- `LLM_TIMEOUT` LLM 超时
- `LLM_RATE_LIMITED` LLM 限流（HTTP 429）
- `LLM_HTTP_ERROR` LLM HTTP 错误
- `LLM_JSON_PARSE_ERROR` LLM 非 JSON
- `LLM_SCHEMA_INVALID` LLM JSON 不符合 schema
- `CHUNK_LIMIT_EXCEEDED` 文本分块数超过上限（建议精简文本）
- `RATE_LIMITED` 触发限流
- `NOT_FOUND` 路由不存在
- `INTERNAL_ERROR` 服务内部错误

## 9. 本地运行步骤（macOS）

### 后端

1. 安装依赖

```bash
npm install
```

2. 配置环境变量

```bash
cp .env.example .env
```

3. 启动（Mock 模式，推荐先联调）

```bash
npm run dev
```

4. 切换真实 LLM 模式

编辑 `.env`：

```env
ANALYZE_MODE=live
LLM_PROVIDER=vapi
LLM_API_KEY=你的供应商Key
LLM_BASE_URL=https://api.gpt.ge
LLM_CHAT_COMPLETIONS_PATH=/v1/chat/completions
LLM_MODEL=gpt-4o-mini
LLM_RETRY_MAX=2
LLM_RETRY_BASE_MS=1200
ANALYZE_MAX_CHUNKS=80
```

5. 健康检查

```bash
curl http://127.0.0.1:3000/health
```

6. 调用 API

```bash
curl -X POST http://127.0.0.1:3000/api/analyze-lease \
  -H 'Content-Type: application/json' \
  -d '{"text":"乙方需支付押金三个月租金。甲方有权单方解除合同。","locale":"zh"}'
```

### iOS（SwiftUI）

1. 在 Xcode 新建 iOS App（SwiftUI, Swift）项目，命名 `LeaseGuardMVP`
2. 用 `ios/LeaseGuardMVP/LeaseGuardMVP/` 下 5 个文件替换同名文件
3. 在 `Config.swift` 设置后端地址：
   - 模拟器：`http://127.0.0.1:3000`
   - 真机：改为电脑局域网 IP，如 `http://192.168.1.10:3000`
4. 运行 App，粘贴合同文本后点“分析”
   - 开启“使用 Mock 模式”可直接打 `/api/analyze-lease/mock`
   - 关闭后调用真实 `/api/analyze-lease`

## 10. 一键命令

- 开发启动：`npm run dev`
- 强制 mock 启动：`npm run run:mock`
- 类型检查：`npm run typecheck`
- 构建：`npm run build`
- 生产运行：`npm start`
