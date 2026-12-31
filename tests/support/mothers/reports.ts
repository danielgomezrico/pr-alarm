import type { KeptReport, Report } from "../../../src/core/report.ts";
import { analyze } from "../../../src/engine/analyze.ts";
import { aFileChange, diffText, type FileChange } from "./diffs.ts";

export const aReport = (changes: readonly FileChange[] = [aFileChange()]): Report => analyze(diffText(changes));

export const aKeptReport = (over: Partial<KeptReport> = {}): KeptReport => ({
	head: "abc",
	settings: "",
	at: 0,
	report: aReport(),
	...over,
});

export const alarmIds = ({ alarms }: Report): string[] => alarms.map(({ id }) => id);
