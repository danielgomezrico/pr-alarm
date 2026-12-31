import { globToRegExp } from "./globs.ts";
import {
	AGENTS,
	ASSETS,
	BAZEL,
	CODEMOD,
	CONFIG,
	DEPENDENCIES,
	DOC_FILE,
	DOCS,
	EXAMPLES,
	GENERATED,
	INFRA,
	MAIN_SOURCES,
	PROMPTS,
	PROSE,
	REPO_BOTS,
	SCHEMA,
	SPEC_DOC,
	SPECS_DIR_CODE,
	SQL_CODE,
	TEST_CLASS,
	TESTS,
	THIRD_PARTY,
} from "./path-patterns.ts";
import type { Bucket, PathOverride } from "./types.ts";

type Question = (path: string) => boolean;

const like =
	(...patterns: RegExp[]): Question =>
	(path) =>
		patterns.some((pattern) => pattern.test(path));
const onGitHub: Question = (path) => path.startsWith(".github/");

const BEFORE_PROSE: readonly (readonly [Bucket, Question])[] = [
	["agents", like(AGENTS)],
	["tests", (path) => isWorkflow(path) && TESTS.test(path)],
	["infra", isWorkflow],
	["third-party", like(THIRD_PARTY)],
	["generated", like(GENERATED)],
];

const AFTER_PROSE: readonly (readonly [Bucket, Question])[] = [
	["tests", like(TESTS, SPECS_DIR_CODE)],
	["tests", (path) => TEST_CLASS.test(path) && !MAIN_SOURCES.test(path)],
	["examples", (path) => EXAMPLES.test(path) && !onGitHub(path)],
	["dependencies", like(DEPENDENCIES)],
	["docs", (path) => DOCS.test(path) && onGitHub(path)],
	["config", like(REPO_BOTS)],
	["infra", onGitHub],
	["production", like(SQL_CODE)],
	["schema", (path) => SCHEMA.test(path) && !CODEMOD.test(path)],
	["assets", like(ASSETS)],
	["infra", like(INFRA)],
	["docs", like(DOCS, DOC_FILE)],
	["config", like(CONFIG, BAZEL)],
];

function isWorkflow(path: string): boolean {
	return path.startsWith(".github/workflows/") && !PROSE.test(path);
}

export const isSideProject = (path: string): boolean => TESTS.test(path) || EXAMPLES.test(path);

function proseBucket(path: string): Bucket {
	if (TESTS.test(path) && !/(^|\/)specs?\//i.test(path)) return /(^|\/)README\.\w+$/.test(path) ? "docs" : "tests";
	if (PROMPTS.test(path)) return "production";
	return SPEC_DOC.test(path) ? "specs" : "docs";
}

const firstOf = (path: string, table: readonly (readonly [Bucket, Question])[]): Bucket | undefined =>
	table.find(([, asks]) => asks(path))?.[0];

function bucketByPath(path: string): Bucket {
	const early = firstOf(path, BEFORE_PROSE);
	if (early) return early;
	return PROSE.test(path) ? proseBucket(path) : (firstOf(path, AFTER_PROSE) ?? "production");
}

export function pathClassifier(overrides: readonly PathOverride[] = []): (path: string) => Bucket {
	const own = overrides.map(({ glob, bucket }) => ({ pattern: globToRegExp(glob), bucket }));
	return (path) => own.find(({ pattern }) => pattern.test(path))?.bucket ?? bucketByPath(path);
}
