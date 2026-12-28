/** Loads the built extension in Chromium and checks it on real GitHub. Usage: pnpm e2e [screenshot folder] */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type BrowserContext, chromium, type Page } from "playwright-core";

const shots = process.argv[2];
const extension = resolve(".output/chrome-mv3");
const PR = "https://github.com/refined-github/refined-github/pull/10514";
const RISKY = "https://github.com/microsoft/vscode/pull/354717";
const DOCS = "https://github.com/vitejs/vite/pull/24492";
const POINTS = "https://github.com/vitejs/vite/pull/24468";
const UNREADABLE = "https://github.com/vitejs/vite/pull/24595";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

function findChromium(): string {
	if (process.env.CHROMIUM) return process.env.CHROMIUM;
	const root = join(homedir(), "Library/Caches/ms-playwright");
	const dir = readdirSync(root)
		.filter((d) => /^chromium-\d+$/.test(d))
		.sort()
		.at(-1);
	assert(dir, "No Chromium found; set CHROMIUM to its path");
	const app = readdirSync(join(root, dir)).find((d) =>
		d.startsWith("chrome-mac"),
	);
	const base = join(root, dir, app ?? "");
	const name = readdirSync(base).find((d) => d.endsWith(".app")) ?? "";
	return join(base, name, "Contents/MacOS", name.replace(".app", ""));
}

const badge = (page: Page) => page.locator("[data-pr-alarm] button.badge");
/** Cuts GitHub's own navigation off the top, so pictures start at the pull request title. */
const shot = async (page: Page, name: string, height: number, y = 180) => {
	if (!shots) return;
	await page.evaluate(() => scrollTo(0, 0));
	await page.waitForTimeout(700);
	await page.screenshot({
		path: join(shots, `${name}.png`),
		style:
			'img[class*="avatar" i], img[data-component="Avatar"] { visibility: hidden !important; }',
		clip: { x: 0, y, width: 1260, height },
	});
};

