import type { BrowserContext } from "@playwright/test";
import { answerOf } from "./github-pages.ts";

export interface Backend {
	readonly kind: "mocked" | "real";
	readonly browserArgs: readonly string[];
	welcome(browser: BrowserContext): Promise<void>;
	complaint(): string | undefined;
}

const isOutside = (address: string) => /^https?:/.test(address);

function mocked(): Backend {
	const unknown: string[] = [];
	return {
		kind: "mocked",
		browserArgs: ["--host-resolver-rules=MAP * ~NOTFOUND"],
		async welcome(browser) {
			await browser.route(/^https?:/, async (route) => {
				const address = route.request().url();
				const answer = answerOf(address);
				if (answer) return route.fulfill(answer);
				if (!address.endsWith("/favicon.ico")) unknown.push(address);
				return route.abort();
			});
		},
		complaint: () => (unknown.length ? `the fake GitHub does not know ${unknown.join(", ")}` : undefined),
	};
}

function real(): Backend {
	let asked = 0;
	let answered = 0;
	return {
		kind: "real",
		browserArgs: [],
		async welcome(browser) {
			browser.on("request", (request) => {
				if (isOutside(request.url())) asked++;
			});
			browser.on("response", (response) => {
				if (isOutside(response.url())) answered++;
			});
		},
		complaint: () => (asked && !answered ? "nothing reached the real GitHub" : undefined),
	};
}

const BACKENDS = { mocked, real };

export function backendOf(kind = process.env.E2E_BACKEND ?? "mocked"): Backend {
	if (!Object.hasOwn(BACKENDS, kind)) throw new Error(`E2E_BACKEND is mocked or real, not ${kind}`);
	return BACKENDS[kind as keyof typeof BACKENDS]();
}
