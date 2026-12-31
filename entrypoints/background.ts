import { defineBackground } from "wxt/utils/define-background";
import { serveMessages } from "../src/platform/messenger.ts";
import { reportCrashes } from "../src/platform/monitoring.ts";
import { wireBackground } from "../src/wiring/background.ts";
import { startLog } from "../src/wiring/log.ts";

export default defineBackground(() => {
	startLog();
	const services = wireBackground();
	reportCrashes(services.monitoring);
	serveMessages(services);
});
