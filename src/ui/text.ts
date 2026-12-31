import { type Bucket, changedLines, productionLines, type Report } from "../core/report.ts";

export const BUCKET_LABELS: Record<Bucket, string> = {
	production: "Production",
	tests: "Tests",
	examples: "Examples",
	docs: "Docs",
	specs: "Specs",
	generated: "Generated",
	"third-party": "Third-party",
	dependencies: "Dependencies",
	infra: "CI and infra",
	schema: "Schema",
	config: "Config",
	agents: "Agent rules",
	assets: "Assets",
};

export const BUCKET_COLORS: Record<Bucket, string> = {
	production: "var(--production)",
	tests: "#8250df",
	examples: "#7f9f00",
	docs: "#6e7781",
	specs: "#9a6700",
	generated: "#afb8c1",
	"third-party": "#7d4e3b",
	dependencies: "#bf3989",
	infra: "#bc4c00",
	schema: "#cf222e",
	config: "#1b7c83",
	agents: "#d4a72c",
	assets: "#2da44e",
};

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
