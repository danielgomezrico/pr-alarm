import type { Address } from "../core/pages.ts";

export const currentAddress = (): string => location.href;

export const textOf = ({ path, query }: Address): string => `${path}?${new URLSearchParams(query)}`;

export function addressIn(text: string): Address {
	const { pathname, searchParams } = new URL(text);
	return { path: pathname, query: Object.fromEntries(searchParams) };
}
