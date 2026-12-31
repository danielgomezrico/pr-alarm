import { changedLines, productionLines, type Report } from "../core/report.ts";

const numbers = new Intl.NumberFormat("en-US");
export const fmt = (count: number) => numbers.format(count);
export const plural = (count: number, one: string) => `${fmt(count)} ${count === 1 ? one : `${one}s`}`;

export const verdictText = ({ verdict }: Report) => (verdict === "human" ? "Human review advised" : "No alarm");

export function countText(report: Report): string {
	if (report.problem) return "diff not fully read";
	const lines = productionLines(report);
	return lines ? plural(lines, "production line") : "no production code";
}

export function headline(report: Report): string {
	if (report.problem) return "The diff could not be fully read";
	const lines = productionLines(report);
	const all = plural(changedLines(report), "changed line");
	if (!lines) return `None of the ${all} is production code`;
	return `${fmt(lines)} of ${all} ${lines === 1 ? "is" : "are"} real production code`;
}

export function noiseText({ noise }: Report): string {
	const parts = [
		noise.moved && `${fmt(noise.moved)} moved`,
		noise.whitespace && `${fmt(noise.whitespace)} formatting`,
		noise.comment && `${fmt(noise.comment)} comment`,
	].filter(Boolean);
	return parts.length ? `Left out of production: ${parts.join(", ")}.` : "";
}

export function scoreText(report: Report): string {
	if (report.problem) return "";
	const hard = report.alarms.filter(({ weight }) => weight === "hard").length;
	if (hard) return `${plural(hard, "rule")} here always ${hard === 1 ? "advises" : "advise"} a human review.`;
	return `${plural(report.score, "point")}. A human review is advised from ${fmt(report.threshold)}.`;
}
