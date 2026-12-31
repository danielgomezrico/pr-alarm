import type { Alarm } from "./types.ts";

export type Steps = readonly (readonly [min: number, points: number])[];

export const SIZE_STEPS: Steps = [
	[800, 6],
	[400, 4],
	[150, 2],
	[50, 1],
];
export const SPREAD_STEPS: Steps = [
	[25, 3],
	[10, 1],
];
export const SPREAD_FOLDERS = 5;
export const UNTESTED_STEPS: Steps = [
	[100, 5],
	[20, 3],
];

type Range = readonly [least: number, most: number];

export interface AlarmRule {
	title: string;
	weight: Alarm["weight"] | Range;
	example: string;
}

export const ALARM_RULES = {
	auth: {
		title: "Touches authentication or permissions",
		weight: "hard",
		example: "src/auth/login.ts",
	},
	crypto: {
		title: "Touches cryptography or secrets handling",
		weight: "hard",
		example: "src/crypto/hash.ts",
	},
	payments: {
		title: "Touches payments or billing",
		weight: "hard",
		example: "src/billing/charge.ts",
	},
	schema: {
		title: "Changes a migration or API contract",
		weight: "hard",
		example: "migrations/0042_users.sql",
	},
	infra: {
		title: "Changes CI, deployment or infrastructure",
		weight: "hard",
		example: ".github/workflows/ci.yml",
	},
	agents: {
		title: "Changes instructions that steer AI agents",
		weight: "hard",
		example: "CLAUDE.md",
	},
	"new-dependency": {
		title: "Adds a dependency",
		weight: "hard",
		example: '+"left-pad": "^1.3.0"',
	},
	"install-script": {
		title: "Runs a script when installed",
		weight: "hard",
		example: '+"postinstall": "node setup.js"',
	},
	"public-api": {
		title: "Removes something from the public API",
		weight: "hard",
		example: '-export { parse } from "./parse"',
	},
	"destructive-sql": {
		title: "Deletes data or drops tables",
		weight: "hard",
		example: "+DROP TABLE users;",
	},
	"security-disabled": {
		title: "Turns off a security check",
		weight: "hard",
		example: "+rejectUnauthorized: false",
	},
	permissions: {
		title: "Asks for new app permissions",
		weight: "hard",
		example: '+<uses-permission android:name="CAMERA"/>',
	},
	"opaque-binary": {
		title: "Adds a binary nobody can read in review",
		weight: "hard",
		example: "tools/runner.jar",
	},
	secret: {
		title: "Contains what looks like a secret key",
		weight: "hard",
		example: "+-----BEGIN PRIVATE KEY-----",
	},
	"code-injection": {
		title: "Runs dynamic code, shell commands or raw HTML",
		weight: 4,
		example: "+eval(input)",
	},
	"access-check": {
		title: "Changes an access check",
		weight: 3,
		example: "-requireAdmin(user)",
	},
	"error-handling": {
		title: "Removes or swallows error handling",
		weight: 3,
		example: "+catch (e) {}",
	},
	concurrency: {
		title: "Changes concurrency or transactions",
		weight: 3,
		example: "+db.transaction(run)",
	},
	"tests-weakened": {
		title: "Removes or skips test checks",
		weight: 3,
		example: '+it.skip("refunds", run)',
	},
	"no-tests": {
		title: "New production code without new tests",
		weight: range(UNTESTED_STEPS),
		example: `${least(UNTESTED_STEPS)} or more added lines, no test lines`,
	},
	size: {
		title: "Large production change",
		weight: range(SIZE_STEPS),
		example: `${least(SIZE_STEPS)} or more production lines`,
	},
	spread: {
		title: "Production changes spread widely",
		weight: range(SPREAD_STEPS, 1),
		example: `${least(SPREAD_STEPS)} or more files, or ${SPREAD_FOLDERS} or more folders`,
	},
	vendored: {
		title: "Edits third-party code in place",
		weight: 2,
		example: "vendor/lib/parse.js",
	},
	"exports-removed": {
		title: "Removes an exported symbol",
		weight: 2,
		example: "-export function parse()",
	},
	config: {
		title: "Changes configuration",
		weight: 1,
		example: "tsconfig.json",
	},
	"lockfile-only": {
		title: "Lockfile changed without its manifest",
		weight: 1,
		example: "pnpm-lock.yaml",
	},
	suppression: {
		title: "Silences a type or lint check",
		weight: 1,
		example: "+// @ts-ignore",
	},
} as const satisfies Record<string, AlarmRule>;

export type AlarmId = keyof typeof ALARM_RULES;
export type MeasuredId = {
	[K in AlarmId]: (typeof ALARM_RULES)[K]["weight"] extends Range ? K : never;
}[AlarmId];
export type FixedId = Exclude<AlarmId, MeasuredId>;

function least(steps: Steps): number {
	return Math.min(...steps.map(([min]) => min));
}

function range(steps: Steps, extra = 0): Range {
	const points = steps.map(([, p]) => p);
	return [Math.min(...points), Math.max(...points) + extra];
}

export const pointsAt = (size: number, steps: Steps): number => steps.find(([min]) => size >= min)?.[1] ?? 0;
