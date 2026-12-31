# Check across languages, December 2026

**Result: after fixing what this check found, buckets and alarms make sense across the 88 languages and ecosystems tried, except for the known limits below.** Every downloaded diff could be parsed.

## Method

- 998 recent merged PRs by people, from 168 public repos.
- Alarms: evidence rows read by hand, up to 3 per alarm. Infrastructure alarms were judged by path, a few per repo. Size, spread, missing tests and config only through the PRs whose verdict changed.
- Buckets: judged from a sample of paths per repo, folder and file type, not file by file.
- Fixes were then checked on 496 older PRs from the same repos (holdout). That found a few more problems, now fixed too, so the holdout is no longer untouched.
- Missing: PRs over 300 files (API limit) and 5 PRs whose diff did not download.

## Numbers

|                                            | First set        | Holdout         |
| ------------------------------------------ | ---------------- | --------------- |
| Human review advised, before               | 246 of 998       | 104 of 496      |
| Human review advised, after                | 231 of 998       | 102 of 496      |
| Effective production lines, before → after | 106,364 → 78,253 | 34,430 → 30,253 |
| Files in another bucket                    | 977 of 8,420     | 595 of 3,375    |

Verdicts changed on 45 PRs: 31 lost an alarm that was wrong or came from non-production files, 14 gained one.

## What was wrong

| Problem                                             | Example                                                                                                                           |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Production code hidden as tests, infra or assets    | okhttp `ConnectionSpec.kt`, nextflow `k8s/client/K8sClient.groovy`, symfony `Translation/…/CrowdinProvider.php`                   |
| Tests counted as production                         | Perl `t/`, GHDL `testsuite/`, Rust `benches/`, Verilog `dv/`, Gradle `javaRestTest/`                                              |
| Generated or translated files counted as production | `.resx`, Godot `.import`, Unity `.meta`, ANTLR `.interp`, API dumps                                                               |
| Comments counted as code                            | Ada, Clojure, Erlang, F#, Fortran, Haxe, Julia, Lean, LaTeX, Lua blocks, Matlab, Nim, OCaml, PowerShell, Raku, Verilog, VHDL, Vim |
| New dependencies missed                             | Elm, Clojure, Haskell, Julia, R, Scala, Zig, Nim, Crystal, Erlang, Lua, Bazel, D, submodules                                      |
| Removed or skipped checks missed                    | Rust `assert_eq!`, Swift `XCTAssert`, C++ `EXPECT_`, C# `Assert.`, PowerShell `Should`                                            |
| False alarms                                        | sklearn `.fit(` as a focused test, `skipif` as a skip, issue templates as CI, codemods as migrations, C variable `child_process`  |

## Known limits

- `third_party/` and `examples/` have their own categories, apart from production. Where that code is your own product (aptos-core, three.js), set a path rule.
- An added `resolutions` row can read as a new dependency (prdiff-rfu).
- Sensitive topics come from the path, not the content (prdiff-659).
- In Helm, Terraform and Docker repos almost every PR changes infrastructure, so almost every PR alarms (prdiff-9tj).

## Reproduce

```bash
make samples_fetch SET=languages                     # needs gh signed in
make samples_fetch SET=holdout                       # older pull requests, second set
make samples_score SET=languages                     # summary
make samples_score SET=holdout SHOW=alarm:auth       # evidence rows of one alarm
make samples_score SET=languages SHOW=bucket:production
```
