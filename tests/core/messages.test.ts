import { expect, it } from "vitest";
import { readMessage } from "../../src/core/messages.ts";
import { aPull, aRequest } from "../support/mothers/pulls.ts";

const report = (over: object) => ({ type: "report", request: { ...aRequest(), ...over } });
const prefetch = (over: object) => ({ type: "prefetch", pr: { ...aPull(), ...over } });

it.each([
	["no owner", prefetch({ owner: undefined })],
	["a repository that is no text", prefetch({ repo: 1 })],
	["no number", prefetch({ number: undefined })],
	["a negative number", prefetch({ number: -1 })],
	["a number that is text", prefetch({ number: "7" })],
	["half a number", prefetch({ number: 1.5 })],
	["no pull request", { type: "prefetch" }],
	["a request with no pull request", report({ pr: null })],
	["a commit that is no text", report({ head: 1 })],
	["no commit at all", report({ head: undefined })],
	["no count of files", report({ expectedFiles: undefined })],
	["a negative count of files", report({ expectedFiles: -1 })],
	["no request", { type: "report" }],
	["no page", { type: "go" }],
	["an unknown page", { type: "go", page: { name: "profile", repo: "o/r" } }],
	["a page with no repository", { type: "go", page: { name: "settings" } }],
	["a whole request of no type", { ...report({}), type: undefined }],
	["a whole pull request of another type", { ...prefetch({}), type: "report" }],
	["a whole page of another type", { type: "prefetch", page: { name: "settings", repo: "o/r" } }],
	["no object", "report"],
	["nothing", null],
])("%s is no message", (_name, message) => {
	expect(readMessage(message)).toBeUndefined();
});

it("a request without refresh does not refresh", () => {
	expect(readMessage(report({}))).toEqual(report({ refresh: false }));
});

it("a page of the settings of all repositories has an empty repository", () => {
	const message = { type: "go", page: { name: "settings", repo: "" } };
	expect(readMessage(message)).toEqual(message);
});
