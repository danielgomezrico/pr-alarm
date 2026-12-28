/** GitHub's theme variables reach into the shadow root, so every GitHub theme works by itself. */
export const STYLE = `
:host { all: initial; display: block; width: 100%; margin: 4px 0 8px;
	--fg: var(--fgColor-default, #1f2328); --muted: var(--fgColor-muted, #59636e);
	--bg: var(--overlay-bgColor, var(--bgColor-default, #fff)); --line: var(--borderColor-default, #d1d9e0);
	--soft: var(--bgColor-muted, #f6f8fa); --link: var(--fgColor-accent, #0969da);
	--alarm: var(--fgColor-severe, #bc4c00); --alarm-bg: var(--bgColor-severe-muted, #fff1e5); --alarm-line: var(--borderColor-severe-muted, #fb8f4466);
	--production: var(--bgColor-accent-emphasis, #0969da);
	--ease: cubic-bezier(.2,.8,.2,1);
	font: 14px/1.5 var(--fontStack-system, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif); color: var(--fg); }
* { box-sizing: border-box; }
button { font: inherit; color: inherit; cursor: pointer; }
:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.badge { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 4px 8px 4px 12px; border: 1px solid var(--line); border-radius: 6px; background: var(--soft); animation: enter .22s var(--ease); transition: border-color .12s, transform .12s var(--ease); }
.badge:hover { border-color: var(--muted); }
.badge:active { transform: scale(.985); }
.badge[data-verdict=human] { background: var(--alarm-bg); border-color: var(--alarm-line); }
.badge[data-verdict=human] .verdict { color: var(--alarm); }
.badge[data-verdict=human]:hover { border-color: var(--alarm); }
.verdict { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
.count { color: var(--muted); font-variant-numeric: tabular-nums; }
.badge[data-verdict=human] .count { color: var(--fg); }
svg { fill: currentColor; flex: none; }
.chevron { color: var(--muted); display: inline-flex; transition: transform .18s var(--ease); }
[aria-expanded=true] .chevron { transform: rotate(180deg); }
.loading { width: 264px; color: var(--muted); cursor: default; position: relative; overflow: hidden; }
.loading::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--line), transparent); opacity: .5; transform: translateX(-100%); animation: sweep 1.1s infinite; }
.toggle { min-height: 32px; padding: 4px 12px; border: 1px solid var(--line); border-radius: 6px; background: transparent; transition: background-color .12s, border-color .12s; }
.toggle:hover { background: var(--soft); }
.toggle[aria-pressed=true] { border-color: var(--production); color: var(--link); font-weight: 600; }
.panel { position: absolute; margin: 0; inset: auto; width: min(480px, calc(100vw - 32px)); max-height: min(70vh, 640px); overflow: auto; overscroll-behavior: contain; padding: 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); color: var(--fg); box-shadow: var(--shadow-floating-large, 0 8px 24px #1f232833); opacity: 0; transform: translateY(-6px); transition: opacity .14s, transform .18s var(--ease), overlay .18s allow-discrete, display .18s allow-discrete; }
.panel:popover-open { opacity: 1; transform: none; }
@starting-style { .panel:popover-open { opacity: 0; transform: translateY(-6px); } }
h2 { margin: 0; font-size: 16px; line-height: 1.4; font-weight: 600; text-wrap: balance; }
h3 { margin: 16px 0 4px; font-size: 14px; font-weight: 600; }
p { margin: 4px 0 0; color: var(--muted); }
.bar { display: flex; gap: 2px; height: 10px; margin: 12px 0 8px; }
.bar i { min-width: 3px; border-radius: 2px; background: var(--c); transform-origin: left; animation: grow .42s var(--ease) backwards; animation-delay: calc(var(--i) * 35ms); }
.legend { display: flex; flex-wrap: wrap; gap: 2px 16px; margin: 0; padding: 0; list-style: none; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
.legend li { display: inline-flex; align-items: center; gap: 6px; }
.legend li::before { content: ""; width: 8px; height: 8px; border-radius: 2px; background: var(--c); }
.legend .main { color: var(--fg); font-weight: 600; }
.alarms { margin: 0; padding: 0; list-style: none; }
.alarms > li { padding: 8px 0; border-top: 1px solid var(--line); }
.alarms > li:first-child { border-top: 0; }
.title { display: flex; justify-content: space-between; gap: 12px; }
.points { color: var(--muted); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; line-height: 21px; }
.where { display: block; color: var(--link); text-decoration: none; font: 12px/1.7 var(--fontStack-monospace, ui-monospace, SFMono-Regular, Menlo, monospace); overflow-wrap: anywhere; }
.where:hover { text-decoration: underline; }
.more { font-size: 12px; color: var(--muted); }
footer { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); font-size: 12px; color: var(--muted); }
.plain { border: 0; padding: 4px 0; background: none; color: var(--link); font-size: 12px; white-space: nowrap; }
.plain:hover { text-decoration: underline; }
@keyframes enter { from { opacity: 0; transform: translateY(3px); } }
@keyframes grow { from { transform: scaleX(0); } }
@keyframes sweep { to { transform: translateX(100%); } }
@media (prefers-reduced-motion: reduce) { *, *::after { animation-duration: .01ms !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; } }
`;
