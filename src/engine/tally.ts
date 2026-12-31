import { BUCKETS, type Bucket, type Count, type FileReport, type FileView, type Noise } from "./types.ts";

export interface Tally {
	files: FileReport[];
	buckets: Record<Bucket, Count>;
	effective: Count;
	noise: Record<Noise, number>;
}

const noCount = (): Count => ({ added: 0, deleted: 0 });

const emptyBuckets = (): Record<Bucket, Count> =>
	Object.fromEntries(BUCKETS.map((bucket) => [bucket, noCount()])) as Record<Bucket, Count>;

export function tally(views: readonly FileView[]): Tally {
	const sum: Tally = {
		files: [],
		buckets: emptyBuckets(),
		effective: noCount(),
		noise: { moved: 0, whitespace: 0, comment: 0 },
	};
	for (const view of views) sum.files.push(tallyFile(view, sum));
	return sum;
}

function tallyFile({ bucket, file, hunks }: FileView, sum: Tally): FileReport {
	const counts = noCount();
	let effective = 0;
	for (const line of hunks.flat()) {
		const side = line.kind === "add" ? "added" : "deleted";
		counts[side]++;
		sum.buckets[line.bucket][side]++;
		if (line.bucket !== "production") continue;
		if (line.noise) sum.noise[line.noise]++;
		else {
			sum.effective[side]++;
			effective++;
		}
	}
	return { path: file.path, status: file.status, bucket, counts, effective };
}
