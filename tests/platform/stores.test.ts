import { expect, it } from "vitest";
import { EMPTY_SETTINGS } from "../../src/core/settings.ts";
import { wireBackground } from "../../src/wiring/background.ts";
import { memoryExtension } from "../support/memory-extension.ts";
import { aKeptReport } from "../support/mothers/reports.ts";
import { someSettings, storedSettings } from "../support/mothers/settings.ts";
import { recordLog } from "../support/recorded-log.ts";

const MOST = 60;
const lines = recordLog();

function subject() {
	const extension = memoryExtension();
	const { reportStore, settingsStore } = wireBackground({ extension });
	return { extension, reportStore, settingsStore };
}

it("the settings start with the shared rules of the product", async () => {
	expect(await subject().settingsStore.read()).toEqual(EMPTY_SETTINGS);
});

it("the settings are kept, and each listener hears it until it leaves", async () => {
	const { settingsStore } = subject();
	let heard = 0;
	const leave = settingsStore.onChange(() => heard++);
	const settings = storedSettings({ everywhere: someSettings({ threshold: 3 }) });
	await settingsStore.write(settings);
	leave();
	await settingsStore.write(settings);
	expect(await settingsStore.read()).toEqual(settings);
	expect(heard).toBe(1);
});

it("the oldest report goes when there are too many", async () => {
	const { extension, reportStore } = subject();
	await extension.session.write("other", 1);
	for (let at = 0; at <= MOST; at++) await reportStore.set(`o/r#${at}`, aKeptReport({ at }));
	expect(await reportStore.get("o/r#0")).toBeUndefined();
	expect(await reportStore.get("o/r#1")).toMatchObject({ at: 1 });
	expect(Object.keys(await extension.session.readAll())).toHaveLength(MOST + 1);
});

it("a report that finds no room is only a failure in the log", async () => {
	const { extension, reportStore } = subject();
	extension.session.write = () => Promise.reject(new Error("no quota"));
	await reportStore.set("o/r#1", aKeptReport());
	expect(lines.map(({ message }) => message)).toEqual(["report.keep"]);
});
