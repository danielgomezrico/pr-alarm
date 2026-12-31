import { matchesGlob } from "node:path";
import { listFiles } from "./source.mjs";

const PURE = [
	"src/engine/*.ts",
	"src/core/*.ts",
	"src/github/page-facts.ts",
	"src/ui/text.ts",
	"src/ui/settings/limit-text.ts",
];
const TABLES = "src/engine/{types,alarm-patterns,alarm-rules,path-patterns,manifests,languages}.ts";
const STATE = ["src/engine/{alarm-scan,alarm-collector}.ts", "src/core/{diff-source,report-service}.ts"];
const INTERFACES = "src/core/{clock,http,monitoring,pull-page}.ts";

export const ruleFiles = () => listFiles(PURE, [TABLES, INTERFACES, ...STATE]);
export const isMutated = (file) =>
	PURE.some((glob) => matchesGlob(file, glob)) && !matchesGlob(file, INTERFACES) && file !== "src/engine/types.ts";
