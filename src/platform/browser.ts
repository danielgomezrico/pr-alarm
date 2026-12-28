/** The only module that talks to the browser extension API. */
import { browser } from "wxt/browser";
import type { PullRequest } from "../core/pull-request.ts";
import type { ReportRequest } from "../core/report-service.ts";
import { EMPTY_SETTINGS, type StoredSettings } from "../core/settings.ts";
import type { Report } from "../engine/types.ts";

type Message =
	| { type: "report"; request: ReportRequest }
	| { type: "prefetch"; pr: PullRequest }
	| { type: "open-options"; repo: string };

export interface MessageHandlers {
	report(request: ReportRequest): Promise<Report>;
	prefetch(pr: PullRequest): Promise<void>;
}

export function serveMessages(handlers: MessageHandlers): void {
	browser.runtime.onMessage.addListener((raw: unknown, sender, respond) => {
		if (sender.id !== browser.runtime.id) return;
		const message = raw as Message;
		if (message.type === "report") {
			handlers.report(message.request).then(respond, () => respond(null));
			return true;
		}
		if (message.type === "prefetch")
			handlers.prefetch(message.pr).catch(() => {});
		else if (message.type === "open-options")
			browser.tabs.create({
				url: `${browser.runtime.getURL("/options.html")}?repo=${encodeURIComponent(message.repo)}`,
			});
	});
}

const send = <T>(message: Message): Promise<T> =>
	browser.runtime.sendMessage(message);

export const requestReport = (request: ReportRequest) =>
	send<Report | null>({ type: "report", request });
export const requestPrefetch = (pr: PullRequest) =>
	send<void>({ type: "prefetch", pr }).catch(() => {});
export const openOptions = (repo: string) =>
	send<void>({ type: "open-options", repo }).catch(() => {});

const SETTINGS = "settings";

export async function readSettings(): Promise<StoredSettings> {
	const stored = (await browser.storage.local.get(SETTINGS))[SETTINGS] as
		| Partial<StoredSettings>
		| undefined;
	return { ...EMPTY_SETTINGS, ...stored };
}

export const writeSettings = (settings: StoredSettings) =>
	browser.storage.local.set({ [SETTINGS]: settings });

export function onSettingsChanged(run: () => void): () => void {
	const listener = (changes: Record<string, unknown>, area: string) => {
		if (area === "local" && SETTINGS in changes) run();
	};
	browser.storage.onChanged.addListener(listener);
	return () => browser.storage.onChanged.removeListener(listener);
}

/** In-memory browser storage: gone when the browser closes, never written to disk. */
export function sessionCache<T extends { at: number }>(
	prefix: string,
	limit: number,
) {
	const area = browser.storage.session;
	return {
		async get(key: string): Promise<T | undefined> {
			const k = prefix + key;
			return (await area.get(k))[k] as T | undefined;
		},
		async set(key: string, value: T): Promise<void> {
			const all = Object.entries(await area.get(null)).filter(([k]) =>
				k.startsWith(prefix),
			) as [string, T][];
			const stale = all
				.sort((a, b) => b[1].at - a[1].at)
				.slice(limit - 1)
				.map(([k]) => k);
			if (stale.length) await area.remove(stale);
			await area.set({ [prefix + key]: value }).catch(() => {});
		},
	};
}
