import { ALARM_RULES, type AlarmRule } from "../engine/alarm-rules.ts";
import { UNMUTABLE } from "../engine/analyze.ts";
import { globProblem } from "../engine/globs.ts";
import { BUCKETS, type Bucket } from "../engine/types.ts";

export interface Rule {
	id: string;
	title: string;
	example: string;
	points: { least: number; most: number } | null;
	isLocked: boolean;
}

function pointsOf(weight: AlarmRule["weight"]): Rule["points"] {
	if (weight === "hard") return null;
	const [least, most] = typeof weight === "number" ? [weight, weight] : weight;
	return { least, most };
}

export const mostPoints = ({ points }: Rule): number => points?.most ?? 0;

const RULES: Rule[] = Object.entries<AlarmRule>(ALARM_RULES).map(([id, { title, example, weight }]) => ({
	id,
	title,
	example,
	points: pointsOf(weight),
	isLocked: UNMUTABLE.has(id),
}));

export const RULE_BOOK = {
	always: RULES.filter(({ points }) => !points),
	adding: RULES.filter(({ points }) => points).sort((a, b) => mostPoints(b) - mostPoints(a)),
	buckets: BUCKETS as readonly Bucket[],
	patternProblem: globProblem,
};
