import { group } from "./pieces.ts";

const GO_NAME = /^(?:func(?: \([^)]*\))?|type) ([A-Z]\w*)/;
const STAR_SOURCE = /^\s*export\s+\*.*from\s*(["'][^"']+["'])/;
const NAMED =
	/^\s*export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|var|function\*?|class|interface|type|enum|namespace)\s+([\w$]+)/;
const RUST_NAME = /^pub\s+(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|const|type|mod)\s+(\w+)/;
const OPEN_NAME =
	/^\s*(?:public|open)\s+(?:(?:final|static|class|indirect|abstract|sealed|data|suspend|inline|override)\s+)*(?:func|fun|struct|enum|protocol|actor|interface|object|typealias)\s+(\w+)/;
const OPEN_CLASS = /^\s*(?:public|open)\s+(?:final\s+)?class\s+(\w+)/;

export function exportedNames(row: string): string[] {
	const list = /^\s*(?:export|pub use)\b[^{]*\{([^}]*)\}/.exec(row);
	if (list && !/^\s*export\s+(default\s+)?(const|function|class|interface|enum|async|abstract)/.test(row))
		return group(list, 1).split(",").map(nameOutside).filter(Boolean);
	const found =
		GO_NAME.exec(row) ??
		STAR_SOURCE.exec(row) ??
		NAMED.exec(row) ??
		RUST_NAME.exec(row) ??
		OPEN_NAME.exec(row) ??
		OPEN_CLASS.exec(row);
	return found ? [group(found, 1)] : [];
}

const nameOutside = (part: string): string =>
	part
		.trim()
		.replace(/^type\s/, "")
		.replace(/.*\sas\s/, "")
		.trim();
