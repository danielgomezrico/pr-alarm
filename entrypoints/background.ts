import { defineBackground } from "wxt/utils/define-background";
import { type Entry, ReportService } from "../src/core/report-service.ts";
import { settingsFor } from "../src/core/settings.ts";
import {
	readSettings,
	serveMessages,
	sessionCache,
} from "../src/platform/browser.ts";
import { httpGet } from "../src/platform/http.ts";

export default defineBackground(() => {
	const service = new ReportService({
		get: httpGet,
		store: sessionCache<Entry>("report:", 60),
		settings: async (repo) => settingsFor(await readSettings(), repo),
		now: Date.now,
	});
	serveMessages({
		report: (request) => service.report(request),
		prefetch: (pr) => service.prefetch(pr),
	});
});
