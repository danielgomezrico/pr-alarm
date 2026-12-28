export interface PullRequest {
	owner: string;
	repo: string;
	number: number;
}

const RESERVED = new Set([
	"orgs",
	"settings",
	"marketplace",
	"topics",
	"sponsors",
]);

export function pullRequestFrom(url: string): PullRequest | null {
	const { hostname, pathname } = new URL(url, "https://github.com");
	const m = /^\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:\/|$)/.exec(pathname);
	if (hostname !== "github.com" || !m || RESERVED.has(m[1] ?? "")) return null;
	return { owner: m[1] ?? "", repo: m[2] ?? "", number: Number(m[3]) };
}

export const repoName = (pr: PullRequest) => `${pr.owner}/${pr.repo}`;
export const pullRequestKey = (pr: PullRequest) =>
	`${repoName(pr)}#${pr.number}`;
