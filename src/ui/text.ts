import type { Bucket, Count, Report } from "../engine/types.ts";

export const BUCKET_LABELS: Record<Bucket, string> = {
	production: "Production",
	tests: "Tests",
	docs: "Docs",
	specs: "Specs",
	generated: "Generated",
	dependencies: "Dependencies",
	infra: "CI and infra",
	schema: "Schema",
	config: "Config",
	agents: "Agent rules",
	assets: "Assets",
};

export const total = (c: Count) => c.added + c.deleted;
const number = new Intl.NumberFormat("en-US");
export const fmt = (n: number) => number.format(n);
export const plural = (n: number, one: string, many = `${one}s`) =>
	`${fmt(n)} ${n === 1 ? one : many}`;

export const verdictText = (r: Report) =>
	r.verdict === "human" ? "Human review required" : "No alarm";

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
