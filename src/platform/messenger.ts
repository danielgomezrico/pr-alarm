import { type Message, readMessage } from "../core/messages.ts";
import type { Monitoring } from "../core/monitoring.ts";
import type { Router } from "../core/pages.ts";
import type { Report, Reports } from "../core/report.ts";
import { w } from "../log/log.ts";
import type { Extension } from "./browser.ts";

export interface Desk {
	extension: Pick<Extension, "serve">;
	monitoring: Pick<Monitoring, "failed">;
	reports: Reports;
	router: Router;
}

export function serveMessages({ extension, monitoring, reports, router }: Desk): void {
	const answer = (message: Message | undefined): Promise<unknown> => {
		if (message?.type === "report") return reports.report(message.request);
		if (message?.type === "prefetch") return reports.prefetch(message.pr);
		if (message?.type === "go") return router.go(message.page);
		return Promise.reject(new Error("unknown message"));
	};
	extension.serve(async (raw) => {
		try {
			return (await answer(readMessage(raw))) ?? null;
		} catch (error) {
			monitoring.failed("message.answer", error);
			return null;
		}
	});
}

async function send(extension: Pick<Extension, "send">, message: Message): Promise<unknown> {
	try {
		return await extension.send(message);
	} catch (error) {
		w("the extension does not answer: it was updated or removed under this page", { error });
		return null;
	}
}

export const remoteReports = (extension: Pick<Extension, "send">): Reports => ({
	report: async (request) => (await send(extension, { type: "report", request })) as Report | null,
	async prefetch(pr) {
		await send(extension, { type: "prefetch", pr });
	},
});

export const remoteRouter = (extension: Pick<Extension, "send">): Router => ({
	async go(page) {
		await send(extension, { type: "go", page });
	},
});
