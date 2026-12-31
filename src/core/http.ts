export interface HttpAnswer {
	status: number;
	body: string;
}

export interface Http {
	get(url: string, headers?: Readonly<Record<string, string>>): Promise<HttpAnswer>;
}
