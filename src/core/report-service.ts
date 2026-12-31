import { analyze } from "../engine/analyze.ts";
import type { Report, Settings } from "../engine/types.ts";
import type { Clock } from "./clock.ts";
import type { DiffSource } from "./diff-source.ts";
import type { Monitoring } from "./monitoring.ts";
import { type PullRequest, pullRequestKey, repoName } from "./pull-request.ts";
import type { KeptReport, ReportRequest, ReportStore, Reports } from "./report.ts";
import { type SettingsStore, settingsFor } from "./settings.ts";

export interface ReportServiceDeps {
	clock: Clock;
	diffs: DiffSource;
	monitoring: Pick<Monitoring, "measured">;
	reportStore: ReportStore;
	settingsStore: Pick<SettingsStore, "read">;
}

const FRESH_MS = 60_000;
const PREFETCH_PAUSE_MS = 10 * 60_000;

export class ReportService implements Reports {
	private readonly running = new Map<string, Promise<Report>>();
	private prefetching = false;
	private pausedUntil = 0;
	private readonly deps: ReportServiceDeps;

	constructor(deps: ReportServiceDeps) {
		this.deps = deps;
	}

	async report(request: ReportRequest): Promise<Report> {
		const key = pullRequestKey(request.pr);
		const settings = settingsFor(await this.deps.settingsStore.read(), repoName(request.pr));
		const settingsKey = JSON.stringify(settings);
		if (!request.refresh) {
			const kept = await this.deps.reportStore.get(key);
			if (kept && this.isCurrent(kept, request, settingsKey)) return kept.report;
		}
		const runKey = `${key}@${request.head}/${request.expectedFiles}/${settingsKey}`;
		const running = this.running.get(runKey);
		if (running !== undefined) return running;
		const run = this.compute(key, request, settings, settingsKey).finally(() => this.running.delete(runKey));
		this.running.set(runKey, run);
		return run;
	}

	async prefetch(pr: PullRequest): Promise<void> {
		if (this.prefetching || this.deps.clock.now() < this.pausedUntil) return;
		this.prefetching = true;
		try {
			if (!(await this.deps.reportStore.get(pullRequestKey(pr))))
				await this.report({ pr, head: null, expectedFiles: 0 });
		} finally {
			this.prefetching = false;
		}
	}

	private isCurrent(kept: KeptReport, request: ReportRequest, settings: string): boolean {
		if (kept.settings !== settings) return false;
		if (kept.report.files.length < request.expectedFiles) return false;
		if (request.head && kept.head) return request.head === kept.head;
		return this.deps.clock.now() - kept.at < FRESH_MS;
	}

	private async compute(key: string, request: ReportRequest, settings: Settings, settingsKey: string): Promise<Report> {
		const { clock, diffs, monitoring, reportStore } = this.deps;
		const start = clock.now();
		const loaded = await diffs.load(request.pr);
		if (!loaded.ok) {
			if (loaded.throttled) this.pausedUntil = clock.now() + PREFETCH_PAUSE_MS;
			return { ...analyze("", settings), problem: loaded.reason };
		}
		const report = analyze(loaded.diff, settings, request.expectedFiles);
		const at = clock.now();
		monitoring.measured({ name: "report.ready", ms: at - start, files: report.files.length });
		if (!report.problem) await reportStore.set(key, { head: request.head, settings: settingsKey, at, report });
		return report;
	}
}
