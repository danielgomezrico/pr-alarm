import { DEFAULT_SETTINGS } from "../engine/analyze.ts";
import type { Settings } from "../engine/types.ts";

export interface StoredSettings {
	everywhere: Settings;
	repos: Record<string, Settings>;
}

export const EMPTY_SETTINGS: StoredSettings = {
	everywhere: DEFAULT_SETTINGS,
	repos: {},
};

export const settingsFor = (all: StoredSettings, repo: string): Settings =>
	all.repos[repo] ?? all.everywhere;
