import { actions } from "./actions.js";

export const StepStatus = Object.freeze({
  PENDING: "pending",
  RUNNING: "running",
  SUCCEEDED: "succeeded",
  FAILED: "failed",
  SKIPPED: "skipped",
  WAITING_APPROVAL: "waiting_approval"
});

export class WorkflowRunner {
  constructor(actionRegistry = actions) {
    this.actions = actionRegistry;
  }

  run(workflow, { approved = [] } = {}) {
    validateWorkflow(workflow);
    const approvedSet = new Set(approved);
    const context = {
      input: workflow.input ?? "",
      results: {}
    };
    const state = {
      workflowId: workflow.id,
      status: StepStatus.SUCCEEDED,
      steps: workflow.steps.map((step) => ({
        id: step.id,
        action: step.action,
        status: StepStatus.PENDING,
        attempts: 0,
        dependsOn: step.dependsOn ?? [],
        approvalRequired: Boolean(step.approvalRequired),
        output: null,
        error: ""
      })),
      logs: []
    };

    for (const step of workflow.steps) {
      const stepState = state.steps.find((item) => item.id === step.id);
      if (!dependenciesSucceeded(step, state)) {
        stepState.status = StepStatus.SKIPPED;
        stepState.error = "dependency failed or was not completed";
        state.logs.push(log(step.id, "skipped because dependency was not completed"));
        continue;
      }

      if (step.approvalRequired && !approvedSet.has(step.id)) {
        stepState.status = StepStatus.WAITING_APPROVAL;
        state.status = StepStatus.WAITING_APPROVAL;
        state.logs.push(log(step.id, "waiting for human approval"));
        continue;
      }

      executeStep(step, stepState, context, state, this.actions);
    }

    if (state.steps.some((step) => step.status === StepStatus.FAILED)) {
      state.status = StepStatus.FAILED;
    } else if (state.steps.some((step) => step.status === StepStatus.WAITING_APPROVAL)) {
      state.status = StepStatus.WAITING_APPROVAL;
    }

    state.summary = summarize(state);
    return state;
  }
}

export function renderMarkdown(state) {
  const steps = state.steps
    .map(
      (step) =>
        `- **${step.status}** ${step.id} (${step.action}) attempts=${step.attempts}${step.error ? ` error=${step.error}` : ""}`
    )
    .join("\n");
  const logs = state.logs.map((item) => `- ${item.stepId}: ${item.message}`).join("\n");

  return `# Workflow Action Runner Report

## Summary

- Workflow: ${state.workflowId}
- Status: ${state.status}
- Steps: ${state.summary.total}
- Succeeded: ${state.summary.succeeded}
- Failed: ${state.summary.failed}
- Waiting approval: ${state.summary.waitingApproval}
- Skipped: ${state.summary.skipped}

## Steps

${steps}

## Logs

${logs || "- 無"}
`;
}

function executeStep(step, stepState, context, state, actionRegistry) {
  const maxAttempts = step.retries ? step.retries + 1 : 1;
  const action = actionRegistry[step.action];
  if (!action) {
    stepState.status = StepStatus.FAILED;
    stepState.error = `unknown action: ${step.action}`;
    state.logs.push(log(step.id, stepState.error));
    return;
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    stepState.attempts = attempt;
    stepState.status = StepStatus.RUNNING;
    state.logs.push(log(step.id, `attempt ${attempt} started`));
    try {
      const result = action(context, step);
      stepState.status = StepStatus.SUCCEEDED;
      stepState.output = result;
      context.results[step.id] = result;
      state.logs.push(log(step.id, result.message ?? "succeeded"));
      return;
    } catch (error) {
      stepState.error = error.message;
      state.logs.push(log(step.id, `attempt ${attempt} failed: ${error.message}`));
    }
  }
  stepState.status = StepStatus.FAILED;
}

function dependenciesSucceeded(step, state) {
  return (step.dependsOn ?? []).every((dependencyId) => {
    const dependency = state.steps.find((item) => item.id === dependencyId);
    return dependency?.status === StepStatus.SUCCEEDED;
  });
}

function validateWorkflow(workflow) {
  if (!workflow || typeof workflow !== "object") {
    throw new Error("workflow must be an object");
  }
  if (!workflow.id) {
    throw new Error("workflow.id is required");
  }
  if (!Array.isArray(workflow.steps) || workflow.steps.length === 0) {
    throw new Error("workflow.steps must not be empty");
  }
  const ids = new Set();
  for (const step of workflow.steps) {
    if (!step.id || !step.action) {
      throw new Error("each step needs id and action");
    }
    if (ids.has(step.id)) {
      throw new Error(`duplicate step id: ${step.id}`);
    }
    ids.add(step.id);
  }
  for (const step of workflow.steps) {
    for (const dependency of step.dependsOn ?? []) {
      if (!ids.has(dependency)) {
        throw new Error(`unknown dependency ${dependency} for ${step.id}`);
      }
    }
  }
}

function summarize(state) {
  return {
    total: state.steps.length,
    succeeded: state.steps.filter((step) => step.status === StepStatus.SUCCEEDED).length,
    failed: state.steps.filter((step) => step.status === StepStatus.FAILED).length,
    waitingApproval: state.steps.filter((step) => step.status === StepStatus.WAITING_APPROVAL).length,
    skipped: state.steps.filter((step) => step.status === StepStatus.SKIPPED).length
  };
}

function log(stepId, message) {
  return { stepId, message };
}
