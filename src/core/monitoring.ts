export type Failure =
	| "app.crash"
	| "diff.spare"
	| "diff.web"
	| "message.answer"
	| "message.send"
	| "page.data"
	| "page.filter"
	| "page.load"
	| "page.show"
	| "report.keep"
	| "settings.follow"
	| "settings.save";

export interface Signal {
	name: "report.ready";
	ms: number;
	files: number;
}

export interface Monitoring {
	failed(failure: Failure, error: unknown): void;
	measured(signal: Signal): void;
	watch(failure: Failure, work: Promise<unknown>): void;
}
