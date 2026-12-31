import * as fc from "fast-check";
import { it } from "vitest";

export type Gen<T> = fc.Arbitrary<T>;

export const gen = {
	either: fc.constantFrom,
	flag: () => fc.boolean(),
	int: (min: number, max: number) => fc.integer({ min, max }),
	json: () => fc.jsonValue({ maxDepth: 3 }),
	list: <T>(of: Gen<T>, minLength: number, maxLength: number) => fc.array(of, { minLength, maxLength }),
	map: <T, R>(of: Gen<T>, make: (value: T) => R) => of.map(make),
	maybe: <T>(of: Gen<T>) => fc.option(of, { nil: null }),
	object: fc.record,
	oneOf: fc.oneof,
	text: (minLength: number, maxLength: number) => fc.string({ minLength, maxLength }),
	anyText: (maxLength: number) => fc.string({ maxLength, unit: "grapheme" }),
	tuple: fc.tuple,
	word: (pattern: RegExp) => fc.stringMatching(pattern),
};

const seed = Number(process.env.PROPERTY_SEED ?? 1);
const numRuns = Number(process.env.PROPERTY_RUNS ?? 100);

export const property = <T>(title: string, inputs: Gen<T>, example: NoInfer<T>, check: (input: T) => void) =>
	it(title, () => fc.assert(fc.property(inputs, check), { examples: [[example]], numRuns, seed }));
