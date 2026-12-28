import { dependencyIn, isIndirect } from "./dependencies.ts";
import type { FileView, Line } from "./noise.ts";
import type { Alarm, Bucket, Count, Evidence } from "./types.ts";

type Steps = readonly (readonly [min: number, points: number])[];

const SIZE_STEPS: Steps = [
	[800, 6],
	[400, 4],
	[150, 2],
	[50, 1],
];
const SPREAD_STEPS: Steps = [
	[25, 3],
	[10, 1],
];
const SPREAD_FOLDERS = 5;
const UNTESTED_STEPS: Steps = [
	[100, 5],
	[20, 3],
];

/** Fewest and most points a rule can add, for rules that measure something. */
type Range = readonly [least: number, most: number];

export interface AlarmRule {
	title: string;
	weight: Alarm["weight"] | Range;
	/** A path, a diff row starting with "+" or "-", or a condition in words. */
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
type MeasuredId = {
	[K in AlarmId]: (typeof ALARM_RULES)[K]["weight"] extends Range ? K : never;
}[AlarmId];
type FixedId = Exclude<AlarmId, MeasuredId>;

function least(steps: Steps): number {
	return Math.min(...steps.map(([min]) => min));
}

function range(steps: Steps, extra = 0): Range {
	const points = steps.map(([, p]) => p);
	return [Math.min(...points), Math.max(...points) + extra];
}

const step = (n: number, steps: Steps) =>
	steps.find(([min]) => n >= min)?.[1] ?? 0;

const MAX_EVIDENCE = 3;

class Collector {
	readonly alarms = new Map<string, Alarm>();

	add(id: FixedId, evidence: Evidence): void {
		let a = this.alarms.get(id);
		if (!a) {
			const { title, weight } = ALARM_RULES[id];
			a = { id, title, weight, evidence: [], matches: 0 };
			this.alarms.set(id, a);
		}
		a.matches++;
		if (a.evidence.length < MAX_EVIDENCE) a.evidence.push(evidence);
	}

	measure(
		id: MeasuredId,
		points: number,
		title: string = ALARM_RULES[id].title,
	): void {
		if (points)
			this.alarms.set(id, {
				id,
				title,
				weight: points,
				evidence: [],
				matches: 1,
			});
	}
}

const at = (v: FileView, l: Line, detail?: string): Evidence => ({
	path: v.file.path,
	line: l.line,
	side: l.kind === "add" ? "R" : "L",
	...(detail ? { detail } : {}),
});

const SENSITIVE: [id: FixedId, words: Set<string>][] = [
	[
		"auth",
		new Set(
			"auth authn authz authenticate authentication authorize authorization authenticator oauth oauth2 login logout signin signup password passwords passwd credential credentials permission permissions rbac acl jwt sso saml oidc csrf cors security keychain keystore".split(
				" ",
			),
		),
	],
	[
		"crypto",
		new Set(
			"crypto cryptography encrypt encryption decrypt decryption cipher signing secrets".split(
				" ",
			),
		),
	],
	[
		"payments",
		new Set(
			"payment payments billing invoice invoices stripe paypal refund refunds payout payouts wallet pricing".split(
				" ",
			),
		),
	],
];
const ACCESS_RULES = /(^|\/)(firestore|storage|database)\.rules(\.json)?$/;
const STYLE = /\.(css|scss|sass|less|styl)$/i;

function sensitiveTopic(path: string): FixedId | null {
	if (ACCESS_RULES.test(path)) return "auth";
	if (STYLE.test(path)) return null;
	const parts = path.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+\d*|\d+/g) ?? [];
	for (const [id, set] of SENSITIVE)
		if (parts.some((p) => set.has(p.toLowerCase()))) return id;
	return null;
}

const WHOLE_BUCKET: Partial<Record<Bucket, FixedId>> = {
	schema: "schema",
	infra: "infra",
	agents: "agents",
};

const SECRETS =
	/\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_\w{60,}\b|\bsk-(?:ant|proj)-[\w-]{20,}|\b[rs]k_live_[A-Za-z0-9]{16,}\b|\bAIza[\w-]{35}\b|\bxox[abprs]-[\w-]{10,}|\bglpat-[\w-]{20}\b|\bnpm_[A-Za-z0-9]{36}\b|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/;

interface PatternRule {
	id: FixedId;
	pattern: RegExp;
}

