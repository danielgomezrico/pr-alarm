import { DEFAULT_SETTINGS } from "../engine/analyze.ts";
import type { Settings } from "../engine/types.ts";

export type { Settings } from "../engine/types.ts";

export interface StoredSettings {
	everywhere: Settings;
	repos: Record<string, Settings>;
}

export interface SettingsStore {
	read(): Promise<StoredSettings>;
	write(settings: StoredSettings): Promise<void>;
	onChange(tell: () => void): () => void;
}

export const EMPTY_SETTINGS: StoredSettings = {
	everywhere: DEFAULT_SETTINGS,
	repos: {},
};

export const settingsFor = (all: StoredSettings, repo: string): Settings => all.repos[repo] ?? all.everywhere;

export function withSettings(all: StoredSettings, repo: string, settings: Settings): StoredSettings {
	const clean = { ...settings, paths: settings.paths.filter(({ glob }) => glob) };
	return repo ? { ...all, repos: { ...all.repos, [repo]: clean } } : { ...all, everywhere: clean };
}

export function withoutRepo(all: StoredSettings, repo: string): StoredSettings {
	const { [repo]: _, ...repos } = all.repos;
	return { ...all, repos };
}
