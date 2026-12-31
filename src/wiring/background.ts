import type { Clock } from "../core/clock.ts";
import { type DiffSource, GitHubDiffs } from "../core/diff-source.ts";
import type { Http } from "../core/http.ts";
import type { Monitoring } from "../core/monitoring.ts";
import type { Router } from "../core/pages.ts";
import type { ReportStore, Reports } from "../core/report.ts";
import { ReportService } from "../core/report-service.ts";
import type { SettingsStore } from "../core/settings.ts";
import { type Extension, systemExtension } from "../platform/browser.ts";
import { systemClock } from "../platform/clock.ts";
import { containerOf, type Makers } from "../platform/container.ts";
import { systemHttp } from "../platform/http.ts";
import { logMonitoring, monitoringOf } from "../platform/monitoring.ts";
import { reportStoreIn } from "../platform/report-store.ts";
import { tabRouter } from "../platform/router.ts";
import { settingsStoreIn } from "../platform/settings-store.ts";

export interface BackgroundServices {
	clock: Clock;
	diffs: DiffSource;
	extension: Extension;
	http: Http;
	monitoring: Monitoring;
	reports: Reports;
	reportStore: ReportStore;
	router: Router;
	settingsStore: SettingsStore;
}

const makers: Makers<BackgroundServices> = {
	clock: () => systemClock(),
	diffs: (services) => new GitHubDiffs(services),
	extension: () => systemExtension(),
	http: () => systemHttp(),
	monitoring: () => monitoringOf([logMonitoring]),
	reports: (services) => new ReportService(services),
	reportStore: ({ extension, monitoring }) => reportStoreIn(extension.session, monitoring),
	router: ({ extension }) => tabRouter(extension),
	settingsStore: ({ extension }) => settingsStoreIn(extension.kept),
};

export const wireBackground = (replacements: Partial<BackgroundServices> = {}): BackgroundServices =>
	containerOf(makers, replacements);
