#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { WorkflowRunner, renderMarkdown } from "./runner.js";

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const workflow = JSON.parse(readFileSync(args.file, "utf8"));
  const state = new WorkflowRunner().run(workflow, { approved: args.approved });
  const report = args.format === "json" ? JSON.stringify(state, null, 2) : renderMarkdown(state);

  if (args.output) {
    mkdirSync(dirname(args.output), { recursive: true });
    writeFileSync(args.output, report, "utf8");
  } else {
    process.stdout.write(`${report}\n`);
  }
}

function parseArgs(argv) {
  const args = { file: "", output: "", format: "markdown", approved: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--file") {
      args.file = argv[++index];
    } else if (item === "--output") {
      args.output = argv[++index];
    } else if (item === "--format") {
      args.format = argv[++index];
    } else if (item === "--approved") {
      args.approved.push(argv[++index]);
    } else {
      throw new Error(`Unknown argument: ${item}`);
    }
  }
  if (!args.file) {
    throw new Error("Missing --file workflow.json");
  }
  if (!["markdown", "json"].includes(args.format)) {
    throw new Error("--format must be markdown or json");
  }
  return args;
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
