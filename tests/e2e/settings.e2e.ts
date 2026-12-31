import { scenario } from "./support/scenario.ts";

const INFRA = "Changes CI, deployment or infrastructure";

scenario("the panel leads to the rules of its repository", async ({ reviewer }) => {
	const pull = await reviewer.opens("small");
	await pull.opensThePanel();
	const rules = await reviewer.goesToTheRulesFrom(pull);
	await rules.knows("refined-github/refined-github");
	await rules.usesTheSharedRules();
});

scenario("the rules of a repository are kept", async ({ reviewer }) => {
	const rules = await reviewer.opensTheRulesOf("facebook/react");
	await rules.setsTheLimit(4);
	await rules.addsThePath("legacy/**");
	await rules.picture("rules");
	await rules.reloads();
	await rules.isAbout("facebook/react");
	await rules.limitIs(4);
	await rules.hasThePath("legacy/**");
});

scenario("dropping the rules of a repository can be undone, and other tabs follow", async ({ reviewer }) => {
	const rules = await reviewer.opensTheRulesOf("vuejs/core");
	const other = await reviewer.opensTheRulesOf("vuejs/core");
	await rules.turnsOff(INFRA);
	await rules.hasItsOwnRules();
	await other.hasItsOwnRules();
	await other.hasTurnedOff(INFRA);

	await other.raisesTheLimit();
	await rules.reads("No rule reaches 7 alone");

	await rules.goesBackToTheSharedRules();
	await rules.usesTheSharedRules();
	await rules.limitIs(6);
	await rules.undoes();
	await rules.hasItsOwnRules();
	await rules.reloads();
	await rules.limitIs(7);
	await rules.hasTurnedOff(INFRA);
});

scenario("saved rules reach only the pages of their repository", async ({ reviewer }) => {
	const small = await reviewer.opensTheFilesOf("small");
	const scored = await reviewer.opens("scored");
	await scored.says("Human review advised");
	await small.pressesTheFilter();
	await small.filterIs("on");
	await small.opensThePanel();

	const others = await reviewer.opensTheRulesOf("vitejs/vite");
	await others.setsTheLimit(50);
	await scored.says("No alarm");
	await small.filterIs("on");
	await small.panelIsOpen();

	const own = await reviewer.opensTheRulesOf("refined-github/refined-github");
	await own.setsTheLimit(1);
	await small.says("Human review advised");
	await small.filterIs("off");
});
