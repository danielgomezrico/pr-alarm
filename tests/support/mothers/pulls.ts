import type { PullRequest } from "../../../src/core/pull-request.ts";
import type { ReportRequest } from "../../../src/core/report.ts";
import { type Gen, gen } from "../property.ts";

export const aPull = (over: Partial<PullRequest> = {}): PullRequest => ({ owner: "o", repo: "r", number: 7, ...over });

export const aRequest = (over: Partial<ReportRequest> = {}): ReportRequest => ({
	pr: aPull(),
	head: "abc",
	expectedFiles: 0,
	...over,
});

const owners = gen.word(/^[a-z][a-z0-9-]{0,12}$/);
export const pulls = gen.object({
	owner: gen.map(owners, (name) => `x-${name}`),
	repo: gen.word(/^[\w.-]{0,12}[a-z]$/),
	number: gen.int(1, 999_999),
});
export const requests: Gen<ReportRequest> = gen.object({
	pr: pulls,
	head: gen.maybe(gen.word(/^[0-9a-f]{40}$/)),
	expectedFiles: gen.int(0, 3000),
	refresh: gen.flag(),
});
