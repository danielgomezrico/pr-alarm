import { appendFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { afterAll, expect } from "vitest";

const cpu = process.threadCpuUsage();
const loop = performance.eventLoopUtilization();

afterAll(() => {
	const { user, system } = process.threadCpuUsage(cpu);
	const { idle } = performance.eventLoopUtilization(loop);
	const row = { file: expect.getState().testPath, ms: Math.round((user + system) / 1000 + idle) };
	appendFileSync(process.env.OWN_TIMES, `${JSON.stringify(row)}\n`);
});
