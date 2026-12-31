import { type Scored, Shelf, setNamed } from "./shelf.ts";
import { showAlarm, showBucket, showSummary } from "./show-languages.ts";
import { showFalseAlarms, showMisses, showReverts } from "./show-reverts.ts";

const [set, wanted = ""] = process.argv.slice(2);
const [show = "", name = ""] = wanted.split(":");
const chosen = setNamed(set);

const VIEWS: Record<string, (scored: readonly Scored[]) => void> = {
	"": chosen === "reverts" ? showReverts : showSummary,
	misses: showMisses,
	false: showFalseAlarms,
	alarm: (scored) => showAlarm(name, scored),
	bucket: (scored) => showBucket(name, scored),
};

const view = VIEWS[show];
if (!view) throw new Error("SHOW is empty, misses, false, alarm:<id> or bucket:<name>");
view(new Shelf(chosen).scored());
