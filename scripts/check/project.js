import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const STATUS = /^(?:#+ *|\*+)?status\b|chrome[_ ]web[_ ]store.*\b(?:in[_ ]review|published|live)\b/im;
const problems = [];

const repeated = STATUS.exec(readFileSync("README.md", "utf8"));
if (repeated) problems.push(`README.md: "${repeated[0]}" repeats a status. Only project.yaml holds it.`);

const checked = spawnSync("beads-viz", ["project", "check", "."], { encoding: "utf8" });
if (checked.error?.code === "ENOENT") {
	if (process.env.CI) console.log("project.yaml was not checked: beads-viz is not on machines of CI.");
	else problems.push("project.yaml: beads-viz is missing. Run make install in the project beads-visualizer.");
} else if (checked.status !== 0) problems.push(`project.yaml: ${(checked.stdout + checked.stderr).trim()}`);
else console.log(checked.stdout.trim());

for (const problem of problems) console.error(problem);
process.exitCode = problems.length ? 1 : 0;
