import type { Monitoring } from "../core/monitoring.ts";
import type { PullPage } from "../core/pull-page.ts";
import { pullRequestFrom, pullRequestKey } from "../core/pull-request.ts";
import type { Reports } from "../core/report.ts";
import type { SettingsStore } from "../core/settings.ts";
import type { PageController } from "./page-controller.ts";

export interface Lifetime {
	onFrame(run: () => void): void;
	onMove(run: () => void): void;
	onPointer(run: (target: EventTarget | null) => void): void;
	onEnd(run: () => void): void;
}

export interface WatcherDeps {
	controller: PageController;
	monitoring: Pick<Monitoring, "watch">;
	page: PullPage;
	reports: Reports;
	settingsStore: Pick<SettingsStore, "onChange">;
}

const INTENT_MS = 150;

function oncePerFrame(life: Lifetime, run: () => void): () => void {
	let isQueued = false;
	return () => {
		if (isQueued) return;
		isQueued = true;
		life.onFrame(() => {
			isQueued = false;
			run();
		});
	};
}

function pullRequestUnder(target: EventTarget | null) {
	const link = target instanceof Element ? target.closest<HTMLAnchorElement>("a[href*='/pull/']") : null;
	return link && pullRequestFrom(link.href);
}

export function watchPage(life: Lifetime, { controller, monitoring, page, reports, settingsStore }: WatcherDeps): void {
	const sync = oncePerFrame(life, () => controller.sync());
	const observer = new MutationObserver(sync);
	observer.observe(document.documentElement, { childList: true, subtree: true });
	life.onMove(sync);
	controller.sync();

	let hover: ReturnType<typeof setTimeout> | undefined;
	life.onPointer((target) => {
		clearTimeout(hover);
		const pr = pullRequestUnder(target);
		if (!pr) return;
		const here = page.pullRequest();
		if (here && pullRequestKey(here) === pullRequestKey(pr)) return;
		hover = setTimeout(() => monitoring.watch("message.send", reports.prefetch(pr)), INTENT_MS);
	});

	const stopSettings = settingsStore.onChange(() => controller.reload());
	life.onEnd(() => {
		observer.disconnect();
		clearTimeout(hover);
		stopSettings();
		controller.reset();
	});
}
