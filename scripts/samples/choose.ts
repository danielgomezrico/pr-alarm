import { byNumber, type Merged, newestMerged, search } from "./github.ts";
import languages from "./languages.json" with { type: "json" };
import type { Sample, SetName } from "./shelf.ts";

const REVERT_REPOS = [
	"microsoft/vscode",
	"vercel/next.js",
	"grafana/grafana",
	"getsentry/sentry",
	"home-assistant/core",
	"elastic/kibana",
	"kubernetes/kubernetes",
	"facebook/react",
	"angular/angular",
	"dotnet/runtime",
];
const REVERTS_PER_REPO = 20;
const CANDIDATES = 40;
const MAX_FILES = 300;
const LANGUAGE_SETS = { languages: { perRepo: 6, skip: 0 }, holdout: { perRepo: 3, skip: 45 } };

export interface Choice {
	repo: string;
	choose(): Promise<Sample[]>;
}

function spreadOut<T>(items: readonly T[], count: number): T[] {
	const stride = Math.max(1, Math.floor(items.length / count));
	return items.filter((_, index) => index % stride === 0).slice(0, count);
}

const sampleOf = (repo: string, { number, title, changedFiles }: Merged, more: Partial<Sample>): Sample => ({
	repo,
	number,
	title,
	changedFiles,
	...more,
});

function revertedBy(repo: string, { title, body }: Merged): number[] {
	if (!/^revert/i.test(title)) return [];
	const number = new RegExp(`reverts\\s+(?:${repo})?#(\\d+)`, "i").exec(body)?.[1];
	return number ? [Number(number)] : [];
}

async function chooseReverts(repo: string): Promise<Sample[]> {
	const base = `repo:${repo} is:pr is:merged`;
	const reverts = await search(`${base} "Reverts" in:body Revert in:title sort:created-desc`, 60);
	const undone = new Set(reverts.flatMap((revert) => revertedBy(repo, revert)));
	const bad = await byNumber(repo, [...undone].slice(0, REVERTS_PER_REPO));
	const days = bad.flatMap(({ mergedAt }) => (mergedAt ? [mergedAt.slice(0, 10)] : [])).sort();
	const others = await search(`${base} merged:${days[0]}..${days.at(-1)}`, 100);
	const ordinary = others.filter(({ number, title }) => !undone.has(number) && !/revert/i.test(title));
	return [
		...bad.map((one) => sampleOf(repo, one, { reverted: true })),
		...spreadOut(ordinary, REVERTS_PER_REPO).map((one) => sampleOf(repo, one, { reverted: false })),
	];
}

async function chooseRecent(repo: string, language: string, set: keyof typeof LANGUAGE_SETS): Promise<Sample[]> {
	const { perRepo, skip } = LANGUAGE_SETS[set];
	const merged = (await newestMerged(repo, skip + CANDIDATES)).slice(skip);
	const byPeople = merged.filter(
		({ author, changedFiles }) => author?.__typename === "User" && changedFiles <= MAX_FILES,
	);
	if (!byPeople.length) throw new Error("no merged pull request by a person");
	return spreadOut(byPeople, perRepo).map((one) => sampleOf(repo, one, { language }));
}

export function choicesFor(set: SetName): Choice[] {
	if (set === "reverts") return REVERT_REPOS.map((repo) => ({ repo, choose: () => chooseReverts(repo) }));
	return Object.entries(languages).flatMap(([language, repos]) =>
		repos.map((repo) => ({ repo, choose: () => chooseRecent(repo, language, set) })),
	);
}
