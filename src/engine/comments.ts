import { BLOCK_COMMENTS, extension, FIXED_FORTRAN, LINE_COMMENTS, SLASH } from "./languages.ts";
import type { DiffLine } from "./types.ts";

const PRAGMA = /^\{-#/;
const INTERPOLATION = /^#\{/;
const HASH_FILE = /(^|\/)(Dockerfile|Makefile|justfile|CODEOWNERS|Gemfile|CMakeLists\.txt)/;
const FORTRAN_COMMENT = /^[*cC!]/;
const DIRECTIVE =
	/@ts-|eslint|swiftlint:|shellcheck |@phpstan|@psalm|luacheck:|\bpyright:|clj-kondo\/|hlint ignore|credo:|biome-|prettier-ignore|noqa|nosec|NOSONAR|type:\s*ignore|pylint|rubocop|pragma|go:|\+build|istanbul|c8 ignore|v8 ignore|ignore(_for_file)?:|noinspection|nolint|^\s*#!|webpack\w+:|@vite-ignore|^\s*#\s*(syntax|escape)=|frozen_string_literal|swift-tools-version|^\s*#Requires|^\s*#' @|^\s*\{-#|^%<|^\s*[!cC*]\$/i;

interface Syntax {
	starts: string[];
	blocks: (readonly [open: string, close: string])[];
	hasSlash: boolean;
	isFixedFortran: boolean;
}

function syntaxOf(path: string): Syntax | null {
	const ext = extension(path);
	const starts = LINE_COMMENTS.filter(([, extensions]) => extensions.has(ext)).map(([start]) => start);
	if (HASH_FILE.test(path)) starts.push("#");
	const blocks = BLOCK_COMMENTS.filter(([, , extensions]) => extensions.has(ext)).map(
		([open, close]) => [open, close] as const,
	);
	const isFixedFortran = FIXED_FORTRAN.has(ext);
	if (!starts.length && !blocks.length && !isFixedFortran) return null;
	return { starts, blocks, hasSlash: SLASH.has(ext), isFixedFortran };
}

export function markComments(path: string, hunk: readonly DiffLine[]): boolean[] {
	const syntax = syntaxOf(path);
	if (!syntax) return hunk.map(() => false);
	let closer: string | null = null;
	return hunk.map(({ text }, at) => {
		const row = text.trim();
		if (!row) return false;
		const block = closer === null ? openedBlock(row, syntax) : { close: closer, from: 0 };
		if (!block) return isCommentRow(hunk, at, syntax) && !DIRECTIVE.test(text);
		const end = row.indexOf(block.close, block.from);
		closer = end < 0 ? block.close : null;
		return (end < 0 || end + block.close.length === row.length) && !DIRECTIVE.test(text);
	});
}

function openedBlock(row: string, { blocks }: Syntax): { close: string; from: number } | null {
	const block = PRAGMA.test(row) ? undefined : blocks.find(([open]) => row.startsWith(open));
	return block ? { close: block[1], from: block[0].length } : null;
}

function isCommentRow(hunk: readonly DiffLine[], at: number, syntax: Syntax): boolean {
	const text = hunk[at]?.text ?? "";
	const row = text.trim();
	if (syntax.starts.some((start) => row.startsWith(start))) return !INTERPOLATION.test(row);
	if (syntax.isFixedFortran && FORTRAN_COMMENT.test(text)) return true;
	return syntax.hasSlash && row.startsWith("*") && closesComment(hunk, at);
}

function closesComment(hunk: readonly DiffLine[], from: number): boolean {
	for (let at = from; at < hunk.length; at++) {
		const row = hunk[at]?.text.trim() ?? "";
		if (!row.startsWith("*")) return false;
		if (row.endsWith("*/")) return true;
	}
	return false;
}
