import { button, h } from "../dom.ts";

const HOVER_MS = 1000;
const SHORT_MS = 2500;
const LONG_MS = 8000;

export class Toast {
	private timer: ReturnType<typeof setTimeout> | undefined;
	private readonly root: HTMLElement;

	constructor(root: HTMLElement) {
		this.root = root;
	}

	say(text: string, undo?: () => void): void {
		clearTimeout(this.timer);
		this.root.replaceChildren(h("span", {}, text), undo ? button({ click: undo }, "Undo") : "");
		this.root.classList.add("shown");
		this.timer = setTimeout(this.hide, undo ? LONG_MS : SHORT_MS);
	}

	dropUndo(): void {
		this.root.querySelector("button")?.remove();
	}

	private readonly hide = (): void => {
		if (this.root.matches(":hover, :focus-within")) {
			this.timer = setTimeout(this.hide, HOVER_MS);
			return;
		}
		this.root.classList.remove("shown");
		this.dropUndo();
	};
}
