import type { PullRequest } from "./pull-request.ts";

export type HttpGet = (
	url: string,
	headers?: Record<string, string>,
) => Promise<{ status: number; body: string }>;

export type DiffResult =
	| { ok: true; diff: string }
	| { ok: false; throttled: boolean; reason: string };

/** GitHub's web .diff has no file limit and uses the page's sign-in; the API is the spare when it throttles. */
export async function loadDiff(
	get: HttpGet,
	pr: PullRequest,
): Promise<DiffResult> {
	const path = `${pr.owner}/${pr.repo}`;
	let throttled = false;
	let reason: string;
	try {
		const web = await get(`https://github.com/${path}/pull/${pr.number}.diff`);
		if (web.status === 200) return { ok: true, diff: web.body };
		throttled = web.status === 429;
		reason = throttled
			? "GitHub is limiting requests for now"
			: web.status === 404
				? "GitHub says this diff does not exist or you cannot see it"
				: `GitHub answered with error ${web.status}`;
	} catch {
		reason = "GitHub could not be reached";
	}
	try {
		const api = await get(
			`https://api.github.com/repos/${path}/pulls/${pr.number}`,
			{ Accept: "application/vnd.github.diff" },
		);
		if (api.status === 200) return { ok: true, diff: api.body };
	} catch {
		// The first failure explains more than the spare's.
	}
	return { ok: false, throttled, reason };
}
