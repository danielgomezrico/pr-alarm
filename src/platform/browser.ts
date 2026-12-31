import { browser } from "wxt/browser";

export interface StorageArea {
	read(key: string): Promise<unknown>;
	readAll(): Promise<Record<string, unknown>>;
	write(key: string, value: unknown): Promise<void>;
	remove(keys: string[]): Promise<void>;
	onChange(key: string, tell: () => void): () => void;
}

export interface Extension {
	send(message: unknown): Promise<unknown>;
	serve(answer: (message: unknown) => Promise<unknown>): void;
	openTab(path: string): Promise<void>;
	kept: StorageArea;
	session: StorageArea;
}

function areaOf(name: "local" | "session"): StorageArea {
	const area = () => browser.storage[name];
	return {
		read: async (key) => (await area().get(key))[key],
		readAll: () => area().get(null),
		write: (key, value) => area().set({ [key]: value }),
		remove: (keys) => area().remove(keys),
		onChange(key, tell) {
			const listener = (changes: Record<string, unknown>, changed: string) => {
				if (changed === name && key in changes) tell();
			};
			browser.storage.onChanged.addListener(listener);
			return () => browser.storage.onChanged.removeListener(listener);
		},
	};
}

export const systemExtension = (): Extension => ({
	send: (message) => browser.runtime.sendMessage(message),
	serve(answer) {
		browser.runtime.onMessage.addListener((message: unknown, sender, respond) => {
			if (sender.id !== browser.runtime.id) return false;
			answer(message).then(respond);
			return true;
		});
	},
	async openTab(path) {
		await browser.tabs.create({ url: new URL(path, browser.runtime.getURL("/")).href });
	},
	kept: areaOf("local"),
	session: areaOf("session"),
});
