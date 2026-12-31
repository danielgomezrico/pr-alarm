import type { Monitoring } from "../core/monitoring.ts";
import type { KeptReport, ReportStore } from "../core/report.ts";
import type { StorageArea } from "./browser.ts";

const PREFIX = "report:";
const MOST = 60;

export const reportStoreIn = (
	area: Omit<StorageArea, "onChange">,
	monitoring: Pick<Monitoring, "failed">,
): ReportStore => ({
	get: async (key) => (await area.read(PREFIX + key)) as KeptReport | undefined,
	async set(key, kept) {
		const all = Object.entries(await area.readAll()).filter(([name]) => name.startsWith(PREFIX));
		const oldest = (all as [string, KeptReport][])
			.sort(([, a], [, b]) => b.at - a.at)
			.slice(MOST - 1)
			.map(([name]) => name);
		if (oldest.length) await area.remove(oldest);
		try {
			await area.write(PREFIX + key, kept);
		} catch (error) {
			monitoring.failed("report.keep", error);
		}
	},
});
