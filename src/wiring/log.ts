import { setUpLog } from "../log/log.ts";

export function startLog(): void {
	setUpLog({ level: import.meta.env.DEV ? "d" : "w" });
}
