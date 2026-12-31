import type { PullRequest } from "./pull-request.ts";
import type { Evidence, Report, ReportRequest } from "./report.ts";

export type PageFacts = Pick<ReportRequest, "head" | "expectedFiles">;

export interface PullPage {
	pullRequest(): PullRequest | null;
	facts(pr: PullRequest): PageFacts;
	attach(badge: HTMLElement): void;
	showsFiles(): boolean;
	showProductionOnly(report: Report): Promise<void>;
	showAllFiles(): void;
	addressOf(pr: PullRequest, evidence: Evidence): Promise<string>;
}
