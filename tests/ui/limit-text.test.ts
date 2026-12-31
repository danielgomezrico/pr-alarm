import { expect, it } from "vitest";
import { RULE_BOOK } from "../../src/core/rule-book.ts";
import { limitText } from "../../src/ui/settings/limit-text.ts";
import { someSettings } from "../support/mothers/settings.ts";

const subject = (threshold: number, mutedAlarms: string[] = []) =>
	limitText(RULE_BOOK.adding, someSettings({ threshold, mutedAlarms }));
const allBut = (id: string) => RULE_BOOK.adding.map((rule) => rule.id).filter((one) => one !== id);

it.each([
	[7, [], "Each rule counts once. No rule reaches 7 alone."],
	[6, [], "Each rule counts once. The highlighted one can reach 6 alone."],
	[5, [], "Each rule counts once. The 2 highlighted ones can reach 5 alone."],
	[2, allBut("config"), "The rules turned on add up to 1 at most, so points alone never reach 2."],
])("limit %i", (threshold, muted, text) => {
	expect(subject(threshold, muted)).toBe(text);
});
