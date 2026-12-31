import { expect, it, vi } from "vitest";
import type { Monitoring } from "../../src/core/monitoring.ts";
import { d, e, type Line, setUpLog, w } from "../../src/log/log.ts";
import { containerOf } from "../../src/platform/container.ts";
import { logMonitoring, type MonitoringService, monitoringOf } from "../../src/platform/monitoring.ts";
import { wireBackground } from "../../src/wiring/background.ts";
import { memoryExtension } from "../support/memory-extension.ts";
import { recordLog } from "../support/recorded-log.ts";

const lines = recordLog();
const subject = (...services: MonitoringService[]): Monitoring => monitoringOf(services);

const SERVICES = [
	"clock",
	"diffs",
	"extension",
	"http",
	"monitoring",
	"reports",
	"reportStore",
	"router",
	"settingsStore",
] as const;

it.each(SERVICES)("the background makes %s once", (name) => {
	const services = wireBackground({ extension: memoryExtension() });
	expect(services[name]).toBeDefined();
	expect(services[name]).toBe(services[name]);
});

it("one line replaces a service for everybody who depends on it", async () => {
	const extension = memoryExtension();
	await wireBackground({ extension }).router.go({ name: "settings", repo: "o/r" });
	expect(extension.tabs).toEqual(["/options.html?repo=o%2Fr"]);
});

it("a circle between services names its path", () => {
	interface Circle {
		one: object;
		two: object;
	}
	const circle = containerOf<Circle>({ one: ({ two }) => ({ two }), two: ({ one }) => ({ one }) });
	expect(() => circle.one).toThrow("one -> two -> one");
});

it("a monitoring service that fails stops neither the caller nor the others", async () => {
	const seen: string[] = [];
	const monitoring = subject(
		{
			name: "throws",
			failed: () => {
				throw new Error("down");
			},
			measured: () => undefined,
		},
		{ name: "rejects", failed: () => Promise.reject(new Error("offline")), measured: () => undefined },
		{ name: "works", failed: (failure) => void seen.push(failure), measured: ({ name }) => void seen.push(name) },
	);
	monitoring.failed("page.load", new Error("no answer"));
	monitoring.measured({ name: "report.ready", ms: 1, files: 1 });
	await Promise.resolve();
	expect(seen).toEqual(["page.load", "report.ready"]);
	expect(lines.map(({ facts }) => facts.service)).toEqual(["throws", "rejects"]);
});

it("work that nobody waits for reports its failure", async () => {
	const failure = new Error("no quota");
	subject(logMonitoring).watch("settings.save", Promise.reject(failure));
	await Promise.resolve();
	expect(lines).toEqual([{ level: "e", message: "settings.save", facts: { error: failure } }]);
});

it("no service at all is valid", () => {
	expect(() => subject().failed("page.load", new Error("no answer"))).not.toThrow();
});

it("the log writes from its level up", () => {
	const kept: Line[] = [];
	setUpLog({ level: "w", outputs: [(line) => kept.push(line)] });
	d("small");
	w("odd");
	e("broken", "why");
	expect(kept.map(({ level }) => level)).toEqual(["w", "e"]);
});

it("the log goes on when an output breaks", () => {
	const shouted = vi.spyOn(console, "error").mockReturnValue(undefined);
	const broken = () => {
		throw new Error("full");
	};
	setUpLog({ outputs: [broken, (line) => lines.push(line)] });
	w("odd");
	expect(lines.map(({ message }) => message)).toEqual(["odd"]);
	expect(shouted).toHaveBeenCalledOnce();
	shouted.mockRestore();
});
