import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { pathToFileURL } from "node:url";
import { SyntaxKind } from "typescript/ast";
import { finish, listFiles, parse, positionOf, run, walk } from "./source.mjs";

const GLOBS = ["**/*.{ts,mts,cts,tsx,js,mjs,cjs,jsx,css,html,sql,json,jsonc,sh,yaml,yml}"];
const EXCEPT = ["tools/ai/**", "**/node_modules/**", ".beads/**", "pnpm-lock.yaml"];

const SUPPRESSION =
	/^(?:\/\/|\/\*|#|--|<!--)[\s*]*(?:biome-ignore|@ts-(?:expect-error|ignore|nocheck)|shellcheck disable|v8 ignore)/;
const DIRECTIVE =
	/^(?:#!|\/\/\/\s*<reference\s|(?:\/\/|\/\*)[\s*]*(?:@ts-check\b|@vite-ignore\b|[@#]__(?:PURE|NO_SIDE_EFFECTS)__)|#\s*(?:shellcheck|yaml-language-server:))/;
const SHADER =
	/\bvoid\s+main\s*\(|\bgl_(?:FragColor|Position)\b|#include\s*<|\b(?:uniform|varying|attribute|precision)\s+\w+|\b(?:vec|mat)[234]\s*\(/;

const OPAQUE = new Set([
	SyntaxKind.StringLiteral,
	SyntaxKind.NoSubstitutionTemplateLiteral,
	SyntaxKind.TemplateHead,
	SyntaxKind.TemplateMiddle,
	SyntaxKind.TemplateTail,
	SyntaxKind.RegularExpressionLiteral,
	SyntaxKind.JsxText,
]);

const LEXERS = {
	css: /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\(\s*[^"')\s][^)]*\)|(\/\*[\s\S]*?(?:\*\/|$))/g,
	json: /"(?:\\[\s\S]|[^"\\])*"|(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))/g,
	sql: /'(?:''|[^'])*'|"(?:""|[^"])*"|`[^`]*`|\[[^\]]*\]|(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))/g,
	shader: /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))/g,
	markup: /(<!--[\s\S]*?(?:-->|$))/g,
};

function lex(language, text, base = 0) {
	return [...text.matchAll(LEXERS[language])]
		.filter((match) => match[1] !== undefined)
		.map((match) => ({ start: base + match.index, text: match[1] }));
}

function embedded(text, base) {
	if (/<!--[\s\S]*?-->/.test(text)) return lex("markup", text, base).map((c) => ({ ...c, kind: "html-in-string" }));
	if (SHADER.test(text)) return lex("shader", text, base).map((c) => ({ ...c, kind: "glsl" }));
	return [];
}

function script(file, text, base = 0) {
	const found = [];
	const opaque = [];
	const source = parse(file, text);
	walk(source, (node) => {
		if (node.kind === SyntaxKind.TemplateExpression) {
			const parts = [node.head, ...node.templateSpans.map((span) => span.literal)];
			const whole = text.slice(node.getStart(source), node.end);
			if (SHADER.test(whole)) {
				for (const part of parts) {
					const start = part.getStart(source);
					found.push(...lex("shader", text.slice(start, part.end), base + start).map((c) => ({ ...c, kind: "glsl" })));
				}
			} else {
				for (const part of parts) {
					const start = part.getStart(source);
					found.push(...embedded(text.slice(start, part.end), base + start));
				}
			}
		}
		if (!OPAQUE.has(node.kind)) return;
		const start = node.getStart(source);
		opaque.push([start, node.end]);
		if (node.kind === SyntaxKind.StringLiteral || node.kind === SyntaxKind.NoSubstitutionTemplateLiteral) {
			found.push(...embedded(text.slice(start, node.end), base + start));
		}
	});
	opaque.sort((a, b) => a[0] - b[0]);
	let next = 0;
	let at = 0;
	while (at < text.length) {
		while (next < opaque.length && opaque[next][0] < at) next++;
		if (next < opaque.length && opaque[next][0] === at) {
			at = Math.max(opaque[next][1], at + 1);
			continue;
		}
		const pair = text.slice(at, at + 2);
		if (pair !== "//" && pair !== "/*" && !(at === 0 && pair === "#!")) {
			at++;
			continue;
		}
		const close = pair === "/*" ? text.indexOf("*/", at + 2) : text.indexOf("\n", at);
		const width = pair === "/*" ? 2 : 0;
		const end = close < 0 ? text.length : close + width;
		found.push({ start: base + at, text: text.slice(at, end) });
		at = end;
	}
	return found;
}

