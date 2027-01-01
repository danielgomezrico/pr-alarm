import { evidenceAt } from "./alarm-collector.ts";
import {
	ACCESS_CHECK,
	ASSERTION,
	CATCH,
	INSTALL_SCRIPT,
	NET_NEW,
	RISKY_ROWS,
	SECRETS,
	SKIPPED_TEST,
} from "./alarm-patterns.ts";
import type { FixedId } from "./alarm-rules.ts";
import type { AlarmScan, Balance } from "./alarm-scan.ts";
import { exportedNames } from "./exported-names.ts";
import type { Bucket, Evidence, FileView, Line } from "./types.ts";

const READ_FOR_RISKS: ReadonlySet<Bucket> = new Set(["config", "infra", "schema", "dependencies"]);
const PACKAGE_JSON = /(^|\/)package\.json$/;

export interface RowSummary {
	first: Line | undefined;
	isLive: boolean;
}

export const isCode = (view: FileView): boolean => view.bucket === "production" || view.selfDeclared;

export function scanRows(scan: AlarmScan, view: FileView): RowSummary {
	let first: Line | undefined;
	let isLive = false;
	const net = new NetNewRows();
	for (const line of view.hunks.flat()) {
		if (holdsSecret(line)) scan.alarms.add("secret", evidenceAt(view, line));
		if (line.bucket === "tests") scanTestRow(scan, view, line);
		else if (line.noise !== "comment" && line.noise !== "whitespace") {
			first ??= line;
			if (line.noise === "moved") continue;
			isLive = true;
			scanLiveRow(scan, view, line, net);
		}
	}
	for (const [id, evidence] of net.left()) scan.alarms.add(id, evidence);
	return { first, isLive };
}

const holdsSecret = ({ kind, text }: Line): boolean =>
	kind === "add" && SECRETS.test(text) && !text.includes("EXAMPLE");

function weigh(balance: Balance, view: FileView, line: Line): void {
	if (line.kind === "add") balance.added++;
	else balance.removed.push(evidenceAt(view, line));
}

function scanTestRow(scan: AlarmScan, view: FileView, line: Line): void {
	if (ASSERTION.test(line.text)) weigh(scan.checks, view, line);
	if (line.kind === "add" && SKIPPED_TEST.test(line.text)) scan.alarms.add("tests-weakened", evidenceAt(view, line));
}

function scanLiveRow(scan: AlarmScan, view: FileView, line: Line, net: NetNewRows): void {
	if (line.kind === "add" && PACKAGE_JSON.test(view.file.path) && INSTALL_SCRIPT.test(line.text))
		scan.alarms.add("install-script", evidenceAt(view, line));
	if (isCode(view) || READ_FOR_RISKS.has(view.bucket)) scanRisks(scan, view, line, net);
	if (isCode(view)) scanCodeRow(scan, view, line);
}

function scanRisks(scan: AlarmScan, view: FileView, line: Line, net: NetNewRows): void {
	for (const { id, pattern } of RISKY_ROWS) {
		const isNet = NET_NEW.has(id);
		if ((line.kind !== "add" && !isNet) || !pattern.test(line.text)) continue;
		if (isNet) net.count(id, line, evidenceAt(view, line));
		else scan.alarms.add(id, evidenceAt(view, line));
	}
}

function scanCodeRow(scan: AlarmScan, view: FileView, line: Line): void {
	const { kind, text } = line;
	if (ACCESS_CHECK.test(text)) scan.alarms.add("access-check", evidenceAt(view, line));
	if (CATCH.test(text)) weigh(scan.catches, view, line);
	for (const name of exportedNames(text)) {
		if (kind === "add") scan.keptExports.add(name);
		else scan.goneExports.push({ view, line, name });
	}
}

class NetNewRows {
	private readonly removed = new Map<FixedId, number>();
	private readonly added: (readonly [FixedId, Evidence])[] = [];

	count(id: FixedId, line: Line, evidence: Evidence): void {
		if (line.kind === "add") this.added.push([id, evidence]);
		else this.removed.set(id, (this.removed.get(id) ?? 0) + 1);
	}

	left(): (readonly [FixedId, Evidence])[] {
		const removed = new Map(this.removed);
		return this.added.filter(([id]) => {
			const before = removed.get(id) ?? 0;
			removed.set(id, before - 1);
			return before <= 0;
		});
	}
}
