export type Page = { name: "settings"; repo: string };

export interface Address {
	path: string;
	query: Readonly<Record<string, string>>;
}

export interface Router {
	go(page: Page): Promise<void>;
}

const SETTINGS = "/options.html";

export const addressOf = ({ repo }: Page): Address => ({ path: SETTINGS, query: { repo } });

export const pageAt = ({ path, query }: Address): Page | undefined =>
	path === SETTINGS ? { name: "settings", repo: query.repo ?? "" } : undefined;