const checks: Record<string, (ctx: BrowserContext) => Promise<void>> = {
	async "conversation page: badge, panel, and GitHub's own header intact"(ctx) {
		const page = await ctx.newPage();
		await page.goto(PR, { waitUntil: "domcontentloaded" });
		await badge(page).waitFor();
		assert.match((await badge(page).textContent()) ?? "", /8 production lines/);
		assert.equal(await page.locator("[data-pr-alarm]").count(), 1);
		const branch = page
			.locator('[class*="summaryContainer"], .gh-header-meta')
			.first();
		assert(
			((await branch.boundingBox())?.width ?? 0) > 500,
			"header text was squeezed",
		);
		await badge(page).click();
		const panel = page.locator("[data-pr-alarm] .panel");
		await panel.waitFor();
		assert.equal(await badge(page).getAttribute("aria-expanded"), "true");
		await shot(page, "no-alarm", 410);
		// GitHub does this on some page loads, which turns off the browser's own dismissal.
		await page.evaluate(() =>
			addEventListener("keydown", (e) => e.preventDefault(), true),
		);
		await page.keyboard.press("Escape");
		await panel.waitFor({ state: "hidden" });
		assert.equal(await badge(page).getAttribute("aria-expanded"), "false");
	},

	async "classic files page: production filter hides and restores"(ctx) {
		const page = await ctx.newPage();
		await page.goto(`${PR}/files`, { waitUntil: "domcontentloaded" });
		const toggle = page.locator("[data-pr-alarm] .toggle");
		await toggle.waitFor();
		const lock = page.locator(
			`#file-tree-item-diff-${sha("package-lock.json")}`,
		);
		assert.equal(await lock.count(), 1);
		await toggle.click();
		await page.waitForFunction(() =>
			document.getElementById("pr-alarm-filter"),
		);
		assert.equal(await lock.isVisible(), false);
		await shot(page, "production-only", 550);
		await toggle.click();
		await page.waitForFunction(
			() => !document.getElementById("pr-alarm-filter"),
		);
	},

	async "risky PR asks for a human and says why"(ctx) {
		const page = await ctx.newPage();
		await page.goto(RISKY, { waitUntil: "domcontentloaded" });
		await badge(page).waitFor();
		assert.match(
			(await badge(page).textContent()) ?? "",
			/Human review advised/,
		);
		await badge(page).click();
		const link = page.locator("[data-pr-alarm] a.where").first();
		assert.match(
			(await link.getAttribute("href")) ?? "",
			/files#diff-[0-9a-f]{64}[LR]\d+$/,
		);
		await shot(page, "human-review", 610);
	},

	async "points alone can ask for a human"(ctx) {
		const page = await ctx.newPage();
		await page.goto(POINTS, { waitUntil: "domcontentloaded" });
		await badge(page).click();
		const panel = page.locator("[data-pr-alarm] .panel");
		assert.match(
			(await badge(page).textContent()) ?? "",
			/Human review advised/,
		);
		assert.match(
			(await panel.textContent()) ?? "",
			/\d+ points\. A human review is advised from 6\./,
		);
		await shot(page, "points", 560);
	},

	async "docs-only PR has no production code"(ctx) {
		const page = await ctx.newPage();
		await page.goto(DOCS, { waitUntil: "domcontentloaded" });
		await badge(page).click();
		assert.match(
			(await badge(page).textContent()) ?? "",
			/No alarm.*no production code/,
		);
		await shot(page, "no-production", 410);
	},

	async "unreadable diff asks for a human"(ctx) {
		const number = UNREADABLE.split("/").at(-1) ?? "";
		await ctx.serviceWorkers()[0]?.evaluate((n) => {
			const real = self.fetch;
			self.fetch = (input, init) =>
				String(input).includes(n)
					? Promise.resolve(new Response("", { status: 429 }))
					: real(input, init);
		}, number);
		const page = await ctx.newPage();
		await page.goto(UNREADABLE, { waitUntil: "domcontentloaded" });
		await badge(page).click();
		assert.match(
			(await badge(page).textContent()) ?? "",
			/Human review advised.*diff not fully read/,
		);
		await page.getByRole("button", { name: "Try again" }).waitFor();
		await shot(page, "unreadable", 410);
	},

	async "react layout: badge, filter, survives a re-render and navigation"(
		ctx,
	) {
		const page = await ctx.newPage();
		const files = ["package-lock.json", "source/x.tsx"];
		await page.route(`${PR}/changes`, (r) =>
			r.fulfill({
				contentType: "text/html",
				body: `<!doctype html><body><div id="slot" data-component="PageHeader.Description" style="display:flex;flex-direction:column"></div>
<ul>${files.map((f) => `<li role="treeitem" id="${f}">${f}</li>`).join("")}</ul>
<div data-testid="progressive-diffs-list">${files.map((f) => `<div class="entry"><div role="region" id="diff-${sha(f)}">${f}</div></div>`).join("")}</div>
<script type="application/json" data-target="react-app.embeddedData">{"payload":{"pullRequestsChangesRoute":{"pullRequest":{"number":10514},"comparison":{"fullDiff":{"headOid":"e814d384a3b75caa596ce508a90418d91fbb7f83"},"selectedRange":null},"diffSummaries":[{},{}]}}}</script></body>`,
			}),
		);
		await page.goto(`${PR}/changes`);
		await badge(page).waitFor();
		const toggle = page.locator("[data-pr-alarm] .toggle");
		await toggle.click();
		const card = page.locator(".entry").first();
		await card.waitFor({ state: "hidden" });
		assert.equal(
			await page.locator('[role=treeitem][id="package-lock.json"]').isVisible(),
			false,
		);
		assert.equal(await page.locator(".entry").nth(1).isVisible(), true);
		await page.evaluate(() =>
			document.getElementById("slot")?.replaceChildren(),
		);
		await badge(page).waitFor();
		await page.evaluate(() =>
			history.pushState({}, "", "/refined-github/refined-github/pulls"),
		);
		await page.locator("[data-pr-alarm]").waitFor({ state: "detached" });
		assert.equal(await page.locator("#pr-alarm-filter").count(), 0);
	},

	async "options: a stricter threshold reaches the open page"(ctx) {
		const page = await ctx.newPage();
		const id = new URL(ctx.serviceWorkers()[0]?.url() ?? "").host;
		await page.goto(
			`chrome-extension://${id}/options.html?repo=facebook/react`,
		);
		await page.locator("select").first().selectOption("facebook/react");
		await page.getByRole("spinbutton").fill("4");
		await page.getByRole("spinbutton").blur();
		await page.getByText("Saved for facebook/react").waitFor();
		await page.getByRole("button", { name: "Add a path" }).click();
		await page.getByLabel("Path pattern").fill("legacy/**");
		await page.getByLabel("Path pattern").blur();
		await page.mouse.move(0, 0);
		if (shots) await page.locator("#toast:not(.shown)").waitFor();
		await page.setViewportSize({ width: 1280, height: 1360 });
		await shot(page, "rules", 1360, 0);
		await page.reload();
		assert.equal(
			await page.locator("select").first().inputValue(),
			"facebook/react",
		);
		assert.equal(await page.getByRole("spinbutton").inputValue(), "4");
		assert.equal(
			await page.getByLabel("Path pattern").inputValue(),
			"legacy/**",
		);
	},
};

