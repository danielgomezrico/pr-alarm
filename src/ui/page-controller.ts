import {
	type PullRequest,
	pullRequestFrom,
	pullRequestKey,
} from "../core/pull-request.ts";
import type { ReportRequest } from "../core/report-service.ts";
import { same } from "../core/same.ts";
import type { Report } from "../engine/types.ts";
import { showAllFiles, showProductionOnly } from "../github/file-filter.ts";
import { layoutOf } from "../github/layout.ts";
import { Widget } from "./widget.ts";

export interface PageDeps {
	requestReport(request: ReportRequest): Promise<Report | null>;
	openSettings(repo: string): void;
}

/** Keeps one widget in step with whatever pull request GitHub is showing. */
export class PageController {
	private widget: Widget | null = null;
	private pr: PullRequest | null = null;
	private report: Report | null = null;
	private showedFiles = false;
	private run = 0;
	private productionOnly = false;
	private readonly deps: PageDeps;

	constructor(deps: PageDeps) {
		this.deps = deps;
	}

	/** Call on every navigation and DOM change; cheap when nothing moved. */
	sync(): void {
		const pr = pullRequestFrom(location.href);
		if (!pr) {
			this.reset();
			return;
		}
		if (!this.pr || pullRequestKey(this.pr) !== pullRequestKey(pr)) {
			this.reset();
			this.pr = pr;
			this.widget = new Widget();
			this.load();
		}
		const layout = layoutOf(document);
		const header = layout?.header(document);
		if (header && this.widget && this.widget.host.parentElement !== header)
			header.append(this.widget.host);
		const showsFiles = layout?.showsFiles(document) ?? false;
		if (showsFiles !== this.showedFiles) {
			this.showedFiles = showsFiles;
			this.productionOnly = false;
			showAllFiles(document);
			if (this.report) this.render();
		}
	}

	async load(refresh = false): Promise<void> {
		const { pr } = this;
		if (!pr) return;
		const run = ++this.run;
		if (refresh) this.widget?.showLoading();
		const facts = layoutOf(document)?.facts(document, pr) ?? {
			head: null,
			expectedFiles: 0,
		};
		const report = await this.deps
			.requestReport({ pr, ...facts, refresh })
			.catch(() => null);
		if (run !== this.run) return;
		if (!report) {
			// The extension was updated or removed under this page.
			this.reset();
			return;
		}
		// Saving any repo's rules reloads every page; redrawing would close an open panel.
		if (!refresh && same(report, this.report)) return;
		this.report = report;
		this.productionOnly = false;
		showAllFiles(document);
		this.render();
	}

	reset(): void {
		this.run++;
		this.widget?.host.remove();
		this.widget = null;
		this.pr = null;
		this.report = null;
		this.showedFiles = false;
		this.productionOnly = false;
		showAllFiles(document);
	}

	private render(): void {
		const { pr, report, widget } = this;
		if (!pr || !report || !widget) return;
		const layout = layoutOf(document);
		widget.show(pr, report, {
			retry: () => this.load(true),
			openSettings: () => this.deps.openSettings(`${pr.owner}/${pr.repo}`),
			...(this.showedFiles && layout
				? {
						setProductionOnly: async (on: boolean) => {
							this.productionOnly = on;
							if (!on) showAllFiles(document);
							else await showProductionOnly(document, layout, report);
							if (!this.productionOnly) showAllFiles(document);
						},
					}
				: {}),
		});
	}
}
