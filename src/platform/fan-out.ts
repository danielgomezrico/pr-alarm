import { e } from "../log/log.ts";

export interface Named {
	readonly name: string;
}

export function tellAll<Service extends Named>(
	services: readonly Service[],
	tell: (service: Service) => unknown,
): void {
	for (const service of services) {
		const failed = (error: unknown) => e("a service failed", error, { service: service.name });
		try {
			Promise.resolve(tell(service)).catch(failed);
		} catch (error) {
			failed(error);
		}
	}
}
