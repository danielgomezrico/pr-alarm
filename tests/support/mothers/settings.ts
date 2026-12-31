import { RULE_BOOK } from "../../../src/core/rule-book.ts";
import { EMPTY_SETTINGS, type Settings, type StoredSettings } from "../../../src/core/settings.ts";
import { gen } from "../property.ts";
import { paths } from "./diffs.ts";

export const someSettings = (over: Partial<Settings> = {}): Settings => ({ ...EMPTY_SETTINGS.everywhere, ...over });

export const storedSettings = (over: Partial<StoredSettings> = {}): StoredSettings => ({ ...EMPTY_SETTINGS, ...over });

const RULE_IDS = [...RULE_BOOK.always, ...RULE_BOOK.adding].map(({ id }) => id);

export const manySettings = gen.object({
	threshold: gen.int(1, 50),
	paths: gen.list(gen.object({ glob: paths, bucket: gen.either(...RULE_BOOK.buckets) }), 0, 3),
	mutedAlarms: gen.map(gen.list(gen.either(...RULE_IDS), 0, 8), (ids) => [...new Set(ids)]),
});
export const repoNames = gen.word(/^[a-z]{1,8}\/[a-z]{1,8}$/);
export const manyStored = gen.map(
	gen.tuple(manySettings, gen.list(gen.tuple(repoNames, manySettings), 0, 4)),
	([everywhere, repos]) => storedSettings({ everywhere, repos: Object.fromEntries(repos) }),
);
