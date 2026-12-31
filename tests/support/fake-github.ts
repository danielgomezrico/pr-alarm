import type { Http, HttpAnswer } from "../../src/core/http.ts";

export const WEB = "github.com";
export const API = "api.github.com";

export class FakeGitHub implements Http {
	readonly asked: string[] = [];
	readonly headers: Readonly<Record<string, string>>[] = [];
	private readonly answers = new Map<string, HttpAnswer>();

	answers200(host: string, body: string): this {
		this.answers.set(host, { status: 200, body });
		return this;
	}

	refuses(host: string, status: number): this {
		this.answers.set(host, { status, body: "" });
		return this;
	}

	goesOffline(): this {
		this.answers.clear();
		return this;
	}

	async get(url: string, headers: Readonly<Record<string, string>> = {}): Promise<HttpAnswer> {
		const { hostname } = new URL(url);
		this.asked.push(hostname);
		this.headers.push(headers);
		const answer = this.answers.get(hostname);
		if (!answer) throw new Error("offline");
		return answer;
	}
}
