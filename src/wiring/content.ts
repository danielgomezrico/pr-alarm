import type { Monitoring } from "../core/monitoring.ts";
import type { Router } from "../core/pages.ts";
import type { PullPage } from "../core/pull-page.ts";
import type { Reports } from "../core/report.ts";
import type { SettingsStore } from "../core/settings.ts";
import { GitHubPage } from "../github/github-page.ts";
import { currentAddress } from "../platform/address-bar.ts";
import { type Extension, systemExtension } from "../platform/browser.ts";
import { containerOf, type Makers } from "../platform/container.ts";
import { remoteReports, remoteRouter } from "../platform/messenger.ts";
import { logMonitoring, monitoringOf } from "../platform/monitoring.ts";
import { settingsStoreIn } from "../platform/settings-store.ts";
import { PageController } from "../ui/page-controller.ts";
import { type Badge, Widget } from "../ui/widget.ts";

export interface ContentServices {
	controller: PageController;
	extension: Extension;
	makeBadge: () => Badge;
	monitoring: Monitoring;
	page: PullPage;
	reports: Reports;
	router: Router;
	settingsStore: SettingsStore;
}

const makers: Makers<ContentServices> = {
	controller: (services) => new PageController(services),
	extension: () => systemExtension(),
	makeBadge: () => () => new Widget(),
	monitoring: () => monitoringOf([logMonitoring]),
	page: ({ monitoring }) => new GitHubPage({ address: currentAddress, document, monitoring }),
	reports: ({ extension }) => remoteReports(extension),
	router: ({ extension }) => remoteRouter(extension),
	settingsStore: ({ extension }) => settingsStoreIn(extension.kept),
};

export const wireContent = (replacements: Partial<ContentServices> = {}): ContentServices =>
	containerOf(makers, replacements);
