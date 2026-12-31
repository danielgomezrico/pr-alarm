import { readFileSync } from "node:fs";
import { finish, listFiles, positionOf, run } from "./source.mjs";

const OWNED = "scripts/store/**";
const SHIPS =
	/scripts\/store\/|chromewebstore\.googleapis|\bwxt submit\b|\bpublish-extension\b|\bchrome-webstore-upload\b|\bgh release\b|\b(?:npm|pnpm) publish\b/g;

function main() {
	const findings = [];
	const callers = listFiles([".github/**", ".githooks/*", ".claude/**/*.json", "scripts/**", "package.json"], [OWNED]);
	for (const file of callers) {
		const text = readFileSync(file, "utf8");
		for (const { 0: found, index } of text.matchAll(SHIPS))
			findings.push({ file, ...positionOf(text, index), message: `${found} ships around make deploy` });
	}
	const makefile = readFileSync("Makefile", "utf8");
	for (const step of ["deploy", "deploy_status", "deploy_rollback"])
		if (!new RegExp(`^${step}:.*##`, "m").test(makefile))
			findings.push({ file: "Makefile", message: `there is no make ${step}` });
	finish(findings, {
		rule: "deploys",
		fix: "call make deploy. All steps of a deploy are in scripts/store/deploy.sh.",
		summary: `${callers.length} files`,
	});
}

await run(main);
