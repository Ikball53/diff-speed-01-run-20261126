// main.ts — the program the harness runs.
//
// Reads every case from /input/cases.json, answers each one with run() from
// solve.js, and writes the answers in order to /output/answers.json.
//
// V8's incremental marking is switched off before solve.js is loaded, the
// same tuning the house baseline uses, so the timed run does not pay for
// background marking.

import { setFlagsFromString } from "node:v8";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

setFlagsFromString("--no-incremental-marking");

const { run } = await import("./solve.js");

const cases = JSON.parse(readFileSync("/input/cases.json", "utf8"));
const answers = new Array(cases.length);
for (let i = 0; i < cases.length; i++) answers[i] = run(cases[i].input);
mkdirSync("/output", { recursive: true });
writeFileSync("/output/answers.json", JSON.stringify(answers));
