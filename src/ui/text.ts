import type { Bucket, Count, Report } from "../engine/types.ts";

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

export const total = (c: Count) => c.added + c.deleted;
const number = new Intl.NumberFormat("en-US");
export const fmt = (n: number) => number.format(n);
export const plural = (n: number, one: string, many = `${one}s`) =>
	`${fmt(n)} ${n === 1 ? one : many}`;

export const verdictText = (r: Report) =>
	r.verdict === "human" ? "Human review advised" : "No alarm";

export function countText(r: Report): string {
	if (r.problem) return "diff not fully read";
	const n = total(r.effective);
	return n ? plural(n, "production line") : "no production code";
}

export function headline(r: Report): string {
	if (r.problem) return "The diff could not be fully read";
	const n = total(r.effective);
	const all = Object.values(r.buckets).reduce((s, c) => s + total(c), 0);
	if (!n)
		return `None of the ${plural(all, "changed line")} is production code`;
	return `${fmt(n)} of ${plural(all, "changed line")} ${n === 1 ? "is" : "are"} real production code`;
}

export function noiseText(r: Report): string {
	const parts = [
		r.noise.moved && `${fmt(r.noise.moved)} moved`,
		r.noise.whitespace && `${fmt(r.noise.whitespace)} formatting`,
		r.noise.comment && `${fmt(r.noise.comment)} comment`,
	].filter(Boolean);
	return parts.length ? `Left out of production: ${parts.join(", ")}.` : "";
}
