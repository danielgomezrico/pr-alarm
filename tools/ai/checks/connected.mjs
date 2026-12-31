import { existsSync, readFileSync } from "node:fs";
import { finish, positionOf, run } from "./source.mjs";

const WIRES = [
	{ file: ".githooks/pre-push", needs: /^\s*make check \|\| \{$/m, does: "run make check" },
	{ file: ".githooks/commit-msg", needs: /^make lint_commit FILE="\$1"/m, does: "run make lint_commit" },
	{ file: "Makefile", needs: /git config core\.hooksPath \.githooks/, does: "connect the git hooks in make setup" },
	{
		file: "Makefile",
		needs:
			/^check:(?=.*\blint\b)(?=.*\blint_rules\b)(?=.*\blint_specs\b)(?=.*\blint_ignores\b)(?=.*\bcheck_change\b)(?=.*\btest_unit\b)(?=.*\bsecrets_check\b)/m,
		does: "reach lint, lint_rules, lint_specs, lint_ignores, check_change, test_unit and secrets_check from make check",
	},
	{ file: ".github/workflows/check.yml", needs: /^\s*- run: make check$/m, does: "run make check" },
	{ file: ".github/workflows/check.yml", needs: /^\s*- run: make rules_prove$/m, does: "run make rules_prove" },
	{ file: ".github/workflows/check.yml", needs: /^\s*fetch-depth: 0$/m, does: "fetch the history of main" },
	{ file: ".github/workflows/rules-due.yml", needs: /^\s*- cron: [\s\S]*make rules_due$/m, does: "run make rules_due" },
	{ file: ".github/workflows/rules-due.yml", needs: /^\s*- run: make test_e2e_real$/m, does: "run make test_e2e_real" },
	{
		file: "scripts/store/deploy.sh",
		needs: /^E2E_EXTENSION="\$SHIPPED" make test_e2e_real \|\| die/m,
		does: "play the scenarios with the zip that ships",
	},
	{
		file: ".claude/settings.json",
		needs: /"PostToolUse"[\s\S]*after-edit\.js/,
		does: "run after-edit.js after an edit",
	},
	{
		file: "scripts/hooks/after-edit.js",
		needs: /check_quick[\s\S]*exitCode = 2/,
		does: "exit 2 when check_quick is red",
	},
];

function main() {
	const findings = [];
	for (const { file, needs, does } of WIRES) {
		const text = existsSync(file) ? readFileSync(file, "utf8") : "";
		if (!needs.test(text)) findings.push({ file, ...positionOf(text, 0), message: `this file must ${does}` });
	}
	finish(findings, {
		rule: "connected",
		fix: "put the line back: a check that runs only when somebody remembers it finds nothing.",
		summary: `${WIRES.length} places`,
	});
}

await run(main);
