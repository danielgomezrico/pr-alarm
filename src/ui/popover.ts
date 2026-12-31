const WIDTH = 480;
const MARGIN = 16;
const GAP = 6;

function place(panel: HTMLElement, anchor: HTMLElement): void {
	const at = anchor.getBoundingClientRect();
	const width = Math.min(WIDTH, innerWidth - 2 * MARGIN);
	const left = Math.max(MARGIN, Math.min(at.left, innerWidth - width - MARGIN));
	panel.style.top = `${at.bottom + scrollY + GAP}px`;
	panel.style.left = `${left + scrollX}px`;
}

export function connect(panel: HTMLElement, anchor: HTMLElement): void {
	const onKey = ({ key }: KeyboardEvent) => {
		if (!panel.isConnected) removeEventListener("keydown", onKey, true);
		else if (key === "Escape") panel.hidePopover();
	};
	panel.addEventListener("beforetoggle", ({ newState }) => {
		const isOpen = newState === "open";
		anchor.setAttribute("aria-expanded", String(isOpen));
		if (!isOpen) {
			removeEventListener("keydown", onKey, true);
			return;
		}
		addEventListener("keydown", onKey, true);
		place(panel, anchor);
	});
}
