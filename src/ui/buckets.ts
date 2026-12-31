import type { Bucket } from "../core/report.ts";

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
