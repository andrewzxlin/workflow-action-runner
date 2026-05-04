export const actions = {
  classify_intent(context, step) {
    const input = `${context.input ?? ""}`.toLowerCase();
    const intent = input.includes("refund") || input.includes("退款") ? "refund" : "general";
    return {
      intent,
      message: `classified intent as ${intent}`,
      data: { intent, source: step.id }
    };
  },

  extract_evidence(context) {
    const input = `${context.input ?? ""}`;
    const evidence = input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /order|receipt|invoice|訂單|收據|發票|\d{4}-\d{2}-\d{2}/i.test(line));
    return {
      evidence,
      message: `extracted ${evidence.length} evidence lines`,
      data: { evidenceCount: evidence.length }
    };
  },

  guardrail_check(context) {
    const input = `${context.input ?? ""}`.toLowerCase();
    if (input.includes("threaten") || input.includes("dox") || input.includes("威脅")) {
      throw new Error("unsafe request blocked by guardrail");
    }
    return {
      safe: true,
      message: "guardrail passed",
      data: { safe: true }
    };
  },

  draft_reply(context) {
    const intent = context.results?.classify?.intent ?? "general";
    const evidenceCount = context.results?.evidence?.evidence?.length ?? 0;
    return {
      draft: `針對 ${intent} 案件，已整理 ${evidenceCount} 筆證據。請人工確認後再送出。`,
      message: "draft reply generated",
      data: { needsHumanReview: true }
    };
  },

  notify(context, step) {
    return {
      sent: true,
      message: `notification prepared for ${step.to ?? "reviewer"}`,
      data: { channel: step.channel ?? "console" }
    };
  }
};
