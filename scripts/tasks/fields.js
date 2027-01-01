import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PUBLIC = new Set([
	"_type",
	"id",
	"title",
	"description",
	"acceptance_criteria",
	"status",
	"priority",
	"issue_type",
	"labels",
	"spec_id",
	"close_reason",
	"created_at",
	"updated_at",
	"started_at",
	"closed_at",
	"dependencies",
]);

const isPublic = ([name]) => PUBLIC.has(name);
const isPrivate = ([name]) => !PUBLIC.has(name);
const fieldsOf = (ticket, wanted) => Object.fromEntries(Object.entries(ticket ?? {}).filter(wanted));
const ticketsIn = (text) =>
	text
		.split("\n")
		.filter(Boolean)
		.map((row) => JSON.parse(row));

const MODES = {
	"to-git": (tickets) => tickets.map((ticket) => fieldsOf(ticket, isPublic)),
	"from-git": (tickets) => {
		const local = new Map(
			ticketsIn(execFileSync("bd", ["export"], { encoding: "utf8", maxBuffer: 1 << 26 })).map((t) => [t.id, t]),
		);
		return tickets.map((ticket) => ({ ...fieldsOf(local.get(ticket.id), isPrivate), ...ticket }));
	},
};

const mode = MODES[process.argv[2]];
if (!mode) throw new Error("Say to-git or from-git.");
for (const ticket of mode(ticketsIn(readFileSync(0, "utf8")))) console.log(JSON.stringify(ticket));
