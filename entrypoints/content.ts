import { defineContentScript } from "wxt/utils/define-content-script";
import { watchPage } from "../src/ui/page-watcher.ts";
import { wireContent } from "../src/wiring/content.ts";
import { startLog } from "../src/wiring/log.ts";

export default defineContentScript({
	matches: ["https://github.com/*"],
	runAt: "document_end",
	main(ctx) {
		startLog();
		watchPage(
			{
				onFrame: (run) => ctx.requestAnimationFrame(run),
				onMove: (run) => ctx.addEventListener(window, "wxt:locationchange", run),
				onPointer: (run) => ctx.addEventListener(document, "pointerover", ({ target }) => run(target)),
				onEnd: (run) => ctx.onInvalidated(run),
			},
			wireContent(),
		);
	},
});
