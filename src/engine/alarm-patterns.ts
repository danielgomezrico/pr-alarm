import type { FixedId } from "./alarm-rules.ts";

export const SECRETS =
	/\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{36,}\b|\bgithub_pat_\w{60,}\b|\bsk-(?:ant|proj)-[\w-]{20,}|\b[rs]k_live_[A-Za-z0-9]{16,}\b|\bAIza[\w-]{35}\b|\bxox[abprs]-[\w-]{10,}|\bglpat-[\w-]{20}\b|\bnpm_[A-Za-z0-9]{36}\b|-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/;

interface PatternRule {
	id: FixedId;
	pattern: RegExp;
}

export const RISKY_ROWS: readonly PatternRule[] = [
	{
		id: "destructive-sql",
		pattern:
			/\bDROP\s+(TABLE|COLUMN|DATABASE|SCHEMA)\b|\bTRUNCATE\s+(TABLE\s+)?["'`]?\w+["'`]?\s*(;|["'`]|$)|\bDELETE\s+FROM\s+["'`]?[\w.]+["'`]?\s*(;|["'`)]|$)/i,
	},
	{
		id: "security-disabled",
		pattern:
			/rejectUnauthorized['"]?\s*[:=]\s*false|NODE_TLS_REJECT_UNAUTHORIZED|verify\s*=\s*False|InsecureSkipVerify\s*:\s*true|VERIFY_NONE|:verify_none|csrf_exempt|csrf\(\)\s*\.disable|skip_before_action\s+:(verify|authenticate)|Access-Control-Allow-Origin['"]?\s*[,:]\s*['"]?\*|StrictHostKeyChecking[ =]no|--no-verify\b|\bchmod\s+(-R\s+)?0?777\b|usesCleartextTraffic="true"|NSAllowsArbitraryLoads|badCertificateCallback|^\s*(-\s*)?pull_request_target\s*(:|$)|\bon:.*\bpull_request_target\b|permissions:\s*write-all|allow\s+(read|write)[^;]*:\s*if\s+true|\bnosec\b|unsafe-eval/,
	},
	{
		id: "security-disabled",
		pattern:
			/CURLOPT_SSL_VERIFY(PEER|HOST)\s*(,|=>)\s*(false|0)\b|danger_accept_invalid_(certs|hostnames)\(true|DangerousAcceptAnyServerCertificateValidator|-SkipCertificateCheck\b|--no-check-certificate\b|\bcurl\s(.*\s)?(-k|--insecure)\s|\bssl_verify\s*=\s*(false|"?no)\b|verify_hostname\s*=>\s*0|ALLOW_ALL_HOSTNAME_VERIFIER|NoopHostnameVerifier|ssl_verifypeer\s*=\s*(FALSE|0)\b/,
	},
	{
		id: "permissions",
		pattern:
			/<uses-permission|android:exported="true"|<key>(NS\w+UsageDescription|com\.apple\.security\.[\w.-]+)|"(host_permissions|optional_permissions)"/,
	},
	{
		id: "code-injection",
		pattern:
			/(^|[^\w.])eval\(|new Function\(|dangerouslySetInnerHTML|\.(inner|outer)HTML\s*\+?=|v-html=|shell\s*=\s*True|os\.system\(|["'](node:)?child_process["']|\bexecSync\(|Runtime\.getRuntime\(\)(\.exec\b|\s*$)|pickle\.loads?\(|yaml\.load\((?!.*Safe)|\b(SELECT|INSERT INTO|UPDATE|DELETE FROM)\b.{0,200}(\$\{|"\s*\+\s*\w|%s?"\s*%)/,
	},
	{
		id: "code-injection",
		pattern:
			/\{@html\b|\bset:html=|bypassSecurityTrust|\b(shell_exec|passthru|proc_open|popen|unserialize)\s*\(|\b(loadstring|os\.execute|io\.popen)\s*\(|(^|[^\w.:>])system\s*\(\s*["'$\w]|\bCode\.eval_(string|quoted)|\bos:cmd\(|\beval\(parse\(|\b(Invoke-Expression|iex)\s+["'$(&]|\bexec\.Command(Context)?\(|\bCommand::new\(|\bnew ProcessBuilder\(|\bProcess\.(Start|run)\(|\bexec(Shell)?Cmd(Ex)?\(|\.delegatecall\(|\bselfdestruct\(/,
	},
	{
		id: "error-handling",
		pattern: /\bcatch\s*(\([^)]*\))?\s*\{\s*\}|\bexcept\b[^:]*:\s*pass\b|\brescue\s+nil\b|\bcatch\s*\{\s*\}/,
	},
	{
		id: "concurrency",
		pattern:
			/\b(Mutex|RwLock|Semaphore|ReentrantLock|CountDownLatch|AtomicInteger|AtomicBoolean|AtomicLong|AtomicReference|SharedArrayBuffer|threading\.\w+|multiprocessing|Isolate\.spawn|runInTransaction|BEGIN TRANSACTION|FOR UPDATE)\b|\bsynchronized\s*[({]|\bgo func\b|\.\$?transaction\(|\bnew (Thread|Worker)\(|\bpthread_\w+\s*\(|\bstd::(j?thread|atomic|mutex|scoped_lock|lock_guard|unique_lock)\b|\bInterlocked\.|\bSemaphoreSlim\b|\b(NSLock|NSRecursiveLock|os_unfair_lock|DispatchSemaphore)\b|\bThread\.new\b|\b(thread|tokio)::spawn\(|\blockForUpdate\(|\bsync\.(WaitGroup|Once)\b|\.\$?transaction(!?\s+do\b|\s*\{)|\bRepo\.transact(ion)?\(/,
	},
	{
		id: "suppression",
		pattern:
			/@ts-(ignore|expect-error|nocheck)|eslint-disable|biome-ignore|#\s*type:\s*ignore|\bnoqa\b|@SuppressWarnings|@Suppress\(|\/\/\s*ignore(_for_file)?:|nolint\b|NOLINT|NOSONAR|rubocop:disable|swiftlint:disable|shellcheck disable=|pyright:\s*ignore|pylint:\s*disable|@?phpstan-ignore|@psalm-suppress|#pragma warning disable|\[SuppressMessage\(|luacheck:\s*ignore|credo:disable|#!?\[allow\(|clj-kondo\/ignore/,
	},
];

export const ACCESS_CHECK =
	/\b(is_?authenticated|is_?authorized|authenticate|authorize|requires?_?(auth|login|admin|owner|role|permission)\w*|(has|check|verify)_?(permission|access|role|token|signature)s?|login_required|permission_classes|preauthorize|rolesallowed|allowanonymous)\b/i;
export const CATCH = /\bcatch\b\s*[({]|\.catch\(|\bexcept\b.*:|\brescue\b|\bif err != nil\b|\bon \w+ catch\b/;
export const ASSERTION =
	/\b(expect(_[a-z_]+)?|assert\w*!?|refute\w*|should|verify|require\.\w+|XCT(Assert\w*|Unwrap|Fail)|(EXPECT|ASSERT)_[A-Z_]+|REQUIRE\w*|CHECK\w*|Assert|doAssert\w*|is_deeply|cmp_ok)\s*[.(]|\b(assert|refute|doAssert|Should)\s|\bshould(Be|Not|Throw|Equal)\w*\b|\.(must|wont)_\w+|\b(Assert|Should)-\w+|@test(_throws)?\s|\(is\s+\(|\bt\.(Error|Fatal)f?\(/;
export const SKIPPED_TEST =
	/\b(it|test|describe|context)\.(only|todo)\b|\b(it|test|describe|context)\.skip\b(?!\(\s*[!\w])|(^|[^\w.])(xit|xdescribe|fit|fdescribe)\(|@(Ignore|Disabled|Skip)\b|\bt\.Skip\(|pytest\.mark\.(skip|xfail)\b|@unittest\.skip\b|\bskip:\s*(true|['"])|#\[ignore\b|\[(Fact|Theory)\(Skip\b|\[Ignore\b|@tag :skip\b|\bmarkTestSkipped\(|\bGTEST_SKIP\(|\bDISABLED_\w+|@test_(skip|broken)\b|\bthrow XCTSkip\(|\.disabled\(/;
export const INSTALL_SCRIPT = /^\s*"(preinstall|install|postinstall|prepare)"\s*:/;
export const OPAQUE_BINARY =
	/\.(jar|war|aar|so(\.\d+)*|dylib|dll|exe|bin|wasm|a|o|lib|rlib|class|pyc|pyd|node|mex\w+|beam|phar|whl|egg|nupkg|gem|crate|zip|tar|t?gz|bz2|xz|7z|rar|apk|ipa|msi|dmg|pkg|deb|rpm)$/i;
export const LOCKFILE =
	/(^|\/)([^/]*(-lock|\.lock)(\.(json|ya?ml))?|bun\.lockb?|go\.sum|npm-shrinkwrap\.json|Package\.resolved|Cartfile\.resolved|gradle\.lockfile)$/;
export const ENTRYPOINT =
	/^((packages|libs|crates|modules)\/[^/]+\/)?(src\/|lib\/)?(index|mod|lib|public[-_]?api)\.([cm]?[jt]sx?|rs)$/;
export const API_DUMP = /(^|\/)api\/.+(?<!\.klib)\.api$/;
export const NET_NEW: ReadonlySet<FixedId> = new Set(["error-handling", "suppression"]);
