# 架構說明

`workflow-action-runner` 是一個 deterministic agentic workflow runner。它讀取 JSON workflow spec，依照依賴順序執行 steps，支援 retry、human approval gate、錯誤中止與 dependent step skip，最後輸出 Markdown / JSON run report。

## Workflow

```text
Workflow JSON
  -> Spec Validator
  -> Dependency Resolver
  -> Action Executor
  -> Retry Handler
  -> Approval Gate
  -> Run State / Logs
  -> Markdown / JSON Report
```

## 核心概念

- `steps`：workflow 的基本執行單位。
- `dependsOn`：指定 step 依賴，只有依賴成功才會執行。
- `retries`：step 失敗後可重試的次數。
- `approvalRequired`：需要人工批准的 gate，沒有批准就停在 `waiting_approval`。
- `context.results`：前面 step 的輸出，後面 step 可以讀取。

## 為什麼這塊重要

Agentic workflow 的核心不是「模型自己想辦法」，而是能把多個步驟穩定串起來：

1. 前一步成功，後一步才跑。
2. 失敗要能重試。
3. 高風險動作要等人工批准。
4. 每一步狀態都要能追蹤。
5. 最後要有可讀報告，方便 debug。

## 可延伸方向

1. 加入 parallel execution。
2. 加入 timeout。
3. 加入 persistent run store。
4. 接 OpenAI Agents SDK / LangGraph。
5. 加入 Web UI 查看 run graph。
