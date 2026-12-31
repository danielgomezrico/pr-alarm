import { join } from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

export type Spot =
	| { role: Parameters<Page["getByRole"]>[0]; name?: string | RegExp }
	| { label: string }
	| { text: string }
	| { css: string };

const HIDE_FACES = 'img[class*="avatar" i], img[data-component="Avatar"] { visibility: hidden !important; }';

export class Screen {
	private readonly page: Page;

	constructor(page: Page) {
		this.page = page;
	}

	private find(spot: Spot): Locator {
		if ("role" in spot) return this.page.getByRole(spot.role, spot.name === undefined ? {} : { name: spot.name });
		if ("label" in spot) return this.page.getByLabel(spot.label);
		return "text" in spot ? this.page.getByText(spot.text) : this.page.locator(spot.css);
	}

	opens = (address: string) => this.page.goto(address, { waitUntil: "domcontentloaded" });
	reload = () => this.page.reload();
	isAt = (address: string) => expect(this.page).toHaveURL(address);
	tap = (spot: Spot) => this.find(spot).click();
	press = (key: string) => this.page.keyboard.press(key);
	async write(spot: Spot, text: string) {
		await this.find(spot).fill(text);
		await this.find(spot).blur();
	}
	choose = (spot: Spot, option: string) => this.find(spot).selectOption(option);
	uncheck = (spot: Spot) => this.find(spot).uncheck();
	sees = (spot: Spot) => expect(this.find(spot).first()).toBeVisible();
	misses = (spot: Spot) => expect(this.find(spot).first()).toBeHidden();
	counts = (spot: Spot, times: number) => expect(this.find(spot)).toHaveCount(times);
	reads = (spot: Spot, text: string | RegExp) => expect(this.find(spot).first()).toContainText(text);
	holds = (spot: Spot, value: string) => expect(this.find(spot)).toHaveValue(value);
	isUnchecked = (spot: Spot) => expect(this.find(spot)).not.toBeChecked();
	has = (spot: Spot, attribute: string, value: string | RegExp) =>
		expect(this.find(spot).first()).toHaveAttribute(attribute, value);
	isWiderThan = (spot: Spot, width: number) =>
		expect.poll(async () => (await this.find(spot).first().boundingBox())?.width ?? 0).toBeGreaterThan(width);

	cancelsEveryKey = () =>
		this.page.evaluate(() => addEventListener("keydown", (event) => event.preventDefault(), true));
	empties = (id: string) => this.page.evaluate((name) => document.getElementById(name)?.replaceChildren(), id);
	movesTo = (path: string) => this.page.evaluate((next) => history.pushState({}, "", next), path);

	async picture(name: string, { top = 180, height }: { top?: number; height: number }) {
		const folder = process.env.E2E_PICTURES;
		if (!folder) return;
		if (top + height > 860) await this.page.setViewportSize({ width: 1280, height: top + height });
		await this.page.mouse.move(0, 0);
		await this.page.evaluate(() => scrollTo(0, 0));
		await this.page.screenshot({
			path: join(folder, `${name}.png`),
			animations: "disabled",
			style: HIDE_FACES,
			clip: { x: 0, y: top, width: 1260, height },
		});
	}

	close = () => this.page.close();
}
