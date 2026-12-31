import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, relative } from "node:path";

const MOST_TEXT = 6000;
const { tool_input: input = {} } = JSON.parse(readFileSync(0, "utf8"));
const file = input.file_path ?? input.notebook_path;

if (file) {
	const root = spawnSync("git", ["-C", dirname(file), "rev-parse", "--show-toplevel"], { encoding: "utf8" });
	const folder = root.stdout.trim();
	if (root.status === 0 && spawnSync("git", ["-C", folder, "check-ignore", "-q", file]).status === 1) {
		const done = spawnSync("make", ["check_quick", `FILES=${relative(folder, file)}`], {
			cwd: folder,
			encoding: "utf8",
		});
		if (done.status !== 0) {
			console.error(
				`make check_quick is red for this edit. Fix it now:\n${(done.stdout + done.stderr).slice(-MOST_TEXT)}`,
			);
			process.exitCode = 2;
		}
	}
}
