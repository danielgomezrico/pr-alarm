import { dependencyIn, isIndirect } from "./dependencies.ts";
import type { FileView, Line } from "./noise.ts";
import type { Alarm, Bucket, Count, Evidence } from "./types.ts";

export const ALARM_TITLES = {
	auth: "Touches authentication or permissions",
	crypto: "Touches cryptography or secrets handling",
	payments: "Touches payments or billing",
	schema: "Changes a migration or API contract",
	infra: "Changes CI, deployment or infrastructure",
	agents: "Changes instructions that steer AI agents",
	"new-dependency": "Adds a dependency",
	"install-script": "Runs a script when installed",
	"public-api": "Removes something from the public API",
	"destructive-sql": "Deletes data or drops tables",
	"security-disabled": "Turns off a security check",
	permissions: "Asks for new app permissions",
	"opaque-binary": "Adds a binary nobody can read in review",
	secret: "Contains what looks like a secret key",
	"access-check": "Changes an access check",
	"code-injection": "Runs dynamic code, shell commands or raw HTML",
	"error-handling": "Removes or swallows error handling",
	concurrency: "Changes concurrency or transactions",
	"tests-weakened": "Removes or skips test checks",
	"no-tests": "New production code without new tests",
	size: "Large production change",
	spread: "Production changes spread widely",
	vendored: "Edits third-party code in place",
	"exports-removed": "Removes an exported symbol",
	config: "Changes configuration",
	"lockfile-only": "Lockfile changed without its manifest",
	suppression: "Silences a type or lint check",
} as const;

export type AlarmId = keyof typeof ALARM_TITLES;

const MAX_EVIDENCE = 3;

class Collector {
	readonly alarms = new Map<string, Alarm>();

	add(
		id: AlarmId,
		weight: Alarm["weight"],
		evidence?: Evidence,
		title: string = ALARM_TITLES[id],
	): void {
		let a = this.alarms.get(id);
		if (!a) {
			a = { id, title, weight, evidence: [], matches: 0 };
			this.alarms.set(id, a);
		}
		a.matches++;
		if (evidence && a.evidence.length < MAX_EVIDENCE) a.evidence.push(evidence);
	}
}

const at = (v: FileView, l: Line, detail?: string): Evidence => ({
	path: v.file.path,
	line: l.line,
	side: l.kind === "add" ? "R" : "L",
	...(detail ? { detail } : {}),
});

const SENSITIVE: [id: AlarmId, words: Set<string>][] = [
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

function sensitiveTopic(path: string): AlarmId | null {
	if (ACCESS_RULES.test(path)) return "auth";
	if (STYLE.test(path)) return null;
	const parts = path.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+\d*|\d+/g) ?? [];
	for (const [id, set] of SENSITIVE)
		if (parts.some((p) => set.has(p.toLowerCase()))) return id;
	return null;
}

const WHOLE_BUCKET: Partial<Record<Bucket, AlarmId>> = {
	schema: "schema",
	infra: "infra",
	agents: "agents",
};

const SECRETS =
	/\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_\w{60,}\b|\bsk-(?:ant|proj)-[\w-]{20,}|\b[rs]k_live_[A-Za-z0-9]{16,}\b|\bAIza[\w-]{35}\b|\bxox[abprs]-[\w-]{10,}|\bglpat-[\w-]{20}\b|\bnpm_[A-Za-z0-9]{36}\b|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/;

interface PatternRule {
	id: AlarmId;
	weight: Alarm["weight"];
	pattern: RegExp;
}

