# Chrome Web Store listing

What to paste in the [dashboard](https://chrome.google.com/webstore/devconsole). Pictures: `1.png` to `5.png`, `tile.png`, icon `public/icon/128.png`.

## Store listing

- **Category:** Developer Tools
- **Language:** English
- **Homepage:** https://github.com/danielgomezrico/pr-alarm
- **Support:** https://github.com/danielgomezrico/pr-alarm/issues

**Description**

```text
PR Alarm tells you how much of a GitHub pull request is real production code, and whether a human should review it.

Open any pull request and a badge appears under its title. Click it to see why.

WHAT YOU GET
• The real size: tests, docs, generated files, moved lines, formatting and comments are counted apart from production code.
• A clear verdict: "Human review advised" when a change touches things like authentication, payments, migrations, CI, new dependencies or secrets, or when size, spread and missing tests add up.
• The evidence: every alarm links to the lines that caused it.
• Production files only: one click in Files changed hides the rest.
• Your rules: set the limit, paths and alarms, everywhere or per repository.

PRIVATE BY DESIGN
• No server, analytics, account, token or AI model.
• It talks only to GitHub, to download the diff of a pull request you open or point at.
• Reports stay in memory until the browser closes. Your rules stay on your computer.

GOOD TO KNOW
• The alarms are a policy, not a prediction. "No alarm" means no rule matched, not that the change is correct.
• If a diff cannot be read in full, PR Alarm advises a human review.

Open source: https://github.com/danielgomezrico/pr-alarm
Not affiliated with GitHub.
```

## Privacy

**Single purpose**

```text
Show, on GitHub pull request pages, how many changed lines are production code and whether a human review is advised.
```

**storage**

```text
Saves the rules the user sets (limit, paths, alarms) on their computer, and keeps finished reports in session memory so the same diff is not downloaded twice.
```

**Host permissions**

```text
github.com: show the badge on pull request pages and download the diff of the pull request the user opens or points at.
patch-diff.githubusercontent.com: GitHub redirects diff downloads to this address.
api.github.com: second source for the same diff when the first download fails.
All analysis runs in the browser. Nothing is sent anywhere else.
```

**Remote code:** No, everything is in the package.

**Data usage:** tick "Website content": the extension reads pull request diffs, and [Google asks to disclose local processing too](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq). The certifications below it are the owner's to read and tick.

**Privacy policy:** https://github.com/danielgomezrico/pr-alarm#privacy
