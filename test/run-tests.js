import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WorkflowRunner, StepStatus, renderMarkdown } from "../src/runner.js";

const tests = [
  ["invalid workflow is rejected", testInvalidWorkflow],
  ["approved workflow succeeds", testApprovedWorkflow],
  ["approval gate waits", testApprovalGate],
  ["unsafe workflow fails and skips dependent step", testUnsafeWorkflow],
  ["unknown dependency is rejected", testUnknownDependency],
  ["markdown report includes core sections", testMarkdownReport],
  ["eval cases pass", testEvalCasesPass]
];

let failed = 0;

for (const [name, test] of tests) {
  try {
    test();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}`);
    console.error(error.stack ?? error.message);
  }
}

if (failed > 0) {
  process.exitCode = 1;
} else {
  console.log(`\n${tests.length} tests passed`);
}

function testInvalidWorkflow() {
  assert.throws(() => new WorkflowRunner().run({ id: "bad", steps: [] }), /must not be empty/);
}

function testApprovedWorkflow() {
  const workflow = readWorkflow("examples/refund-workflow.json");
  const state = new WorkflowRunner().run(workflow, { approved: ["human_approval"] });
  assert.equal(state.status, StepStatus.SUCCEEDED);
  assert.equal(state.summary.succeeded, 5);
}

function testApprovalGate() {
  const workflow = readWorkflow("examples/refund-workflow.json");
  const state = new WorkflowRunner().run(workflow);
  assert.equal(state.status, StepStatus.WAITING_APPROVAL);
  assert.equal(state.summary.waitingApproval, 1);
}

function testUnsafeWorkflow() {
  const workflow = readWorkflow("examples/unsafe-workflow.json");
  const state = new WorkflowRunner().run(workflow);
  assert.equal(state.status, StepStatus.FAILED);
  assert.equal(state.summary.failed, 1);
  assert.equal(state.summary.skipped, 1);
}

function testUnknownDependency() {
  assert.throws(
    () => new WorkflowRunner().run({ id: "bad_dep", steps: [{ id: "a", action: "notify", dependsOn: ["x"] }] }),
    /unknown dependency/
  );
}

function testMarkdownReport() {
  const workflow = readWorkflow("examples/refund-workflow.json");
  const state = new WorkflowRunner().run(workflow, { approved: ["human_approval"] });
  const report = renderMarkdown(state);
  assert.match(report, /## Summary/);
  assert.match(report, /## Steps/);
  assert.match(report, /## Logs/);
}

function testEvalCasesPass() {
  const cases = JSON.parse(readFileSync("evals/eval_cases.json", "utf8"));
  for (const evalCase of cases) {
    const state = new WorkflowRunner().run(readWorkflow(evalCase.file), { approved: evalCase.approved });
    assert.equal(state.status, evalCase.expected_status, evalCase.name);
    if (evalCase.expected_succeeded !== undefined) {
      assert.equal(state.summary.succeeded, evalCase.expected_succeeded, evalCase.name);
    }
    if (evalCase.expected_waiting !== undefined) {
      assert.equal(state.summary.waitingApproval, evalCase.expected_waiting, evalCase.name);
    }
    if (evalCase.expected_failed !== undefined) {
      assert.equal(state.summary.failed, evalCase.expected_failed, evalCase.name);
    }
    if (evalCase.expected_skipped !== undefined) {
      assert.equal(state.summary.skipped, evalCase.expected_skipped, evalCase.name);
    }
  }
}

function readWorkflow(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}
