import type { Monitoring } from "../core/monitoring.ts";
import type { Router } from "../core/pages.ts";
import type { PullPage } from "../core/pull-page.ts";
import { type PullRequest, pullRequestKey, repoName } from "../core/pull-request.ts";
import type { Report, Reports } from "../core/report.ts";
import { same } from "../core/same.ts";
import type { Badge } from "./widget.ts";

export interface PageDeps {
	makeBadge(): Badge;
	monitoring: Pick<Monitoring, "watch">;
	page: PullPage;
	reports: Reports;
	router: Router;
}

interface Visit {
	pr: PullRequest;
	badge: Badge;
	report: Report | null;
}

export class PageController {
	private visit: Visit | null = null;
	private showedFiles = false;
	private isProductionOnly = false;
	private run = 0;
	private readonly deps: PageDeps;

	constructor(deps: PageDeps) {
		this.deps = deps;
	}

	sync(): void {
		const pr = this.deps.page.pullRequest();
		if (!pr) {
			this.reset();
			return;
		}
		if (!this.visit || pullRequestKey(this.visit.pr) !== pullRequestKey(pr)) {
			this.reset();
			this.visit = { pr, badge: this.deps.makeBadge(), report: null };
			this.reload();
		}
		if (this.visit) this.deps.page.attach(this.visit.badge.host);
		this.followFiles();
	}

	reload(isRefresh = false): void {
		this.deps.monitoring.watch("page.load", this.load(isRefresh));
	}

	reset(): void {
		this.run++;
		this.visit?.badge.host.remove();
		this.visit = null;
		this.showedFiles = false;
		this.showAllFiles();
	}

	private async load(refresh: boolean): Promise<void> {
		const { visit } = this;
		if (!visit) return;
		const run = ++this.run;
		if (refresh) visit.badge.showLoading();
		const { pr } = visit;
		const report = await this.deps.reports.report({ pr, ...this.deps.page.facts(pr), refresh });
		if (run !== this.run) return;
		if (!report) {
			this.reset();
			return;
		}
		if (!refresh && same(report, visit.report)) return;
		visit.report = report;
		this.showAllFiles();
		this.render();
	}

	private followFiles(): void {
		const showsFiles = this.deps.page.showsFiles();
		if (showsFiles === this.showedFiles) return;
		this.showedFiles = showsFiles;
		this.showAllFiles();
		this.render();
	}

	private showAllFiles(): void {
		this.isProductionOnly = false;
		this.deps.page.showAllFiles();
	}

	private async filter(report: Report, isOn: boolean): Promise<void> {
		this.isProductionOnly = isOn;
		if (isOn) await this.deps.page.showProductionOnly(report);
		if (!this.isProductionOnly) this.deps.page.showAllFiles();
	}

	private render(): void {
		const { monitoring, page, router } = this.deps;
		if (!this.visit?.report) return;
		const { pr, badge, report } = this.visit;
		const shown = badge.show(report, {
			retry: () => this.reload(true),
			openSettings: () => monitoring.watch("message.send", router.go({ name: "settings", repo: repoName(pr) })),
			addressOf: (evidence) => page.addressOf(pr, evidence),
			...(this.showedFiles && {
				setProductionOnly: (isOn: boolean) => monitoring.watch("page.filter", this.filter(report, isOn)),
			}),
		});
		monitoring.watch("page.show", shown);
	}
}
