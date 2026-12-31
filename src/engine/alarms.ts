import { AlarmCollector, evidenceAt } from "./alarm-collector.ts";
import { API_DUMP, ENTRYPOINT, LOCKFILE, OPAQUE_BINARY } from "./alarm-patterns.ts";
import { type FixedId, pointsAt, SIZE_STEPS, SPREAD_FOLDERS, SPREAD_STEPS, UNTESTED_STEPS } from "./alarm-rules.ts";
import { type AlarmScan, newScan } from "./alarm-scan.ts";
import { isSideProject } from "./classify.ts";
import { readDependencies } from "./dependencies.ts";
import { isSubmodule } from "./marks.ts";
import { isCode, type RowSummary, scanRows } from "./row-alarms.ts";
import { sensitiveTopic } from "./sensitive-topics.ts";
import type { Alarm, Bucket, Count, FileView } from "./types.ts";

const WHOLE_BUCKET: Partial<Record<Bucket, FixedId>> = { schema: "schema", infra: "infra", agents: "agents" };
const PUBLIC_DECLARATION = /^\s*public\s/;

export function raiseAlarms(views: readonly FileView[], effective: Count, testsAdded: number): Alarm[] {
	const scan = newScan(new AlarmCollector());
	for (const view of views) {
		scanFile(scan, view);
		judgeRows(scan, view, scanRows(scan, view));
	}
	judgePackages(scan);
	judgeExports(scan);
	judgeBalance(scan);
	measureChange(scan, effective, testsAdded);
	return scan.alarms.all();
}

function scanFile(scan: AlarmScan, view: FileView): void {
	const { path, binary, status } = view.file;
	if (view.bucket === "dependencies") scanManifest(scan, view);
	if (API_DUMP.test(path)) scanApiDump(scan, view);
	if (view.bucket === "third-party") scan.alarms.add("vendored", { path });
	if (view.bucket === "generated" && LOCKFILE.test(path) && !isSideProject(path)) scan.lockfiles.push(path);
	if ((binary || !view.hunks.length) && OPAQUE_BINARY.test(path) && status !== "deleted")
		scan.alarms.add("opaque-binary", { path });
	if (status === "deleted" && view.bucket === "production") scan.losesProductionFile = true;
}

function scanManifest(scan: AlarmScan, view: FileView): void {
	const { path, status } = view.file;
	scan.hasManifest = true;
	const { added, known } = readDependencies(view.file);
	for (const name of known) scan.knownPackages.add(name);
	for (const [line, name] of added) scan.addedPackages.push({ view, line, name });
	if (status === "added" && isSubmodule(view.file)) scan.alarms.add("new-dependency", { path, detail: path });
}

function scanApiDump(scan: AlarmScan, view: FileView): void {
	const rows = view.hunks.flat();
	const kept = new Set(rows.filter((line) => line.kind === "add").map((line) => line.text.trim()));
	for (const line of rows)
		if (line.kind === "del" && PUBLIC_DECLARATION.test(line.text) && !kept.has(line.text.trim()))
			scan.alarms.add("public-api", evidenceAt(view, line));
}

function judgeRows(scan: AlarmScan, view: FileView, { first, isLive }: RowSummary): void {
	const { path, binary } = view.file;
	const topic = isCode(view) ? sensitiveTopic(path) : null;
	const whole = WHOLE_BUCKET[view.bucket];
	if (first && topic) scan.alarms.add(topic, evidenceAt(view, first));
	if (whole && (first || binary || !view.hunks.length))
		scan.alarms.add(whole, first ? evidenceAt(view, first) : { path });
	if (first && view.bucket === "config") scan.alarms.add("config", evidenceAt(view, first));
	if (isLive && view.bucket === "production") scan.productionFolders.push(path.split("/").slice(0, 2).join("/"));
}

function judgePackages({ alarms, addedPackages, knownPackages }: AlarmScan): void {
	const seen = new Set(knownPackages);
	for (const { view, line, name } of addedPackages) {
		if (seen.has(name)) continue;
		seen.add(name);
		alarms.add("new-dependency", evidenceAt(view, line, name));
	}
}

function judgeExports({ alarms, goneExports, keptExports }: AlarmScan): void {
	for (const { view, line, name } of goneExports)
		if (!keptExports.has(name))
			alarms.add(ENTRYPOINT.test(view.file.path) ? "public-api" : "exports-removed", evidenceAt(view, line, name));
}

function judgeBalance({ alarms, catches, checks, hasManifest, lockfiles, losesProductionFile }: AlarmScan): void {
	if (!losesProductionFile) {
		if (catches.removed.length > catches.added) for (const row of catches.removed) alarms.add("error-handling", row);
		if (checks.removed.length > checks.added) for (const row of checks.removed) alarms.add("tests-weakened", row);
	}
	if (!hasManifest) for (const path of lockfiles) alarms.add("lockfile-only", { path });
}

function measureChange({ alarms, productionFolders }: AlarmScan, effective: Count, testsAdded: number): void {
	const lines = effective.added + effective.deleted;
	const files = productionFolders.length;
	const isWide = new Set(productionFolders).size >= SPREAD_FOLDERS;
	alarms.measure("size", pointsAt(lines, SIZE_STEPS), `${lines} production lines changed`);
	alarms.measure(
		"spread",
		pointsAt(files, SPREAD_STEPS) + (isWide ? 1 : 0),
		`Production changes spread over ${files} files`,
	);
	if (!testsAdded) alarms.measure("no-tests", pointsAt(effective.added, UNTESTED_STEPS));
}