const ADDED: PatternRule[] = [
	{
		id: "destructive-sql",
		weight: "hard",
		pattern:
			/\bDROP\s+(TABLE|COLUMN|DATABASE|SCHEMA)\b|\bTRUNCATE\s+(TABLE\s+)?["'`]?\w+["'`]?\s*(;|["'`]|$)|\bDELETE\s+FROM\s+["'`]?[\w.]+["'`]?\s*(;|["'`)]|$)/i,
	},
	{
		id: "security-disabled",
		weight: "hard",
		pattern:
			/rejectUnauthorized['"]?\s*[:=]\s*false|NODE_TLS_REJECT_UNAUTHORIZED|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true|VERIFY_NONE|csrf_exempt|csrf\(\)\s*\.disable|skip_before_action\s+:(verify|authenticate)|Access-Control-Allow-Origin['"]?\s*[,:]\s*['"]?\*|StrictHostKeyChecking[ =]no|--no-verify\b|\bchmod\s+(-R\s+)?0?777\b|usesCleartextTraffic="true"|NSAllowsArbitraryLoads|badCertificateCallback|pull_request_target|write-all|allow\s+(read|write)[^;]*:\s*if\s+true|\bnosec\b|unsafe-eval/,
	},
	{
		id: "permissions",
		weight: "hard",
		pattern:
			/<uses-permission|android:exported="true"|<key>(NS\w+UsageDescription|com\.apple\.security\.[\w.-]+)|"(host_permissions|optional_permissions)"/,
	},
	{
		id: "code-injection",
		weight: 4,
		pattern:
			/(^|[^\w.])eval\(|new Function\(|dangerouslySetInnerHTML|\.(inner|outer)HTML\s*\+?=|v-html=|shell\s*=\s*True|os\.system\(|child_process|\bexecSync\(|Runtime\.getRuntime\(\)|pickle\.loads?\(|yaml\.load\((?!.*Safe)|\b(SELECT|INSERT INTO|UPDATE|DELETE FROM)\b.{0,200}(\$\{|"\s*\+\s*\w|%s?"\s*%)/,
	},
	{
		id: "error-handling",
		weight: 3,
		pattern:
			/\bcatch\s*(\([^)]*\))?\s*\{\s*\}|\bexcept\b[^:]*:\s*pass\b|\bcatch\s*\(_\)\s*\{\s*\}/,
	},
	{
		id: "concurrency",
		weight: 3,
		pattern:
			/\b(Mutex|RwLock|Semaphore|ReentrantLock|CountDownLatch|AtomicInteger|AtomicBoolean|AtomicLong|AtomicReference|SharedArrayBuffer|threading\.\w+|multiprocessing|Isolate\.spawn|runInTransaction|BEGIN TRANSACTION|FOR UPDATE)\b|\bsynchronized\s*[({]|\bgo func\b|\.\$?transaction\(|\bnew (Thread|Worker)\(/,
	},
	{
		id: "suppression",
		weight: 1,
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
			if (VENDORED.test(path)) c.add("vendored", 2, { path });
		}
		if (
			(binary || !v.hunks.length) &&
			OPAQUE_BINARY.test(path) &&
			status !== "deleted"
		)
			c.add("opaque-binary", "hard", { path });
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
					c.add("secret", "hard", at(v, l));

				if (l.bucket === "tests") {
					if (ASSERTION.test(text)) {
						if (add) addedAsserts++;
						else removedAsserts.push(at(v, l));
					}
					if (add && SKIPPED_TEST.test(text))
						c.add("tests-weakened", 3, at(v, l));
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
						c.add("install-script", "hard", at(v, l));
				}
				if (!scan) continue;
				if (add)
					for (const r of ADDED)
						if (r.pattern.test(text)) c.add(r.id, r.weight, at(v, l));
				if (!code) continue;
				if (ACCESS_CHECK.test(text)) c.add("access-check", 3, at(v, l));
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

		if (first && topic) c.add(topic, "hard", at(v, first));
		if (whole && (first || binary || !v.hunks.length))
			c.add(whole, "hard", first ? at(v, first) : { path });
		if (first && v.bucket === "config") c.add("config", 1, at(v, first));
		if (live && v.bucket === "production") {
			productionFiles++;
			folders.add(path.split("/").slice(0, 2).join("/"));
		}
	}

	for (const [v, l, name] of addedDeps)
		if (!removedDeps.has(name)) c.add("new-dependency", "hard", at(v, l, name));

	for (const [v, l, name] of goneExports) {
		if (keptExports.has(name)) continue;
		if (ENTRYPOINT.test(v.file.path))
			c.add("public-api", "hard", at(v, l, name));
		else c.add("exports-removed", 2, at(v, l, name));
	}

	if (!productionDeleted && removedCatches.length > addedCatches)
		for (const e of removedCatches) c.add("error-handling", 3, e);
	if (!productionDeleted && removedAsserts.length > addedAsserts)
		for (const e of removedAsserts) c.add("tests-weakened", 3, e);
	if (lockfiles.length && !manifestChanged)
		for (const v of lockfiles)
			c.add("lockfile-only", 1, {
				path: v.file.path,
			});

	const lines = effective.added + effective.deleted;
	const size = step(lines, [
		[800, 6],
		[400, 4],
		[150, 2],
		[50, 1],
	]);
	if (size) c.add("size", size, undefined, `${lines} production lines changed`);
	const spread =
		step(productionFiles, [
			[25, 3],
			[10, 1],
		]) + (folders.size > 4 ? 1 : 0);
	if (spread)
		c.add(
			"spread",
			spread,
			undefined,
			`Production changes spread over ${productionFiles} files`,
		);
	if (!testsAdded) {
		const untested = step(effective.added, [
			[100, 5],
			[20, 3],
		]);
		if (untested) c.add("no-tests", untested);
	}
	return [...c.alarms.values()];
}

const step = (n: number, table: [min: number, points: number][]) =>
	table.find(([min]) => n >= min)?.[1] ?? 0;
