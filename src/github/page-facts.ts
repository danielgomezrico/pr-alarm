import type { PageFacts } from "../core/pull-page.ts";
import type { PullRequest } from "../core/pull-request.ts";

const field = (value: unknown, key: string): unknown =>
	typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;

const textAt = (value: unknown, key: string): string | null => {
	const text = field(value, key);
	return typeof text === "string" ? text : null;
};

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

export function reactFacts(payload: unknown, pr: PullRequest): PageFacts {
	const overview = field(field(payload, "pullRequestsLayoutRoute"), "pullRequest");
	const head = field(overview, "number") === pr.number ? textAt(overview, "headSha") : null;
	const changes = changesFacts(field(payload, "pullRequestsChangesRoute"), pr);
	return { head: changes?.head ?? head, expectedFiles: changes?.expectedFiles ?? 0 };
}
