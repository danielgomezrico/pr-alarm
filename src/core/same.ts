/** Deep equality for plain JSON data. Ignores key order, which browser storage does not keep. */
export function same(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	const keys = Object.keys(a);
	return (
		keys.length === Object.keys(b).length &&
		keys.every(
			(k) =>
				Object.hasOwn(b, k) &&
				same(
					(a as Record<string, unknown>)[k],
					(b as Record<string, unknown>)[k],
				),
		)
	);
}
