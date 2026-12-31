import { type Choice, choicesFor } from "./choose.ts";
import { diffOf } from "./github.ts";
import { type Sample, Shelf, setNamed } from "./shelf.ts";

const PARALLEL = { reverts: 6, languages: 16, holdout: 16 };

const set = setNamed(process.argv[2]);
const shelf = new Shelf(set);
let failures = 0;

async function each<Item>(items: readonly Item[], nameOf: (item: Item) => string, work: (item: Item) => Promise<void>) {
	const queue = [...items];
	const worker = async () => {
		for (let item = queue.shift(); item !== undefined; item = queue.shift())
			try {
				await work(item);
			} catch (error) {
				failures++;
				console.error(`${nameOf(item)}: ${String(error).slice(0, 160)}`);
			}
	};
	await Promise.all(Array.from({ length: PARALLEL[set] }, worker));
}

const samples: Sample[] = [];
await each(
	choicesFor(set),
	({ repo }: Choice) => repo,
	async ({ choose }) => {
		samples.push(...(await choose()));
	},
);
const orderOf = ({ language = "", repo, number }: Sample) => `${language} ${repo} ${number}`;
samples.sort((a, b) => orderOf(a).localeCompare(orderOf(b)));
shelf.keepList(samples);

await each(
	samples.filter((sample) => !shelf.has(sample)),
	({ repo, number }) => `${repo}#${number}`,
	async (sample) => shelf.keepDiff(sample, await diffOf(sample.repo, sample.number)),
);
console.log(
	`${samples.length} pull requests of ${new Set(samples.map(({ repo }) => repo)).size} repositories; ${failures} failures`,
);
