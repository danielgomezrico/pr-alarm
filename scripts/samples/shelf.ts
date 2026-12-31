import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { analyze } from "../../src/engine/analyze.ts";
import type { Report } from "../../src/engine/types.ts";

export interface Sample {
	repo: string;
	number: number;
	title: string;
	changedFiles: number;
	reverted?: boolean;
	language?: string;
}

export interface Scored {
	sample: Sample;
	diff: string;
	report: Report;
}

const FOLDERS = { reverts: "", languages: "languages", holdout: "holdout" };
export type SetName = keyof typeof FOLDERS;

export function setNamed(name: string | undefined): SetName {
	if (!name || !Object.hasOwn(FOLDERS, name))
		throw new Error(`SET is one of ${Object.keys(FOLDERS).join(", ")}, not ${name}`);
	return name as SetName;
}

export class Shelf {
	private readonly folder: string;

	constructor(set: SetName, root = process.env.SAMPLES || ".calibration") {
		this.folder = join(root, FOLDERS[set]);
	}

	private diffPath = ({ repo, number }: Sample) => join(this.folder, `${repo.replace("/", "_")}_${number}.diff`);
	private listPath = () => join(this.folder, "samples.json");

	has = (sample: Sample): boolean => existsSync(this.diffPath(sample));

	keepList(samples: readonly Sample[]): void {
		mkdirSync(this.folder, { recursive: true });
		writeFileSync(this.listPath(), JSON.stringify(samples, null, 1));
	}

	keepDiff = (sample: Sample, diff: string): void => writeFileSync(this.diffPath(sample), diff);

	scored(): Scored[] {
		if (!existsSync(this.listPath())) throw new Error(`no samples in ${this.folder}: make samples_fetch SET=<set>`);
		const samples = JSON.parse(readFileSync(this.listPath(), "utf8")) as Sample[];
		return samples
			.filter(this.has)
			.map((sample) => ({ sample, diff: readFileSync(this.diffPath(sample), "utf8") }))
			.map(({ sample, diff }) => ({ sample, diff, report: analyze(diff) }));
	}
}
