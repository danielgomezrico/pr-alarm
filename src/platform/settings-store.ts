import { EMPTY_SETTINGS, type SettingsStore, type StoredSettings } from "../core/settings.ts";
import type { StorageArea } from "./browser.ts";

const KEY = "settings";

export const settingsStoreIn = (area: Pick<StorageArea, "read" | "write" | "onChange">): SettingsStore => ({
	read: async () => ({ ...EMPTY_SETTINGS, ...((await area.read(KEY)) as Partial<StoredSettings> | undefined) }),
	write: (settings) => area.write(KEY, settings),
	onChange: (tell) => area.onChange(KEY, tell),
});
