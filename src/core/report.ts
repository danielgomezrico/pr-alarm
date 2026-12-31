import { BUCKETS, type Bucket, type Report } from "../engine/types.ts";
import type { PullRequest } from "./pull-request.ts";

export type { Alarm, Bucket, Evidence, Report } from "../engine/types.ts";

export interface ReportRequest {
	pr: PullRequest;
	head: string | null;
	expectedFiles: number;
	refresh?: boolean;
}

export interface Reports {
	report(request: ReportRequest): Promise<Report | null>;
	prefetch(pr: PullRequest): Promise<void>;
}

export interface KeptReport {
	head: string | null;
	settings: string;
	at: number;
	report: Report;
}

export interface ReportStore {
	get(key: string): Promise<KeptReport | undefined>;
	set(key: string, kept: KeptReport): Promise<void>;
}

const linesOf = ({ added, deleted }: { added: number; deleted: number }) => added + deleted;

export const productionLines = ({ effective }: Report): number => linesOf(effective);

export const linesByBucket = ({ buckets }: Report): [Bucket, number][] =>
	BUCKETS.map((bucket): [Bucket, number] => [bucket, linesOf(buckets[bucket])]).filter(([, lines]) => lines > 0);

export const changedLines = (report: Report): number =>
	linesByBucket(report).reduce((sum, [, lines]) => sum + lines, 0);

export const filesOutsideProduction = ({ files }: Report): string[] =>
	files.filter(({ bucket }) => bucket !== "production").map(({ path }) => path);