/** Settings reach every open page, so these run once the others are done. */
const aloneChecks: typeof checks = {
	async "options: dropping a repository's rules can be undone, and other tabs follow"(
		ctx,
	) {
		const id = new URL(ctx.serviceWorkers()[0]?.url() ?? "").host;
		const url = `chrome-extension://${id}/options.html?repo=vuejs/core`;
		const [page, other] = [await ctx.newPage(), await ctx.newPage()];
		for (const p of [page, other]) {
			await p.goto(url);
			await p.getByLabel("Rules for").selectOption("vuejs/core");
		}
		const infra = "Changes CI, deployment or infrastructure";
		await page.getByRole("checkbox", { name: infra }).uncheck();
		await page.getByText("vuejs/core has its own rules").waitFor();
		await other.getByText("vuejs/core has its own rules").waitFor();
		assert.equal(
			await other.getByRole("checkbox", { name: infra }).isChecked(),
			false,
		);

		await other.getByRole("button", { name: "Raise the limit" }).click();
		await other.getByText("Saved for vuejs/core").waitFor();
		await page.getByText("No rule reaches 7 alone").waitFor();

		await page.getByRole("button", { name: "Use the shared rules" }).click();
		await page.getByText("vuejs/core uses the shared rules").waitFor();
		assert.equal(await page.getByRole("spinbutton").inputValue(), "6");
		await page.getByRole("button", { name: "Undo" }).click();
		await page.getByText("vuejs/core has its own rules").waitFor();
		await page.reload();
		assert.equal(await page.getByRole("spinbutton").inputValue(), "7");
		assert.equal(
			await page.getByRole("checkbox", { name: infra }).isChecked(),
			false,
		);
		await page.close();
		await other.close();
	},

	async "saving rules leaves unrelated pages alone and keeps the filter in step"(
		ctx,
	) {
		const page = await ctx.newPage();
		const save = async (repo: string, threshold: number) => {
			const options = await ctx.newPage();
			const id = new URL(ctx.serviceWorkers()[0]?.url() ?? "").host;
			await options.goto(
				`chrome-extension://${id}/options.html?repo=${encodeURIComponent(repo)}`,
			);
			await options.locator("select").first().selectOption(repo);
			await options.getByRole("spinbutton").fill(String(threshold));
			await options.getByRole("spinbutton").blur();
			await options.getByText(`Saved for ${repo}`).waitFor();
			await options.close();
			await page.waitForTimeout(500);
		};
		// A cold cache, so the page first gets a fresh report and later a stored one.
		await ctx.serviceWorkers()[0]?.evaluate(() =>
			(
				globalThis as unknown as {
					chrome: { storage: { session: { clear(): Promise<void> } } };
				}
			).chrome.storage.session.clear(),
		);
		await page.goto(`${PR}/files`, { waitUntil: "domcontentloaded" });
		const toggle = page.locator("[data-pr-alarm] .toggle");
		const filter = page.locator("#pr-alarm-filter");
		await toggle.click();
		await filter.waitFor({ state: "attached" });
		await badge(page).click();

		await save("facebook/react", 2);
		assert.equal(await toggle.getAttribute("aria-pressed"), "true");
		assert.equal(await filter.count(), 1);
		assert.equal(await badge(page).getAttribute("aria-expanded"), "true");

		await save("refined-github/refined-github", 1);
		await badge(page).filter({ hasText: "advised" }).waitFor();
		assert.equal(await toggle.getAttribute("aria-pressed"), "false");
		assert.equal(await filter.count(), 0);
	},
};

const profile = mkdtempSync(join(tmpdir(), "pr-alarm-"));
const ctx = await chromium.launchPersistentContext(profile, {
	executablePath: findChromium(),
	headless: false,
	viewport: { width: 1280, height: 860 },
	deviceScaleFactor: 2,
	colorScheme: process.env.SCHEME === "dark" ? "dark" : "light",
	args: [
		"--headless=new",
		`--disable-extensions-except=${extension}`,
		`--load-extension=${extension}`,
	],
});
let failed = 0;
try {
	if (!ctx.serviceWorkers().length)
		await ctx.waitForEvent("serviceworker", { timeout: 15_000 });
	ctx.setDefaultTimeout(15_000);
	const run = async ([name, check]: [string, (typeof checks)[string]]) => {
		const t = performance.now();
		try {
			await check(ctx);
			console.log(`ok    ${name} (${Math.round(performance.now() - t)} ms)`);
		} catch (e) {
			failed++;
			console.log(
				`FAIL  ${name}\n      ${String((e as Error).message).slice(0, 600)}`,
			);
		}
	};
	await Promise.all(Object.entries(checks).map(run));
	for (const entry of Object.entries(aloneChecks)) await run(entry);
} finally {
	await ctx.close();
	rmSync(profile, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;
