import { defineContentScript } from "wxt/utils/define-content-script";
import { pullRequestFrom, pullRequestKey } from "../src/core/pull-request.ts";
import {
	onSettingsChanged,
	openOptions,
	requestPrefetch,
	requestReport,
} from "../src/platform/browser.ts";
import { PageController } from "../src/ui/page-controller.ts";

const INTENT_MS = 150;

export default defineContentScript({
	// All of GitHub, because it moves between pages without reloading.
	matches: ["https://github.com/*"],
	runAt: "document_end",
	main(ctx) {
		const page = new PageController({
			requestReport,
			openSettings: openOptions,
		});

		let queued = false;
		const sync = () => {
			if (queued) return;
			queued = true;
			ctx.requestAnimationFrame(() => {
				queued = false;
				page.sync();
			});
		};
		const observer = new MutationObserver(sync);
		observer.observe(document.documentElement, {
			childList: true,
			subtree: true,
		});
		ctx.addEventListener(window, "wxt:locationchange", sync);
		page.sync();

		let hover: ReturnType<typeof setTimeout> | undefined;
		ctx.addEventListener(document, "pointerover", (e) => {
			clearTimeout(hover);
			const link = (e.target as Element | null)?.closest?.("a[href*='/pull/']");
			const pr = link && pullRequestFrom((link as HTMLAnchorElement).href);
			if (!pr) return;
			const here = pullRequestFrom(location.href);
			if (here && pullRequestKey(here) === pullRequestKey(pr)) return;
			hover = setTimeout(() => requestPrefetch(pr), INTENT_MS);
		});

		const stopSettings = onSettingsChanged(() => page.load());
		ctx.onInvalidated(() => {
			observer.disconnect();
			clearTimeout(hover);
			stopSettings();
			page.reset();
		});
	},
});
