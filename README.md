# Workflow Action Runner

一個可以讀取 JSON workflow、依照步驟依賴執行 actions，並支援 retry、human approval gate、失敗跳過與 run report 的小型 workflow runner。

你可以把它想成「agentic workflow 的骨架」：不是讓 AI 自己亂跑，而是把每一步明確排好，讓系統知道什麼時候能做、什麼時候要等、什麼時候該停。

## 它能做什麼

- 讀取 workflow JSON
- 驗證 step id、action、dependsOn
- 按依賴順序執行 steps
- 支援 retry
- 支援 human approval gate
- 失敗時跳過依賴該 step 的後續步驟
- 記錄每一步 attempts、status、output、error、logs
- 輸出 Markdown / JSON report

## 這個作品完成的學習拼圖

- **Workflow orchestration**：把多步驟任務串成可執行流程。
- **Dependency management**：確保依賴成功後才執行下一步。
- **Retry handling**：讓暫時性失敗有機會恢復。
- **Human approval gate**：高風險步驟可以停下來等人確認。
- **Run state tracking**：每個 step 都有 status、attempts、output、error。
- **Failure propagation**：前面失敗，後面依賴它的 step 會被 skip。

## 為什麼這是 Agentic Workflow 的重要部分

很多 agent demo 看起來很聰明，但缺少穩定執行骨架。真實流程需要明確知道：

- 哪一步先跑
- 哪一步依賴前一步
- 失敗時重試幾次
- 哪一步需要人工批准
- 哪些步驟被跳過
- 最後為什麼成功或失敗

這個專案示範的是 **action orchestration workflow**：

```text
Workflow JSON
  -> Spec Validator：檢查 workflow 格式
  -> Dependency Resolver：確認依賴順序
  -> Action Executor：執行 deterministic actions
  -> Retry Handler：失敗時重試
  -> Approval Gate：需要人工批准時暫停
  -> Run State / Logs：保存每一步結果
  -> Final Report
```

## 快速開始

需要 Node.js 20+。

```bash
npm test
npm run demo
```

沒有批准 human gate 時：

```bash
node src/cli.js --file examples/refund-workflow.json
```

批准 human gate 後：

```bash
node src/cli.js --file examples/refund-workflow.json --approved human_approval
```

輸出 JSON：

```bash
node src/cli.js --file examples/refund-workflow.json --approved human_approval --format json
```

輸出到檔案：

```bash
node src/cli.js --file examples/refund-workflow.json --approved human_approval --output outputs/report.md
```

## 範例 workflow

```json
{
  "id": "refund_reply_workflow",
  "input": "2026-04-12 Order #A-1933. Receipt shows duplicate invoice #INV-889 and #INV-890. I want a refund.",
  "steps": [
    { "id": "classify", "action": "classify_intent" },
    { "id": "evidence", "action": "extract_evidence", "dependsOn": ["classify"] },
    { "id": "guardrail", "action": "guardrail_check", "dependsOn": ["evidence"], "retries": 1 },
    { "id": "draft", "action": "draft_reply", "dependsOn": ["guardrail"] },
    { "id": "human_approval", "action": "notify", "dependsOn": ["draft"], "approvalRequired": true }
  ]
}
```

## 測試

```bash
npm test
```

測試涵蓋：

- workflow 格式防呆
- dependency validation
- approval gate
- unsafe guardrail failure
- dependent step skip
- markdown report sections
- `evals/eval_cases.json` regression cases

## 目前限制

- 目前 actions 是 deterministic functions，不是外部 tools。
- 沒有 parallel execution。
- 沒有 timeout。
- 沒有 persistent run store。
- approval 是 CLI 參數模擬，不是互動式 UI。

## 下一步

- 加入 parallel steps。
- 加入 timeout。
- 加入 persistent SQLite run history。
- 接 OpenAI Agents SDK / LangGraph。
- 做 Web UI 顯示 workflow graph 與 run status。
