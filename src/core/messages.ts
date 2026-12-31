import type { Page } from "./pages.ts";
import type { PullRequest } from "./pull-request.ts";
import type { ReportRequest } from "./report.ts";

export type Message =
	{ type: "report"; request: ReportRequest } | { type: "prefetch"; pr: PullRequest } | { type: "go"; page: Page };

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === "object" && value !== null;
const isText = (value: unknown): value is string => typeof value === "string";
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

function readPullRequest(value: unknown): PullRequest | undefined {
	if (!isObject(value)) return;
	const { owner, repo, number } = value;
	return isText(owner) && isText(repo) && isCount(number) ? { owner, repo, number } : undefined;
}

function readRequest(value: unknown): ReportRequest | undefined {
	if (!isObject(value)) return;
	const { head, expectedFiles, refresh } = value;
	const pr = readPullRequest(value.pr);
	if (!pr || !(head === null || isText(head)) || !isCount(expectedFiles)) return;
	return { pr, head, expectedFiles, refresh: refresh === true };
}

const readPage = (value: unknown): Page | undefined =>
	isObject(value) && value.name === "settings" && isText(value.repo)
		? { name: value.name, repo: value.repo }
		: undefined;

export function readMessage(value: unknown): Message | undefined {
	if (!isObject(value)) return;
	const request = value.type === "report" ? readRequest(value.request) : undefined;
	if (request) return { type: "report", request };
	const pr = value.type === "prefetch" ? readPullRequest(value.pr) : undefined;
	if (pr) return { type: "prefetch", pr };
	const page = value.type === "go" ? readPage(value.page) : undefined;
	return page && { type: "go", page };
}
