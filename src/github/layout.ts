import type { PageFacts } from "../core/pull-page.ts";
import type { PullRequest } from "../core/pull-request.ts";

export interface Layout {
	facts(payload: unknown, pr: PullRequest): PageFacts;
	header: string;
	files: string;
	fileSelectors(path: string, digest: string): string[];
}

const field = (value: unknown, key: string): unknown =>
	typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;

const textAt = (value: unknown, key: string): string | null => {
	const text = field(value, key);
	return typeof text === "string" ? text : null;
};

const quote = (text: string) => `"${text.replace(/["\\]/g, "\\$&")}"`;

function changesFacts(changes: unknown, pr: PullRequest): PageFacts | undefined {
	const comparison = field(changes, "comparison");
	const isWhole = !field(comparison, "selectedRange");
	if (field(field(changes, "pullRequest"), "number") !== pr.number || !isWhole) return;
	const files = field(changes, "diffSummaries");
	return {
		head: textAt(field(comparison, "fullDiff"), "headOid"),
		expectedFiles: Array.isArray(files) ? files.length : 0,
	};
}

const react: Layout = {
	facts(payload, pr) {
		const overview = field(field(payload, "pullRequestsLayoutRoute"), "pullRequest");
		const head = field(overview, "number") === pr.number ? textAt(overview, "headSha") : null;
		const changes = changesFacts(field(payload, "pullRequestsChangesRoute"), pr);
		return { head: changes?.head ?? head, expectedFiles: changes?.expectedFiles ?? 0 };
	},
	header: '[data-component="PageHeader.Description"]',
	files: '[data-testid="progressive-diffs-list"]',
	fileSelectors: (path, digest) => [
		`[data-testid="progressive-diffs-list"] > :has(> #diff-${digest})`,
		`[role="treeitem"][id=${quote(path)}]`,
	],
};

const classic: Layout = {
	facts: () => ({ head: null, expectedFiles: 0 }),
	header: ".gh-header-meta",
	files: ".js-diff-progressive-container",
	fileSelectors: (_path, digest) => [`#diff-${digest}`, `#file-tree-item-diff-${digest}`],
};

export const LAYOUTS: readonly Layout[] = [react, classic];
