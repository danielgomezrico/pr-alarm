import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const SHAPES = {
	"private key": /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----\s*(?:\\n)?[A-Za-z0-9+/]{16,}/,
	"GitHub token": /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})/,
	"AWS key": /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/,
	"Google key": /\bAIza[\w-]{35}\b/,
	"API key": /\bsk[-_](?:ant-|live_|proj-)?[A-Za-z0-9_-]{24,}/,
	"1Password token": /\bops_[A-Za-z0-9+/=_-]{40,}/,
	"value of a secret":
		/(?:api_?key|token|secret|password)["']?\s*[:=]\s*["'](?=[^"']*\d)[A-Za-z0-9+/_-]{24,}={0,2}["']/i,
};
const NEVER_IN_GIT = /(^|\/)(\.env(?!\.example$)[^/]*|[^/]+\.(pem|key|p12|jks))$/;
const NOT_TEXT = /\.(png|webp|woff2|ico)$|(^|\/)pnpm-lock\.yaml$/;

export function secretsIn(file, text) {
	if (NEVER_IN_GIT.test(file))
		return [`${file}:1: this file never goes in git. Remove it with: git rm --cached ${file}`];
	return text.split("\n").flatMap((line, at) =>
		Object.entries(SHAPES)
			.filter(([, shape]) => shape.test(line))
			.map(
				([name]) =>
					`${file}:${at + 1}: ${name}. Put it in the vault of scripts/secrets/vault with its reference in a set there, and rotate it`,
			),
	);
}

if (process.argv[1]?.endsWith("scripts/check/secrets.js")) {
	const list = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" });
	const files = list.split("\n").filter((file) => file && !NOT_TEXT.test(file));
	const found = files.flatMap((file) => {
		try {
			return secretsIn(file, readFileSync(file, "utf8"));
		} catch (error) {
			if (error.code === "ENOENT" || error.code === "EISDIR") return [];
			throw error;
		}
	});
	console.log(found.join("\n") || `No secret in ${files.length} files.`);
	process.exitCode = found.length ? 1 : 0;
}
