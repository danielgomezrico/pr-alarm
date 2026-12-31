import type { Extension, StorageArea } from "../../src/platform/browser.ts";

function memoryArea(): StorageArea {
	const kept = new Map<string, unknown>();
	const listeners = new Map<string, Set<() => void>>();
	return {
		read: async (key) => structuredClone(kept.get(key)),
		readAll: async () => structuredClone(Object.fromEntries(kept)),
		async write(key, value) {
			kept.set(key, structuredClone(value));
			for (const tell of listeners.get(key) ?? []) tell();
		},
		async remove(keys) {
			for (const key of keys) kept.delete(key);
		},
		onChange(key, tell) {
			const all = listeners.get(key) ?? new Set();
			listeners.set(key, all.add(tell));
			return () => all.delete(tell);
		},
	};
}

export interface MemoryExtension extends Extension {
	readonly tabs: string[];
	goesAway(): void;
}

export function memoryExtension(): MemoryExtension {
	const tabs: string[] = [];
	let answer: ((message: unknown) => Promise<unknown>) | undefined;
	return {
		tabs,
		async send(message) {
			if (!answer) throw new Error("Extension context invalidated.");
			return structuredClone(await answer(structuredClone(message)));
		},
		serve(next) {
			answer = next;
		},
		async openTab(path) {
			tabs.push(path);
		},
		goesAway() {
			answer = undefined;
		},
		kept: memoryArea(),
		session: memoryArea(),
	};
}
