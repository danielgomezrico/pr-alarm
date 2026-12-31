import type { Count, Report } from "../../src/engine/types.ts";
import type { Scored } from "./shelf.ts";

export const percent = (part: number, whole: number) => `${((100 * part) / (whole || 1)).toFixed(0)}%`;
export const linesOf = ({ added, deleted }: Count) => added + deleted;
export const productionLines = ({ effective }: Report) => linesOf(effective);
export const allLines = ({ buckets }: Report) => Object.values(buckets).reduce((sum, count) => sum + linesOf(count), 0);
export const isHard = ({ problem, alarms }: Report) =>
	problem !== null || alarms.some(({ weight }) => weight === "hard");
export const nameOf = ({ sample }: Scored) => `${sample.repo}#${sample.number}`;

export function share(scored: readonly Scored[], fits: (report: Report) => boolean): string {
	return percent(scored.filter(({ report }) => fits(report)).length, scored.length);
}

export function alarmIds(scored: readonly Scored[]): string[] {
	const count = new Map<string, number>();
	for (const { id } of scored.flatMap(({ report }) => report.alarms)) count.set(id, (count.get(id) ?? 0) + 1);
	return [...count].sort(([, a], [, b]) => b - a).map(([id]) => id);
}

export const hasAlarm = (id: string) => (report: Report) => report.alarms.some((alarm) => alarm.id === id);
