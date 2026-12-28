/** Downloads reverted and ordinary merged PR diffs into .calibration/ (needs `gh` signed in). */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";

const run = promisify(execFile);
const DIR = ".calibration";
const REPOS =
	process.argv[2]?.split(",") ??
	"microsoft/vscode,vercel/next.js,grafana/grafana,getsentry/sentry,home-assistant/core,elastic/kibana,kubernetes/kubernetes,facebook/react,angular/angular,dotnet/runtime".split(
		",",
	);
const PER_REPO = Number(process.argv[3] ?? 20);

interface Pr {
	number: number;
	title: string;
	body: string;
	changedFiles: number;
	mergedAt: string;
	author: { login: string } | null;
}
export interface Sample {
	repo: string;
	number: number;
	title: string;
	reverted: boolean;
	changedFiles: number;
}

async function search(q: string, first: number): Promise<Pr[]> {
	const query = `query($q:String!,$n:Int!){search(query:$q,type:ISSUE,first:$n){nodes{... on PullRequest{number title body changedFiles mergedAt author{login}}}}}`;
	const { stdout } = await run(
		"gh",
		[
			"api",
			"graphql",
			"-f",
			`query=${query}`,
			"-f",
			`q=${q}`,
			"-F",
			`n=${first}`,
		],
		{ maxBuffer: 5e7 },
	);
	return JSON.parse(stdout).data.search.nodes;
}

async function sampleRepo(repo: string): Promise<Sample[]> {
	const base = `repo:${repo} is:pr is:merged`;
	const reverts = await search(
		`${base} "Reverts" in:body Revert in:title sort:created-desc`,
		60,
	);
	const ids = new Set<number>();
	for (const r of reverts) {
		if (!/^revert/i.test(r.title)) continue;
		const m = new RegExp(`reverts\\s+(?:${repo})?#(\\d+)`, "i").exec(r.body);
		if (m) ids.add(Number(m[1]));
	}
	const wanted = [...ids].slice(0, PER_REPO);
	const aliases = wanted
		.map(
			(n) =>
				`p${n}:pullRequest(number:${n}){number title changedFiles mergedAt}`,
		)
		.join(" ");
	const [owner, name] = repo.split("/");
	const bad: Pr[] = wanted.length
		? Object.values(
				JSON.parse(
					(
						await run("gh", [
							"api",
							"graphql",
							"-f",
							`query={repository(owner:"${owner}",name:"${name}"){${aliases}}}`,
						])
					).stdout,
				).data.repository,
			)
		: [];
	const dates = bad
		.map((p) => p.mergedAt)
		.filter(Boolean)
		.sort();
	const normal = (
		await search(
			`${base} merged:${dates[0]?.slice(0, 10)}..${dates.at(-1)?.slice(0, 10)}`,
			100,
		)
	).filter((p) => !ids.has(p.number) && !/revert/i.test(p.title));
	const stride = Math.max(1, Math.floor(normal.length / PER_REPO));
	const control = normal.filter((_, i) => i % stride === 0).slice(0, PER_REPO);
	const toSample = (p: Pr, reverted: boolean): Sample => ({
		repo,
		number: p.number,
		title: p.title,
		reverted,
		changedFiles: p.changedFiles,
	});
	return [
		...bad.map((p) => toSample(p, true)),
		...control.map((p) => toSample(p, false)),
	];
}

export const fileFor = (s: Sample) =>
	`${DIR}/${s.repo.replace("/", "_")}_${s.number}.diff`;

mkdirSync(DIR, { recursive: true });
const found = await Promise.all(
	REPOS.map((r) =>
		sampleRepo(r).catch((e) => {
			console.error(`${r}: ${String(e).slice(0, 200)}`);
			return [];
		}),
	),
);
const samples = found.flat();
writeFileSync(`${DIR}/samples.json`, JSON.stringify(samples, null, 1));

const queue = samples.filter((s) => !existsSync(fileFor(s)));
let failed = 0;
await Promise.all(
	Array.from({ length: 6 }, async () => {
		for (let s = queue.pop(); s; s = queue.pop()) {
			// The API, not the web .diff: that host starts returning 429 after a few dozen requests.
			const diff = await run(
				"gh",
				[
					"api",
					`repos/${s.repo}/pulls/${s.number}`,
					"-H",
					"Accept: application/vnd.github.diff",
				],
				{ maxBuffer: 1e8, timeout: 20_000 },
			).catch(() => null);
			if (diff?.stdout.startsWith("diff --git"))
				writeFileSync(fileFor(s), diff.stdout);
			else failed++;
		}
	}),
);
console.log(
	REPOS.map(
		(r, i) =>
			`${r}: ${found[i]?.filter((s) => s.reverted).length} reverted, ${found[i]?.filter((s) => !s.reverted).length} normal`,
	).join("\n"),
	`\nfailed downloads: ${failed}`,
);