const ADDED: PatternRule[] = [
	{
		id: "destructive-sql",
		pattern:
			/\bDROP\s+(TABLE|COLUMN|DATABASE|SCHEMA)\b|\bTRUNCATE\s+(TABLE\s+)?["'`]?\w+["'`]?\s*(;|["'`]|$)|\bDELETE\s+FROM\s+["'`]?[\w.]+["'`]?\s*(;|["'`)]|$)/i,
	},
	{
		id: "security-disabled",
		pattern:
			/rejectUnauthorized['"]?\s*[:=]\s*false|NODE_TLS_REJECT_UNAUTHORIZED|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true|VERIFY_NONE|csrf_exempt|csrf\(\)\s*\.disable|skip_before_action\s+:(verify|authenticate)|Access-Control-Allow-Origin['"]?\s*[,:]\s*['"]?\*|StrictHostKeyChecking[ =]no|--no-verify\b|\bchmod\s+(-R\s+)?0?777\b|usesCleartextTraffic="true"|NSAllowsArbitraryLoads|badCertificateCallback|pull_request_target|write-all|allow\s+(read|write)[^;]*:\s*if\s+true|\bnosec\b|unsafe-eval/,
	},
	{
		id: "permissions",
		pattern:
			/<uses-permission|android:exported="true"|<key>(NS\w+UsageDescription|com\.apple\.security\.[\w.-]+)|"(host_permissions|optional_permissions)"/,
	},
	{
		id: "code-injection",
		pattern:
			/(^|[^\w.])eval\(|new Function\(|dangerouslySetInnerHTML|\.(inner|outer)HTML\s*\+?=|v-html=|shell\s*=\s*True|os\.system\(|child_process|\bexecSync\(|Runtime\.getRuntime\(\)|pickle\.loads?\(|yaml\.load\((?!.*Safe)|\b(SELECT|INSERT INTO|UPDATE|DELETE FROM)\b.{0,200}(\$\{|"\s*\+\s*\w|%s?"\s*%)/,
	},
	{
		id: "error-handling",
		pattern:
			/\bcatch\s*(\([^)]*\))?\s*\{\s*\}|\bexcept\b[^:]*:\s*pass\b|\bcatch\s*\(_\)\s*\{\s*\}/,
	},
	{
		id: "concurrency",
		pattern:
			/\b(Mutex|RwLock|Semaphore|ReentrantLock|CountDownLatch|AtomicInteger|AtomicBoolean|AtomicLong|AtomicReference|SharedArrayBuffer|threading\.\w+|multiprocessing|Isolate\.spawn|runInTransaction|BEGIN TRANSACTION|FOR UPDATE)\b|\bsynchronized\s*[({]|\bgo func\b|\.\$?transaction\(|\bnew (Thread|Worker)\(/,
	},
	{
		id: "suppression",
		pattern:
			/@ts-(ignore|expect-error|nocheck)|eslint-disable|biome-ignore|#\s*type:\s*ignore|\bnoqa\b|@SuppressWarnings|@Suppress\(|\/\/\s*ignore(_for_file)?:|nolint|rubocop:disable/,
	},
];

const ACCESS_CHECK =
	/\b(is_?authenticated|is_?authorized|authenticate|authorize|requires?_?(auth|login|admin|owner|role|permission)\w*|(has|check|verify)_?(permission|access|role|token|signature)s?|login_required|permission_classes|preauthorize|rolesallowed|allowanonymous)\b/i;
const CATCH =
	/\bcatch\b\s*[({]|\.catch\(|\bexcept\b.*:|\brescue\b|\bif err != nil\b|\bon \w+ catch\b/;
const ASSERTION =
	/\b(expect|assert\w*|should|verify|require\.\w+)\s*[.(]|\bassert\s/;
const SKIPPED_TEST =
	/\b(it|test|describe|context)\.(skip|only|todo)\b|\b(xit|xdescribe|fit|fdescribe)\(|@(Ignore|Disabled|Skip)\b|\bt\.Skip\(|pytest\.mark\.(skip|xfail)|skip:\s*true/;
const INSTALL_SCRIPT = /^\s*"(preinstall|install|postinstall|prepare)"\s*:/;
const OPAQUE_BINARY =
	/\.(jar|war|aar|so|dylib|dll|exe|bin|wasm|a|o|class|pyc|node|zip|tar|t?gz|xz|7z|apk|ipa|deb|rpm)$/i;
const VENDORED =
	/(^|\/)(vendor|node_modules|third[-_]?party|3rd[-_]?party|bower_components)\//i;
const LOCKFILE =
	/(^|\/)([^/]*(-lock|\.lock)(\.(json|ya?ml))?|bun\.lockb?|go\.sum|npm-shrinkwrap\.json|Package\.resolved|Cartfile\.resolved|gradle\.lockfile)$/;
const ENTRYPOINT =
	/^((packages|libs|crates|modules)\/[^/]+\/)?(src\/|lib\/)?(index|mod|lib|public[-_]?api)\.([cm]?[jt]sx?|rs)$/;

function exportedNames(row: string): string[] {
	const list = /^\s*(?:export|pub use)\b[^{]*\{([^}]*)\}/.exec(row);
	if (
		list &&
		!/^\s*export\s+(default\s+)?(const|function|class|interface|enum|async|abstract)/.test(
			row,
		)
	)
		return (list[1] ?? "")
			.split(",")
			.map(
				(n) =>
					n
						.replace(/^\s*type\s+/, "")
						.split(/\s+as\s+/)
						.at(-1)
						?.trim() ?? "",
			)
			.filter(Boolean);
	const star = /^\s*export\s+\*.*from\s*(["'][^"']+["'])/.exec(row);
	if (star) return [star[1] ?? ""];
	const one =
		/^\s*export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|var|function\*?|class|interface|type|enum|namespace)\s+([\w$]+)/.exec(
			row,
		) ??
		/^pub\s+(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|const|type|mod)\s+(\w+)/.exec(
			row,
		);
	return one?.[1] ? [one[1]] : [];
}

export function raiseAlarms(
	views: FileView[],
	effective: Count,
	testsAdded: number,
): Alarm[] {
	const c = new Collector();
	const removedDeps = new Set<string>();
	const addedDeps: [FileView, Line, string][] = [];
	const goneExports: [FileView, Line, string][] = [];
	const keptExports = new Set<string>();
	const removedCatches: Evidence[] = [];
	const removedAsserts: Evidence[] = [];
	let addedCatches = 0;
	let addedAsserts = 0;
	let productionDeleted = false;
	let manifestChanged = false;
	const lockfiles: FileView[] = [];
	const folders = new Set<string>();
	let productionFiles = 0;

	for (const v of views) {
		const { path, binary, status } = v.file;
		if (v.bucket === "dependencies") manifestChanged = true;
		if (v.bucket === "generated") {
			if (LOCKFILE.test(path)) lockfiles.push(v);
			if (VENDORED.test(path)) c.add("vendored", { path });
		}
		if (
			(binary || !v.hunks.length) &&
			OPAQUE_BINARY.test(path) &&
			status !== "deleted"
		)
			c.add("opaque-binary", { path });
		if (status === "deleted" && v.bucket === "production")
			productionDeleted = true;

		const code = v.bucket === "production" || v.selfDeclared;
		const topic = code ? sensitiveTopic(path) : null;
		const whole = WHOLE_BUCKET[v.bucket];
		const scan =
			code || ["config", "infra", "schema", "dependencies"].includes(v.bucket);
		let first: Line | null = null;
		let live = false;

		for (const hunk of v.hunks)
			for (const l of hunk) {
				const { text } = l;
				const add = l.kind === "add";
				if (
					add &&
					text.length >= 20 &&
					SECRETS.test(text) &&
					!/EXAMPLE/.test(text)
				)
					c.add("secret", at(v, l));

				if (l.bucket === "tests") {
					if (ASSERTION.test(text)) {
						if (add) addedAsserts++;
						else removedAsserts.push(at(v, l));
					}
					if (add && SKIPPED_TEST.test(text)) c.add("tests-weakened", at(v, l));
					continue;
				}
				if (l.noise === "comment" || l.noise === "whitespace") continue;
				first ??= l;
				if (l.noise === "moved") continue;
				live = true;

				if (v.bucket === "dependencies") {
					const name = dependencyIn(path, text);
					if (name) {
						if (!add) removedDeps.add(name);
						else if (!isIndirect(text)) addedDeps.push([v, l, name]);
					}
					if (add && path.endsWith("package.json") && INSTALL_SCRIPT.test(text))
						c.add("install-script", at(v, l));
				}
				if (!scan) continue;
				if (add)
					for (const r of ADDED)
						if (r.pattern.test(text)) c.add(r.id, at(v, l));
				if (!code) continue;
				if (ACCESS_CHECK.test(text)) c.add("access-check", at(v, l));
				if (CATCH.test(text)) {
					if (add) addedCatches++;
					else removedCatches.push(at(v, l));
				}
				if (text.includes("export") || text.startsWith("pub "))
					for (const name of exportedNames(text)) {
						if (add) keptExports.add(name);
						else goneExports.push([v, l, name]);
					}
			}

		if (first && topic) c.add(topic, at(v, first));
		if (whole && (first || binary || !v.hunks.length))
			c.add(whole, first ? at(v, first) : { path });
		if (first && v.bucket === "config") c.add("config", at(v, first));
		if (live && v.bucket === "production") {
			productionFiles++;
			folders.add(path.split("/").slice(0, 2).join("/"));
		}
	}

	for (const [v, l, name] of addedDeps)
		if (!removedDeps.has(name)) c.add("new-dependency", at(v, l, name));

	for (const [v, l, name] of goneExports) {
		if (keptExports.has(name)) continue;
		if (ENTRYPOINT.test(v.file.path)) c.add("public-api", at(v, l, name));
		else c.add("exports-removed", at(v, l, name));
	}

	if (!productionDeleted && removedCatches.length > addedCatches)
		for (const e of removedCatches) c.add("error-handling", e);
	if (!productionDeleted && removedAsserts.length > addedAsserts)
		for (const e of removedAsserts) c.add("tests-weakened", e);
	if (lockfiles.length && !manifestChanged)
		for (const v of lockfiles)
			c.add("lockfile-only", {
				path: v.file.path,
			});

	const lines = effective.added + effective.deleted;
	c.measure(
		"size",
		step(lines, SIZE_STEPS),
		`${lines} production lines changed`,
	);
	c.measure(
		"spread",
		step(productionFiles, SPREAD_STEPS) +
			(folders.size >= SPREAD_FOLDERS ? 1 : 0),
		`Production changes spread over ${productionFiles} files`,
	);
	if (!testsAdded) c.measure("no-tests", step(effective.added, UNTESTED_STEPS));
	return [...c.alarms.values()];
}
