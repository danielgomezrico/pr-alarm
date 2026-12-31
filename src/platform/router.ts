import { addressOf, type Router } from "../core/pages.ts";
import { textOf } from "./address-bar.ts";
import type { Extension } from "./browser.ts";

export const tabRouter = (extension: Pick<Extension, "openTab">): Router => ({
	go: (page) => extension.openTab(textOf(addressOf(page))),
});
