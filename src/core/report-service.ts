import { analyze } from "../engine/analyze.ts";
import type { Report, Settings } from "../engine/types.ts";
import { type HttpGet, loadDiff } from "./diff-source.ts";
import { type PullRequest, pullRequestKey, repoName } from "./pull-request.ts";

export interface ReportRequest {
	pr: PullRequest;
	/** Head commit shown on the page, when the page reveals it. */
	head: string | null;
	/** Number of files the page lists, or 0 when unknown. */
	expectedFiles: number;
	refresh?: boolean;
}

export interface Entry {
	head: string | null;
	settings: string;
	at: number;
	report: Report;
}

export interface ReportStore {
	get(key: string): Promise<Entry | undefined>;
	set(key: string, entry: Entry): Promise<void>;
}

export interface ReportServiceDeps {
	get: HttpGet;
	store: ReportStore;
	settings(repo: string): Promise<Settings>;
	now(): number;
}

/** How long a report counts as current when the head commit is unknown. */
const FRESH_MS = 60_000;
const PREFETCH_PAUSE_MS = 10 * 60_000;

export class ReportService {
	private readonly running = new Map<string, Promise<Report>>();
	private prefetching = false;
	private pausedUntil = 0;
	private readonly deps: ReportServiceDeps;

	constructor(deps: ReportServiceDeps) {
		this.deps = deps;
	}

	async report(req: ReportRequest): Promise<Report> {
		const key = pullRequestKey(req.pr);
		const settings = await this.deps.settings(repoName(req.pr));
		const settingsKey = JSON.stringify(settings);
		if (!req.refresh) {
			const hit = await this.deps.store.get(key);
			if (hit && this.isCurrent(hit, req, settingsKey)) return hit.report;
		}
		const runKey = `${key}@${req.head}/${req.expectedFiles}/${settingsKey}`;
		let run = this.running.get(runKey);
		if (!run) {
			run = this.compute(key, req, settings, settingsKey).finally(() =>
				this.running.delete(runKey),
			);
			this.running.set(runKey, run);
		}
		return run;
	}

	/** Warms the cache for a link the user is pointing at. One at a time, and never while throttled. */
	async prefetch(pr: PullRequest): Promise<void> {
		if (this.prefetching || this.deps.now() < this.pausedUntil) return;
		if (await this.deps.store.get(pullRequestKey(pr))) return;
		if (this.prefetching) return;
		this.prefetching = true;
		try {
			await this.report({ pr, head: null, expectedFiles: 0 });
		} finally {
			this.prefetching = false;
		}
	}

	private isCurrent(e: Entry, req: ReportRequest, settings: string): boolean {
		if (e.settings !== settings) return false;
		if (e.report.files.length < req.expectedFiles) return false;
		if (req.head && e.head) return req.head === e.head;
		return this.deps.now() - e.at < FRESH_MS;
	}

	private async compute(
		key: string,
		req: ReportRequest,
		settings: Settings,
		settingsKey: string,
	): Promise<Report> {
		const loaded = await loadDiff(this.deps.get, req.pr);
		if (!loaded.ok) {
			if (loaded.throttled)
				this.pausedUntil = this.deps.now() + PREFETCH_PAUSE_MS;
			return { ...analyze("", settings), problem: loaded.reason };
		}
		const report = analyze(loaded.diff, settings, req.expectedFiles);
		if (!report.problem)
			await this.deps.store.set(key, {
				head: req.head,
				settings: settingsKey,
				at: this.deps.now(),
				report,
			});
		return report;
	}
}