function markup(file, text) {
	const found = [];
	const block = /<!--[\s\S]*?(?:-->|$)|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
	for (const match of text.matchAll(block)) {
		if (!match[1]) {
			found.push({ start: match.index, text: match[0] });
			continue;
		}
		const base = match.index + match[0].indexOf(">") + 1;
		if (match[1].toLowerCase() === "style") found.push(...lex("css", match[3], base));
		else if (!/type\s*=\s*["']?(?!module|text\/javascript)/i.test(match[2])) {
			found.push(...script(`${file}.js`, match[3], base));
		}
	}
	return found;
}

function shell(text) {
	const found = [];
	const heredocs = [];
	const stack = ["code"];
	let at = 0;
	while (at < text.length) {
		const mode = stack.at(-1);
		const char = text[at];
		if (char === "\\" && mode !== "single") {
			at += 2;
		} else if (mode === "single") {
			if (char === "'") stack.pop();
			at++;
		} else if (char === "$" && text[at + 1] === "{") {
			stack.push("brace");
			at += text[at + 2] === "#" ? 3 : 2;
		} else if (char === "$" && text[at + 1] === "(") {
			stack.push("code");
			at += 2;
		} else if (char === "$" && text[at + 1] === "#") {
			at += 2;
		} else if (mode === "double") {
			if (char === '"') stack.pop();
			at++;
		} else if (char === '"') {
			stack.push("double");
			at++;
		} else if (char === "'") {
			stack.push("single");
			at++;
		} else if (mode === "brace") {
			if (char === "}") stack.pop();
			at++;
		} else if (char === "(") {
			stack.push("code");
			at++;
		} else if (char === ")") {
			if (stack.length > 1) stack.pop();
			at++;
		} else if (char === "#" && (at === 0 || /[\s;&|()]/.test(text[at - 1]))) {
			const line = text.indexOf("\n", at);
			const end = line < 0 ? text.length : line;
			found.push({ start: at, text: text.slice(at, end) });
			at = end;
		} else if (text.startsWith("<<", at) && text[at + 2] !== "<") {
			const open = /^<<(-?)\s*(["']?)([\w.-]+)\2/.exec(text.slice(at));
			if (open) heredocs.push({ word: open[3], tabs: open[1] === "-" });
			at += open ? open[0].length : 2;
		} else if (text.startsWith("<<<", at)) {
			at += 3;
		} else if (char === "\n" && heredocs.length) {
			at++;
			for (const { word, tabs } of heredocs.splice(0)) {
				for (let done = false; !done && at < text.length; ) {
					const line = text.indexOf("\n", at);
					const end = line < 0 ? text.length : line;
					const body = text.slice(at, end);
					done = (tabs ? body.replace(/^\t+/, "") : body) === word;
					at = end + 1;
				}
			}
			at--;
		} else at++;
	}
	return found;
}

function yaml(text) {
	const found = [];
	let offset = 0;
	let scalar = -1;
	let quote = "";
	for (const line of text.split("\n")) {
		const indent = line.search(/\S/);
		const inScalar = scalar >= 0 && (indent < 0 || indent > scalar);
		if (!inScalar) {
			scalar = -1;
			let comment = -1;
			for (let at = 0; at < line.length && comment < 0; at++) {
				const char = line[at];
				if (quote) {
					if (quote === '"' && char === "\\") at++;
					else if (char === quote) quote = "";
				} else if ((char === '"' || char === "'") && /(?:^|[\s[{,:-])$/.test(line.slice(0, at))) quote = char;
				else if (char === "#" && (at === 0 || /\s/.test(line[at - 1]))) comment = at;
			}
			if (comment >= 0) found.push({ start: offset + comment, text: line.slice(comment) });
			const code = comment >= 0 ? line.slice(0, comment) : line;
			if (!quote && /(?:^|[:\s-])[|>][+-]?\d?[+-]?\s*$/.test(code)) scalar = indent;
		}
		offset += line.length + 1;
	}
	return found;
}

const LANGUAGES = {
	".css": (_, text) => lex("css", text),
	".json": (_, text) => lex("json", text),
	".jsonc": (_, text) => lex("json", text),
	".sql": (_, text) => lex("sql", text),
	".html": markup,
	".sh": (_, text) => shell(text),
	".yaml": (_, text) => yaml(text),
	".yml": (_, text) => yaml(text),
};

function kindOf(comment) {
	if (SUPPRESSION.test(comment.text)) return "suppression";
	if (DIRECTIVE.test(comment.text)) return "directive";
	return comment.kind ?? "comment";
}

export function commentsIn(file, text) {
	const read = LANGUAGES[extname(file)] ?? script;
	return read(file, text)
		.sort((a, b) => a.start - b.start)
		.map((comment) => ({
			...comment,
			kind: kindOf(comment),
		}));
}

function main() {
	const given = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
	const files = given.length ? given : listFiles(GLOBS, EXCEPT);
	const findings = [];
	const counts = { suppression: 0, directive: 0 };
	for (const file of files) {
		const text = readFileSync(file, "utf8");
		for (const { start, text: body, kind } of commentsIn(file, text)) {
			if (kind in counts) counts[kind]++;
			if (kind === "directive" || (kind === "suppression" && !process.argv.includes("--suppressions"))) continue;
			const line = body.split("\n")[0].trim();
			const shown = line.length > 80 ? `${line.slice(0, 77)}...` : line;
			findings.push({ file, ...positionOf(text, start), message: `[${kind}] ${shown}` });
		}
	}
	finish(findings, {
		rule: "no-comment",
		fix: "delete each comment. If it says why, put the reason in a decision entry in docs/specs/, or in a name.",
	});
	console.log(`suppressions ${counts.suppression}, directives ${counts.directive}, files ${files.length}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await run(main);
