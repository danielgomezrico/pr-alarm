import { mostPoints, type Rule } from "../../core/rule-book.ts";
import type { Settings } from "../../core/settings.ts";

export function limitText(rules: readonly Rule[], { mutedAlarms, threshold }: Settings): string {
	const on = rules.filter(({ id }) => !mutedAlarms.includes(id));
	const sum = on.reduce((points, rule) => points + mostPoints(rule), 0);
	if (sum < threshold) return `The rules turned on add up to ${sum} at most, so points alone never reach ${threshold}.`;
	const alone = on.filter((rule) => mostPoints(rule) >= threshold).length;
	if (!alone) return `Each rule counts once. No rule reaches ${threshold} alone.`;
	const which = alone === 1 ? "highlighted one" : `${alone} highlighted ones`;
	return `Each rule counts once. The ${which} can reach ${threshold} alone.`;
}
