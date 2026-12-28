/**
 * Downloads recent merged PR diffs from repos in many languages (needs `gh` signed in).
 * Usage: node scripts/languages-fetch.ts [per repo] [set] [newest PRs to skip] */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";

const run = promisify(execFile);
const PER_REPO = Number(process.argv[2] ?? 6);
const DIR = `.calibration/${process.argv[3] ?? "languages"}`;
const SKIP = Number(process.argv[4] ?? 0);
const CANDIDATES = 40;
const MAX_FILES = 300;
const PARALLEL = 16;

const REPOS: Record<string, string> = {
	javascript: "expressjs/express webpack/webpack mrdoob/three.js",
	typescript: "microsoft/vscode excalidraw/excalidraw calcom/cal.com",
	vue: "element-plus/element-plus nuxt/ui",
	svelte: "sveltejs/kit immich-app/immich",
	astro: "withastro/starlight withastro/astro",
	css: "twbs/bootstrap picocss/pico",
	python: "django/django pallets/flask fastapi/fastapi",
	jupyter: "huggingface/transformers scikit-learn/scikit-learn",
	java: "spring-projects/spring-boot apache/kafka elastic/elasticsearch",
	kotlin: "square/okhttp thunderbird/thunderbird-android ktorio/ktor",
	groovy: "gradle/gradle nextflow-io/nextflow",
	scala: "apache/spark scala/scala3 akka/akka-core",
	clojure: "metabase/metabase clojure-emacs/cider-nrepl",
	swift: "Alamofire/Alamofire vapor/vapor wikimedia/wikipedia-ios",
	objc: "SDWebImage/SDWebImage facebook/facebook-ios-sdk",
	c: "redis/redis curl/curl git-for-windows/git",
	cpp: "bitcoin/bitcoin godotengine/godot electron/electron",
	csharp: "dotnet/aspnetcore jellyfin/jellyfin PowerShell/PowerShell",
	fsharp: "dotnet/fsharp fsprojects/Paket",
	vbnet: "dotnet/winforms",
	go: "kubernetes/kubernetes cli/cli gin-gonic/gin",
	rust: "tokio-rs/tokio BurntSushi/ripgrep astral-sh/ruff",
	ruby: "rails/rails mastodon/mastodon jekyll/jekyll",
	php: "laravel/framework symfony/symfony WordPress/gutenberg",
	perl: "Perl/perl5 exiftool/exiftool",
	lua: "Kong/kong nvim-telescope/telescope.nvim koreader/koreader",
	vim: "neovim/neovim vim/vim",
	shell: "ohmyzsh/ohmyzsh nvm-sh/nvm acmesh-official/acme.sh",
	powershell: "ScoopInstaller/Scoop dataplat/dbatools",
	dart: "flutter/packages flame-engine/flame AppFlowy-IO/AppFlowy",
	elixir: "phoenixframework/phoenix elixir-lang/elixir plausible/analytics",
	erlang: "erlang/otp rabbitmq/rabbitmq-server",
	gleam: "gleam-lang/stdlib gleam-lang/gleam",
	haskell: "haskell/cabal PostgREST/postgrest",
	ocaml: "ocaml/dune ocaml/ocaml",
	elm: "elm/compiler rtfeldman/elm-css",
	purescript: "purescript/purescript",
	r: "tidyverse/ggplot2 rstudio/shiny",
	julia: "JuliaLang/julia SciML/DifferentialEquations.jl",
	fortran: "Reference-LAPACK/lapack fortran-lang/stdlib",
	zig: "tigerbeetle/tigerbeetle zigtools/zls",
	nim: "nim-lang/Nim status-im/nimbus-eth2",
	crystal: "crystal-lang/crystal",
	d: "dlang/dmd dlang/phobos",
	v: "vlang/v",
	odin: "odin-lang/Odin",
	solidity: "OpenZeppelin/openzeppelin-contracts Uniswap/v4-core",
	move: "aptos-labs/aptos-core",
	terraform:
		"terraform-aws-modules/terraform-aws-eks cloudposse/terraform-aws-components",
	nix: "NixOS/nixpkgs nix-community/home-manager",
	puppet: "puppetlabs/puppetlabs-stdlib",
	ansible: "ansible/ansible geerlingguy/ansible-role-docker",
	helm: "prometheus-community/helm-charts argoproj/argo-helm",
	docker: "docker-library/official-images nginxinc/docker-nginx",
	bazel: "bazelbuild/bazel bazelbuild/rules_go",
	cmake: "microsoft/vcpkg",
	sql: "dbt-labs/dbt-utils duckdb/duckdb supabase/supabase",
	protobuf: "bufbuild/protovalidate",
	graphql: "graphql/graphql-js saleor/saleor",
	assembly: "openssl/openssl",
	verilog: "lowRISC/opentitan YosysHQ/yosys",
	vhdl: "ghdl/ghdl",
	cuda: "NVIDIA/cccl ggml-org/llama.cpp",
	shader: "bevyengine/bevy godotengine/godot-demo-projects",
	gdscript: "godotengine/godot-demo-projects bitwes/Gut",
	haxe: "HaxeFoundation/haxe HaxeFlixel/flixel",
	lisp: "emacs-lsp/lsp-mode magit/magit",
	racket: "racket/racket",
	ada: "alire-project/alire",
	pascal: "castle-engine/castle-engine",
	cobol: "OCamlPro/gnucobol",
	tcl: "macports/macports-ports",
	matlab: "fieldtrip/fieldtrip",
	apex: "SFDO-Tooling/CumulusCI trailheadapps/lwc-recipes",
	coffeescript: "jashkenas/coffeescript",
	mojo: "modular/modular",
	raku: "rakudo/rakudo",
	lean: "leanprover/lean4",
	coq: "rocq-prover/rocq",
	typst: "typst/typst",
	latex: "latex3/latex3",
	agda: "agda/agda-stdlib",
	unity: "Unity-Technologies/ml-agents",
	unreal: "EpicGames/PixelStreamingInfrastructure",
	mobile: "expo/expo facebook/react-native",
	monorepo: "getsentry/sentry grafana/grafana n8n-io/n8n",
	ai: "langchain-ai/langchain anthropics/anthropic-sdk-python",
	payments: "medusajs/medusa stripe/stripe-node",
};

