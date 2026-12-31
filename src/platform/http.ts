import type { Http } from "../core/http.ts";

const TIMEOUT_MS = 20_000;

export const systemHttp = (): Http => ({
	async get(url, headers = {}) {
		const response = await fetch(url, {
			headers,
			credentials: new URL(url).hostname === "github.com" ? "include" : "omit",
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
		return { status: response.status, body: response.ok ? await response.text() : "" };
	},
});
