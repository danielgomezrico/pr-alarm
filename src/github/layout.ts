/** Everything that depends on GitHub's markup, one adapter per layout. */
import type { PullRequest } from "../core/pull-request.ts";

export interface PageFacts {
	head: string | null;
	expectedFiles: number;
}

export interface Layout {
	name: "react" | "classic";
	facts(doc: Document, pr: PullRequest): PageFacts;
	/** Element the badge is appended to, once the header exists. */
	header(doc: Document): Element | null;
	showsFiles(doc: Document): boolean;
	/** CSS selectors for a file's diff card and its row in the file tree. */
	fileSelectors(path: string, digest: string): string[];
}

type Json = Record<string, unknown>;
const field = (o: unknown, key: string): unknown =>
	o && typeof o === "object" ? (o as Json)[key] : undefined;

const parsed = new WeakMap<Element, unknown>();

function embeddedPayload(doc: Document): unknown {
	const script = doc.querySelector(
		'script[data-target="react-app.embeddedData"]',
	);
	if (!script) return undefined;
	if (!parsed.has(script)) {
		try {
			parsed.set(script, JSON.parse(script.textContent ?? ""));
		} catch {
			parsed.set(script, undefined);
		}
	}
	return field(parsed.get(script), "payload");
}

const quote = (s: string) => `"${s.replace(/["\\]/g, "\\$&")}"`;

const react: Layout = {
	name: "react",
	// GitHub navigates without a reload and leaves this JSON behind, so the number must match the URL.
	facts(doc, pr) {
		const payload = embeddedPayload(doc);
		const overview = field(
			field(payload, "pullRequestsLayoutRoute"),
			"pullRequest",
		);
		const changes = field(payload, "pullRequestsChangesRoute");
		const facts: PageFacts = { head: null, expectedFiles: 0 };
		if (field(overview, "number") === pr.number) {
			const sha = field(overview, "headSha");
			if (typeof sha === "string") facts.head = sha;
		}
		const comparison = field(changes, "comparison");
		if (
			field(field(changes, "pullRequest"), "number") === pr.number &&
			!field(comparison, "selectedRange")
		) {
			const sha = field(field(comparison, "fullDiff"), "headOid");
			if (typeof sha === "string") facts.head = sha;
			const files = field(changes, "diffSummaries");
			if (Array.isArray(files)) facts.expectedFiles = files.length;
		}
		return facts;
	},
	// The box stacks its children. Its inner row must stay untouched: it does not wrap.
	header: (doc) =>
		doc.querySelector('[data-component="PageHeader.Description"]'),
	showsFiles: (doc) =>
		doc.querySelector('[data-testid="progressive-diffs-list"]') !== null,
	fileSelectors: (path, digest) => [
		`[data-testid="progressive-diffs-list"] > :has(> #diff-${digest})`,
		`[role="treeitem"][id=${quote(path)}]`,
	],
};

const classic: Layout = {
	name: "classic",
	facts: () => ({ head: null, expectedFiles: 0 }),
	header: (doc) => doc.querySelector(".gh-header-meta"),
	showsFiles: (doc) =>
		doc.querySelector(".js-diff-progressive-container") !== null,
	fileSelectors: (_path, digest) => [
		`#diff-${digest}`,
		`#file-tree-item-diff-${digest}`,
	],
};

export function layoutOf(doc: Document): Layout | null {
	return [react, classic].find((l) => l.header(doc)) ?? null;
}

const digests = new Map<string, Promise<string>>();

/** GitHub names each file's anchor after the SHA-256 of its path. */
export function pathDigest(path: string): Promise<string> {
	let d = digests.get(path);
	if (!d) {
		d = crypto.subtle
			.digest("SHA-256", new TextEncoder().encode(path))
			.then((b) =>
				Array.from(new Uint8Array(b), (x) =>
					x.toString(16).padStart(2, "0"),
				).join(""),
			);
		digests.set(path, d);
	}
	return d;
}

export async function lineUrl(
	pr: PullRequest,
	at: { path: string; line?: number; side?: "L" | "R" },
): Promise<string> {
	const line = at.line ? `${at.side ?? "R"}${at.line}` : "";
	return `/${pr.owner}/${pr.repo}/pull/${pr.number}/files#diff-${await pathDigest(at.path)}${line}`;
}
