import { ALARM_RULES, type FixedId, type MeasuredId } from "./alarm-rules.ts";
import type { Alarm, DiffLine, Evidence, FileView } from "./types.ts";

const MOST_EVIDENCE = 3;

export const evidenceAt = (view: FileView, line: DiffLine, detail?: string): Evidence => ({
	path: view.file.path,
	line: line.line,
	side: line.kind === "add" ? "R" : "L",
	...(detail ? { detail } : {}),
});

export class AlarmCollector {
	private readonly alarms = new Map<string, Alarm>();

	add(id: FixedId, evidence: Evidence): void {
		const { title, weight } = ALARM_RULES[id];
		const alarm = this.alarms.get(id) ?? { id, title, weight, evidence: [], matches: 0 };
		this.alarms.set(id, alarm);
		alarm.matches++;
		if (alarm.evidence.length < MOST_EVIDENCE) alarm.evidence.push(evidence);
	}

	measure(id: MeasuredId, points: number, title: string = ALARM_RULES[id].title): void {
		if (points) this.alarms.set(id, { id, title, weight: points, evidence: [], matches: 1 });
	}

	all(): Alarm[] {
		return [...this.alarms.values()];
	}
}
