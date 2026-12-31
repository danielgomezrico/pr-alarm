import type { Monitoring } from "../core/monitoring.ts";
import type { PageFacts, PullPage } from "../core/pull-page.ts";
import { type PullRequest, pullRequestFrom, repoName } from "../core/pull-request.ts";
import { type Evidence, filesOutsideProduction, type Report } from "../core/report.ts";
import { LAYOUTS, type Layout } from "./layout.ts";
import { PathDigests } from "./path-digest.ts";

export interface GitHubPageDeps {
	document: Document;
	address(): string;
	monitoring: Pick<Monitoring, "failed">;
}

const STYLE_ID = "pr-alarm-filter";
const DATA = 'script[data-target="react-app.embeddedData"]';
const NO_FACTS: PageFacts = { head: null, expectedFiles: 0 };

export class GitHubPage implements PullPage {
	private readonly digests = new PathDigests();
	private readonly payloads = new WeakMap<Element, unknown>();
	private readonly deps: GitHubPageDeps;

	constructor(deps: GitHubPageDeps) {
		this.deps = deps;
	}

	pullRequest = (): PullRequest | null => pullRequestFrom(this.deps.address());

	facts = (pr: PullRequest): PageFacts => this.layout()?.facts(this.payload(), pr) ?? NO_FACTS;

	attach(badge: HTMLElement): void {
		const layout = this.layout();
		const header = layout && this.deps.document.querySelector(layout.header);
		if (header && badge.parentElement !== header) header.append(badge);
	}

	showsFiles(): boolean {
		const layout = this.layout();
		return Boolean(layout && this.deps.document.querySelector(layout.files));
	}

	async showProductionOnly(report: Report): Promise<void> {
		const layout = this.layout();
		if (!layout) return;
		const selectors = await Promise.all(
			filesOutsideProduction(report).map(async (path) => layout.fileSelectors(path, await this.digests.of(path))),
		);
		this.showAllFiles();
		const style = this.deps.document.createElement("style");
		style.id = STYLE_ID;
		style.textContent = selectors
			.flat()
			.map((selector) => `${selector}{display:none!important}`)
			.join("\n");
		this.deps.document.head.append(style);
	}

	showAllFiles(): void {
		this.deps.document.getElementById(STYLE_ID)?.remove();
	}

	async addressOf(pr: PullRequest, { path, line, side = "R" }: Evidence): Promise<string> {
		const row = line ? `${side}${line}` : "";
		return `/${repoName(pr)}/pull/${pr.number}/files#diff-${await this.digests.of(path)}${row}`;
	}

	private layout(): Layout | undefined {
		return LAYOUTS.find(({ header }) => this.deps.document.querySelector(header));
	}

	private payload(): unknown {
		const script = this.deps.document.querySelector(DATA);
		if (!script) return;
		if (!this.payloads.has(script)) this.payloads.set(script, this.parse(script.textContent ?? ""));
		return this.payloads.get(script);
	}

	private parse(text: string): unknown {
		try {
			return (JSON.parse(text) as { payload?: unknown } | null)?.payload;
		} catch (error) {
			this.deps.monitoring.failed("page.data", error);
			return;
		}
	}
}
