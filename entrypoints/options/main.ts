import { reportCrashes } from "../../src/platform/monitoring.ts";
import { startLog } from "../../src/wiring/log.ts";
import { wireSettings } from "../../src/wiring/settings.ts";

startLog();
const { monitoring, settingsPage } = wireSettings();
reportCrashes(monitoring);
monitoring.watch("page.load", settingsPage.open());