export interface LanguageSample {
	language: string;
	repo: string;
	number: number;
	title: string;
	changedFiles: number;
}
interface Pr {
	number: number;
	title: string;
	changedFiles: number;
	author: { __typename: string } | null;
}

export const fileFor = (s: LanguageSample) =>
	`${DIR}/${s.repo.replace("/", "_")}_${s.number}.diff`;

async function sample(language: string, repo: string) {
	const [owner, name] = repo.split("/");
	const query = `{repository(owner:"${owner}",name:"${name}"){pullRequests(states:MERGED,first:${SKIP + CANDIDATES},orderBy:{field:CREATED_AT,direction:DESC}){nodes{number title changedFiles author{__typename}}}}}`;
	const { stdout } = await run("gh", [
		"api",
		"graphql",
		"-f",
		`query=${query}`,
	]);
	const nodes: Pr[] =
		JSON.parse(stdout).data.repository.pullRequests.nodes.slice(SKIP);
	const people = nodes.filter(
		(p) => p.author?.__typename === "User" && p.changedFiles <= MAX_FILES,
	);
	const stride = Math.max(1, Math.floor(people.length / PER_REPO));
	return people
		.filter((_, i) => i % stride === 0)
		.slice(0, PER_REPO)
		.map(
			({ number, title, changedFiles }): LanguageSample => ({
				language,
				repo,
				number,
				title,
				changedFiles,
			}),
		);
}

async function pool<T>(
	items: T[],
	size: number,
	work: (t: T) => Promise<void>,
) {
	const queue = [...items];
	await Promise.all(
		Array.from({ length: size }, async () => {
			for (let t = queue.shift(); t !== undefined; t = queue.shift())
				await work(t);
		}),
	);
}

mkdirSync(DIR, { recursive: true });
const samples: LanguageSample[] = [];
const pairs = Object.entries(REPOS).flatMap(([l, rs]) =>
	rs.split(" ").map((r) => [l, r] as const),
);
await pool(pairs, PARALLEL, async ([language, repo]) => {
	try {
		const found = await sample(language, repo);
		if (!found.length) console.error(`${repo}: no merged PRs by people`);
		samples.push(...found);
	} catch (e) {
		console.error(`${repo}: ${String(e).slice(0, 160)}`);
	}
});
samples.sort((a, b) =>
	`${a.language}${a.repo}`.localeCompare(`${b.language}${b.repo}`),
);
writeFileSync(`${DIR}/samples.json`, JSON.stringify(samples, null, 1));

let failed = 0;
await pool(
	samples.filter((s) => !existsSync(fileFor(s))),
	PARALLEL,
	async (s) => {
		const diff = await run(
			"gh",
			[
				"api",
				`repos/${s.repo}/pulls/${s.number}`,
				"-H",
				"Accept: application/vnd.github.diff",
			],
			{ maxBuffer: 1e8, timeout: 30_000 },
		).catch(() => null);
		if (diff?.stdout.startsWith("diff --git"))
			writeFileSync(fileFor(s), diff.stdout);
		else {
			failed++;
			console.error(`${s.repo}#${s.number}: no diff`);
		}
	},
);
console.log(
	`${samples.length} PRs, ${new Set(samples.map((s) => s.repo)).size} repos, ${new Set(samples.map((s) => s.language)).size} languages; ${failed} downloads failed`,
);
