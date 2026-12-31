import { createHash } from "node:crypto";
import { added, fileDiff } from "../../support/mothers/diffs.ts";
import { PULLS, type PullName } from "./pulls.ts";

export const digestOf = (path: string) => createHash("sha256").update(path).digest("hex");

const DIFFS: Record<PullName, string> = {
	small: fileDiff("package-lock.json", added(40, "line")) + fileDiff("source/x.tsx", added(8)),
	risky: fileDiff("src/auth/login.ts", added(3)),
	scored: fileDiff("src/build.ts", added(450)),
	documented: fileDiff("docs/guide.md", added(30, "line")),
	huge: fileDiff("src/a.ts", added(3)),
};

const filesOf = (diff: string) => [...diff.matchAll(/^diff --git a\/\S+ b\/(\S+)$/gm)].map(([, path]) => path ?? "");

const classicPage = (content: string) => `<!doctype html><title>Pull request</title><body>
<div class="gh-header-meta"><span>octocat merged 1 commit into main from a-branch</span></div>${content}</body>`;

function classicFiles(paths: string[]): string {
	const tree = paths.map((path) => `<li id="file-tree-item-diff-${digestOf(path)}">${path}</li>`).join("");
	const cards = paths.map((path) => `<div id="diff-${digestOf(path)}">${path}</div>`).join("");
	return `<ul>${tree}</ul><div class="js-diff-progressive-container">${cards}</div>`;
}

export function newLayoutPage(number: number, paths: string[]): string {
	const tree = paths.map((path) => `<li role="treeitem" id="${path}">${path}</li>`).join("");
	const cards = paths.map((path) => `<div><div role="region" id="diff-${digestOf(path)}">${path}</div></div>`).join("");
	const payload = {
		pullRequestsChangesRoute: {
			pullRequest: { number },
			comparison: { fullDiff: { headOid: "e814d384a3b75caa596ce508a90418d91fbb7f83" }, selectedRange: null },
			diffSummaries: paths.map(() => ({})),
		},
	};
	return `<!doctype html><title>Changes</title><body>
<div id="slot" data-component="PageHeader.Description" style="display:flex;flex-direction:column"></div>
<ul>${tree}</ul><div data-testid="progressive-diffs-list">${cards}</div>
<script type="application/json" data-target="react-app.embeddedData">${JSON.stringify({ payload })}</script></body>`;
}

export interface Answer {
	contentType: string;
	body: string;
}

export function answerOf(address: string): Answer | undefined {
	const { hostname, pathname } = new URL(address);
	const asked = /^\/([^/]+\/[^/]+)\/pull\/(\d+)(\.diff|\/files|)$/.exec(pathname);
	if (hostname !== "github.com" || !asked) return;
	const names = Object.keys(PULLS) as PullName[];
	const name = names.find((key) => PULLS[key].repo === asked[1] && PULLS[key].number === Number(asked[2]));
	if (!name) return;
	const diff = DIFFS[name];
	if (asked[3] === ".diff") return { contentType: "text/plain", body: diff };
	return { contentType: "text/html", body: classicPage(asked[3] ? classicFiles(filesOf(diff)) : "") };
}
