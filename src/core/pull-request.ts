export interface PullRequest {
	owner: string;
	repo: string;
	number: number;
}

const RESERVED = new Set(["orgs", "settings", "marketplace", "topics", "sponsors"]);

export function pullRequestFrom(url: string): PullRequest | null {
	const { hostname, pathname } = new URL(url, "https://github.com");
	const [, owner, repo, number] = /^\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)(?:\/|$)/.exec(pathname) ?? [];
	if (hostname !== "github.com" || !owner || !repo || RESERVED.has(owner)) return null;
	return { owner, repo, number: Number(number) };
}

export const repoName = (pr: PullRequest) => `${pr.owner}/${pr.repo}`;
export const pullRequestKey = (pr: PullRequest) => `${repoName(pr)}#${pr.number}`;
