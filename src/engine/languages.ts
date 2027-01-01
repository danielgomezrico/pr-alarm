import { group } from "./pieces.ts";

export const extension = (path: string) => group(/\.([a-z0-9]+)$/i.exec(path), 1).toLowerCase();

const words = (s: string) => new Set(s.split(" "));
export const SLASH = words(
	"js jsx ts tsx mjs cjs mts cts java kt kts scala sc sbt groovy gradle go rs c h cc cpp cxx hpp hh cs swift dart php m mm proto css scss less sol zig zon vue svelte astro prisma jsonc json5 d di hx v vh sv svh odin gleam fs fsi fsx cu cuh cl glsl hlsl wgsl wesl gdshader metal l y pas cue bicep thrift move",
);
const HASH = words(
	"py pyi pyx pxd rb rake sh bash zsh fish yml yaml toml r pl pm pp ex exs tf hcl conf cfg ini properties graphql gql mk php jl nim nims nix cr tcl cmake bzl bazel star gd ps1 psm1 psd1 raku rakumod mojo coffee awk just",
);
const DASH = words("sql lua hs hsc elm adb ads vhd vhdl agda lean purs idr cabal");
const PERCENT = words("tex dtx sty cls erl hrl m");
const SEMICOLON = words("clj cljs cljc edn el lisp lsp cl scm ss rkt sls asm");
const BANG = words("f90 f95 f03 f08 fypp");
export const FIXED_FORTRAN = words("f for f77");
export const LINE_COMMENTS: [start: string, extensions: Set<string>][] = [
	["//", SLASH],
	["#", HASH],
	["--", DASH],
	["%", PERCENT],
	[";", SEMICOLON],
	["!", BANG],
	["'", words("vb vbs bas")],
	['"', words("vim")],
];
const MARKUP = words("html xml vue svelte astro plist");
export const BLOCK_COMMENTS: [open: string, close: string, extensions: Set<string>][] = [
	["/*", "*/", new Set([...SLASH, "sql", "nix", "tf", "hcl"])],
	["<!--", "-->", MARKUP],
	["(*", "*)", words("ml mli mll mly fs fsi fsx pas")],
	["{-", "-}", words("hs hsc elm agda purs idr")],
	["/-", "-/", words("lean")],
	["--[[", "]]", words("lua")],
	["<#", "#>", words("ps1 psm1 psd1")],
	["#=", "=#", words("jl")],
];
export const INDENTED = words(
	"py pyi pyx pxd yml yaml pug haml slim coffee nim nims fs fsi fsx hs elm sass gd mk scala sc sls bzl star lean agda purs idr mojo cabal",
);
