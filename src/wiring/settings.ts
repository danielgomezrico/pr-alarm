import type { Monitoring } from "../core/monitoring.ts";
import { type Page, pageAt } from "../core/pages.ts";
import type { SettingsStore } from "../core/settings.ts";
import { addressIn, currentAddress } from "../platform/address-bar.ts";
import { type Extension, systemExtension } from "../platform/browser.ts";
import { containerOf, type Makers } from "../platform/container.ts";
import { logMonitoring, monitoringOf } from "../platform/monitoring.ts";
import { settingsStoreIn } from "../platform/settings-store.ts";
import { SettingsPage } from "../ui/settings/settings-page.ts";
import { Toast } from "../ui/settings/toast.ts";

export interface SettingsServices {
	extension: Extension;
	monitoring: Monitoring;
	page: Page;
	root: HTMLElement;
	settingsPage: SettingsPage;
	settingsStore: SettingsStore;
	toast: Toast;
}

function elementOf(id: string): HTMLElement {
	const element = document.getElementById(id);
	if (!element) throw new Error(`the page has no ${id}`);
	return element;
}

const makers: Makers<SettingsServices> = {
	extension: () => systemExtension(),
	monitoring: () => monitoringOf([logMonitoring]),
	page: () => pageAt(addressIn(currentAddress())) ?? { name: "settings", repo: "" },
	root: () => elementOf("app"),
	settingsPage: (services) => new SettingsPage(services),
	settingsStore: ({ extension }) => settingsStoreIn(extension.kept),
	toast: () => new Toast(elementOf("toast")),
};

export const wireSettings = (replacements: Partial<SettingsServices> = {}): SettingsServices =>
	containerOf(makers, replacements);
