import { describe, expect, it } from "vitest";
import { ALARM_RULES, type AlarmId, type AlarmRule } from "../../src/engine/alarm-rules.ts";
import { analyze } from "../../src/engine/analyze.ts";
import { added, fileDiff } from "../support/mothers/diffs.ts";

const rules = Object.entries(ALARM_RULES) as [AlarmId, AlarmRule][];
const PLACES: Partial<Record<AlarmId, string>> = {
	"new-dependency": "package.json",
	"install-script": "package.json",
	"public-api": "src/index.ts",
	permissions: "app/AndroidManifest.xml",
	"tests-weakened": "src/app.test.ts",
};
const alarm = (diff: string, id: AlarmId) => analyze(diff).alarms.find((a) => a.id === id);
const files = (n: number, folders: number) =>
	Array.from({ length: n }, (_, i) => fileDiff(`src/f${i % folders}/a${i}.ts`, ["+run();"])).join("");

describe("examples on the settings page raise their own alarm", () => {
	it.each(rules.filter(([, r]) => !Array.isArray(r.weight)))("%s", (id, r) => {
		const row = /^[+-]/.test(r.example);
		const path = row ? (PLACES[id] ?? "src/app.ts") : r.example;
		const diff =
			id === "opaque-binary"
				? `diff --git a/${path} b/${path}\nnew file mode 100644\nBinary files /dev/null and b/${path} differ\n`
				: fileDiff(path, [row ? r.example : "+changed: 1"]);
		expect(alarm(diff, id)?.weight).toBe(r.weight);
	});

	it.each<[AlarmId, string, string, string]>([
		["no-tests", fileDiff("src/a.ts", added(19)), fileDiff("src/a.ts", added(20)), fileDiff("src/a.ts", added(900))],
		["size", fileDiff("src/a.ts", added(49)), fileDiff("src/a.ts", added(50)), fileDiff("src/a.ts", added(900))],
		["spread", files(9, 4), files(10, 4), files(25, 5)],
		["spread", files(4, 4), files(5, 5), files(25, 5)],
	])("%s: below, at the start and at the top", (id, below, start, top) => {
		expect(alarm(below, id)).toBeUndefined();
		const range = [alarm(start, id)?.weight, alarm(top, id)?.weight];
		expect(range).toEqual(ALARM_RULES[id].weight);
	});
});

it("the examples of the measured rules say where their points begin", () => {
	expect(ALARM_RULES["no-tests"].example).toBe("20 or more added lines, no test lines");
	expect(ALARM_RULES.size.example).toBe("50 or more production lines");
	expect(ALARM_RULES.spread.example).toBe("10 or more files, or 5 or more folders");
});
