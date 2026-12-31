import type { Failure, Monitoring, Signal } from "../core/monitoring.ts";
import { d, e } from "../log/log.ts";
import { type Named, tellAll } from "./fan-out.ts";

export interface MonitoringService extends Named {
	failed(failure: Failure, error: unknown): void | Promise<void>;
	measured(signal: Signal): void | Promise<void>;
}

export const logMonitoring: MonitoringService = {
	name: "log",
	failed: (failure, error) => e(failure, error),
	measured: ({ name, ...facts }) => d(name, facts),
};

export function monitoringOf(services: readonly MonitoringService[]): Monitoring {
	const failed = (failure: Failure, error: unknown) => tellAll(services, (service) => service.failed(failure, error));
	return {
		failed,
		measured: (signal) => tellAll(services, (service) => service.measured(signal)),
		watch: (failure, work) => {
			work.catch((error: unknown) => failed(failure, error));
		},
	};
}

export function reportCrashes(monitoring: Pick<Monitoring, "failed">): void {
	addEventListener("error", ({ error }) => monitoring.failed("app.crash", error));
	addEventListener("unhandledrejection", ({ reason }) => monitoring.failed("app.crash", reason));
}
