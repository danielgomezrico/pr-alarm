import type { HttpGet } from "../core/diff-source.ts";

const TIMEOUT_MS = 20_000;

export const httpGet: HttpGet = async (url, headers) => {
	const res = await fetch(url, {
		...(headers ? { headers } : {}),
		credentials: new URL(url).hostname === "github.com" ? "include" : "omit",
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	return { status: res.status, body: res.ok ? await res.text() : "" };
};
