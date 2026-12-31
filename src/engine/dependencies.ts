import { READERS, type Reader } from "./manifests.ts";
import type { DiffFile, DiffLine, Hunk } from "./types.ts";

const NOT_A_PACKAGE = new Set(
	"version node npm pnpm yarn bun vscode edition rust-version requires-python python sdk $schema name elm-version gleam lua ocaml dune crystal minimum_otp_vsn dependencies paths R target-version php".split(
		" ",
	),
);
const SECTION_START = [
	/^\s*"([^"]+)"\s*:\s*[[{]/,
	/^\s*\[+([^\]"]+)\]+\s*(?:#.*)?$/,
	/^\s*([\w-]+)\s*=\s*\[\s*$/,
	/^([\w-]+):(?:\s|$)/,
	/^\s*\((depends|depopts|conflicts)\b/,
];
const SECTION_END = /^\s*[\]})]+,?\s*$/;
const TOML = /\.toml$|(^|\/)Pipfile$/;

export interface DependencyRows {
	added: [DiffLine, string][];
	known: Set<string>;
}

interface Place {
	table: string;
	section: string;
}

export function readDependencies(file: DiffFile): DependencyRows {
	const rows: DependencyRows = { added: [], known: new Set() };
	const reader = READERS.find((candidate) => candidate.file.test(file.path));
	if (reader) for (const hunk of file.hunks) readHunk(hunk, reader, TOML.test(file.path), rows);
	return rows;
}

function readHunk(hunk: Hunk, reader: Reader, isToml: boolean, rows: DependencyRows): void {
	const place: Place = { table: "", section: sectionIn(hunk.section) || foreignStart(hunk, reader) };
	for (const line of hunk.lines) {
		const start = sectionIn(line.text);
		if (start && /^\s*\[/.test(line.text)) place.table = start;
		place.section = start || place.section;
		readRow(line, reader, isToml, place, rows);
		if (!start && SECTION_END.test(line.text)) place.section = "";
	}
}

function foreignStart({ lines }: Hunk, { foreign }: Reader): string {
	const border = lines.findIndex(({ text }) => sectionIn(text) || SECTION_END.test(text));
	const start = border < 0 ? lines : lines.slice(0, border);
	return start.some(({ text }) => foreign?.test(text)) ? "overrides" : "";
}

function readRow(line: DiffLine, reader: Reader, isToml: boolean, place: Place, rows: DependencyRows): void {
	const { kind, text } = line;
	if (kind === "add") {
		const name = isIndirect(text) ? null : addedName(text, reader, place, isToml);
		if (name) rows.added.push([line, name]);
		return;
	}
	const name = nameIn(text, reader.row) ?? nameIn(text, reader.bare) ?? nameIn(text, reader.plain);
	if (name) rows.known.add(name);
}

function addedName(row: string, reader: Reader, { table, section }: Place, isToml: boolean): string | null {
	const isInside = !reader.sections || reader.sections.test(section) || reader.sections.test(table);
	const hasPlace = Boolean(isToml ? table : section);
	const name = !hasPlace || isInside ? nameIn(row, reader.row) : null;
	if (name) return name;
	return (section || table) && isInside ? nameIn(row, reader.bare) : null;
}

const isIndirect = (row: string): boolean => row.includes("// indirect");

function nameIn(row: string, pattern?: RegExp): string | null {
	const found = pattern?.exec(row);
	const name = found?.[1] ?? found?.[2];
	return name && !NOT_A_PACKAGE.has(name) ? name : null;
}

function sectionIn(row: string): string {
	for (const pattern of SECTION_START) {
		const name = pattern.exec(row)?.[1];
		if (name) return name;
	}
	return "";
}
