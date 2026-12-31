import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const MOST_BYTES = 1e8;
const TIMEOUT_MS = 30_000;

export interface Merged {
	number: number;
	title: string;
	body: string;
	changedFiles: number;
	mergedAt: string;
	author: { __typename: string } | null;
}

const FIELDS = "number title body changedFiles mergedAt author{__typename}";

async function gh(...args: string[]): Promise<string> {
	const { stdout } = await run("gh", ["api", ...args], { maxBuffer: MOST_BYTES, timeout: TIMEOUT_MS });
	return stdout;
}

async function graphql<Data>(query: string): Promise<Data> {
	return (JSON.parse(await gh("graphql", "-f", `query=${query}`)) as { data: Data }).data;
}

const repository = (repo: string) => {
	const [owner, name] = repo.split("/");
	return `repository(owner:${JSON.stringify(owner)},name:${JSON.stringify(name)})`;
};

export async function search(words: string, first: number): Promise<Merged[]> {
	const query = `{search(query:${JSON.stringify(words)},type:ISSUE,first:${first}){nodes{... on PullRequest{${FIELDS}}}}}`;
	return (await graphql<{ search: { nodes: Merged[] } }>(query)).search.nodes;
}

export async function newestMerged(repo: string, first: number): Promise<Merged[]> {
	const list = `pullRequests(states:MERGED,first:${first},orderBy:{field:CREATED_AT,direction:DESC}){nodes{${FIELDS}}}`;
	const data = await graphql<{ repository: { pullRequests: { nodes: Merged[] } } }>(`{${repository(repo)}{${list}}}`);
	return data.repository.pullRequests.nodes;
}

export async function byNumber(repo: string, numbers: readonly number[]): Promise<Merged[]> {
	if (!numbers.length) return [];
	const each = numbers.map((number) => `p${number}:pullRequest(number:${number}){${FIELDS}}`).join(" ");
	return Object.values(
		(await graphql<{ repository: Record<string, Merged> }>(`{${repository(repo)}{${each}}}`)).repository,
	);
}

export async function diffOf(repo: string, number: number): Promise<string> {
	const diff = await gh(`repos/${repo}/pulls/${number}`, "-H", "Accept: application/vnd.github.diff");
	if (!diff.startsWith("diff --git")) throw new Error("the answer is no diff");
	return diff;
}
