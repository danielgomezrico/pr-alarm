import type { AlarmCollector } from "./alarm-collector.ts";
import type { DiffLine, Evidence, FileView } from "./types.ts";

export interface NamedRow {
	view: FileView;
	line: DiffLine;
	name: string;
}

export interface Balance {
	added: number;
	removed: Evidence[];
}

export interface AlarmScan {
	readonly alarms: AlarmCollector;
	readonly knownPackages: Set<string>;
	readonly addedPackages: NamedRow[];
	readonly keptExports: Set<string>;
	readonly goneExports: NamedRow[];
	readonly catches: Balance;
	readonly checks: Balance;
	readonly lockfiles: string[];
	readonly productionFolders: string[];
	hasManifest: boolean;
	losesProductionFile: boolean;
}

export const newScan = (alarms: AlarmCollector): AlarmScan => ({
	alarms,
	knownPackages: new Set(),
	addedPackages: [],
	keptExports: new Set(),
	goneExports: [],
	catches: { added: 0, removed: [] },
	checks: { added: 0, removed: [] },
	lockfiles: [],
	productionFolders: [],
	hasManifest: false,
	losesProductionFile: false,
});
