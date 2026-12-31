import { scenario } from "./support/scenario.ts";

scenario("the badge gives the verdict, and its panel closes even when GitHub cancels the key", async ({ reviewer }) => {
	const pull = await reviewer.opens("small");
	await pull.says(/No alarm.*8 production lines/);
	await pull.hasOneBadge();
	await pull.keepsTheHeaderOfGitHub();
	await pull.opensThePanel();
	await pull.picture("no-alarm", 410);
	await pull.gitHubCancelsEveryKey();
	await pull.closesThePanelWithEscape();
});

scenario("the reviewer sees only production files, and then all of them", async ({ reviewer }) => {
	const pull = await reviewer.opensTheFilesOf("small");
	await pull.shows("package-lock.json");
	await pull.pressesTheFilter();
	await pull.filterIs("on");
	await pull.hides("package-lock.json");
	await pull.picture("production-only", 550);
	await pull.pressesTheFilter();
	await pull.filterIs("off");
	await pull.shows("package-lock.json");
});

scenario("a risky pull request asks for a human and links to the line", async ({ reviewer }) => {
	const pull = await reviewer.opens("risky");
	await pull.says("Human review advised");
	await pull.opensThePanel();
	await pull.linksToTheLine();
	await pull.picture("human-review", 610);
});

scenario("points alone can ask for a human", async ({ reviewer }) => {
	const pull = await reviewer.opens("scored");
	await pull.says("Human review advised");
	await pull.opensThePanel();
	await pull.explains(/\d+ points\. A human review is advised from 6\./);
	await pull.picture("points", 560);
});

scenario("a change of the documentation has no production code", async ({ reviewer }) => {
	const pull = await reviewer.opens("documented");
	await pull.says(/No alarm.*no production code/);
	await pull.opensThePanel();
	await pull.picture("no-production", 410);
});

scenario("a diff that cannot be read asks for a human", async ({ reviewer }) => {
	await reviewer.isRefusedTheDiffOf("huge");
	const pull = await reviewer.opens("huge");
	await pull.says(/Human review advised.*diff not fully read/);
	await pull.opensThePanel();
	await pull.offersAnotherTry();
	await pull.picture("unreadable", 410);
});

scenario("the new layout has a badge and a filter that follow what GitHub does", async ({ reviewer }) => {
	const pull = await reviewer.opensTheNewLayoutOf("small", ["package-lock.json", "source/x.tsx"]);
	await pull.pressesTheFilter();
	await pull.hides("package-lock.json");
	await pull.shows("source/x.tsx");
	await pull.gitHubDrawsItsHeaderAgain();
	await pull.hasOneBadge();
	await pull.gitHubMovesTo("/refined-github/refined-github/pulls");
	await pull.hasNoBadge();
	await pull.leavesNoFilter();
});
