import type { Http, HttpAnswer } from "./http.ts";
import type { Failure, Monitoring } from "./monitoring.ts";
import { type PullRequest, repoName } from "./pull-request.ts";

export type DiffResult = { ok: true; diff: string } | { ok: false; throttled: boolean; reason: string };

export interface DiffSource {
	load(pr: PullRequest): Promise<DiffResult>;
}

const UNREACHABLE = "GitHub could not be reached";
const THROTTLED = 429;
const REASONS: Record<number, string> = {
	[THROTTLED]: "GitHub is limiting requests for now",
	404: "GitHub says this diff does not exist or you cannot see it",
};

export class GitHubDiffs implements DiffSource {
	private readonly http: Http;
	private readonly monitoring: Pick<Monitoring, "failed">;

	constructor(deps: { http: Http; monitoring: Pick<Monitoring, "failed"> }) {
		this.http = deps.http;
		this.monitoring = deps.monitoring;
	}

	async load(pr: PullRequest): Promise<DiffResult> {
		const web = await this.ask("diff.web", `https://github.com/${repoName(pr)}/pull/${pr.number}.diff`);
		if (web?.status === 200) return { ok: true, diff: web.body };
		const spare = await this.ask("diff.spare", `https://api.github.com/repos/${repoName(pr)}/pulls/${pr.number}`, {
			Accept: "application/vnd.github.diff",
		});
		if (spare?.status === 200) return { ok: true, diff: spare.body };
		return {
			ok: false,
			throttled: web?.status === THROTTLED,
			reason: web ? (REASONS[web.status] ?? `GitHub answered with error ${web.status}`) : UNREACHABLE,
		};
	}

	private async ask(step: Failure, url: string, headers?: Record<string, string>): Promise<HttpAnswer | undefined> {
		try {
			return await this.http.get(url, headers);
		} catch (error) {
			this.monitoring.failed(step, error);
			return;
		}
	}
}
