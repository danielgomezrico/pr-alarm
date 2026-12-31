import type { PageFacts } from "../core/pull-page.ts";
import type { PullRequest } from "../core/pull-request.ts";
import { reactFacts } from "./page-facts.ts";

export interface Layout {
	facts(payload: unknown, pr: PullRequest): PageFacts;
	header: string;
	files: string;
	fileSelectors(path: string, digest: string): string[];
}

const quote = (text: string) => `"${text.replace(/["\\]/g, "\\$&")}"`;

const react: Layout = {
	facts: reactFacts,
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
