/** The layout. The colors and the fonts are in `theme.ts`: nothing here names a color. */

/** `min` up to 360px wide, `max` from 1280px, and a straight line between the two. */
const fluid = (min: number, max: number): string => {
  const slope = (max - min) / (1280 - 360);
  const start = min - slope * 360;
  return `clamp(${String(min / 16)}rem,${(start / 16).toFixed(4)}rem + ${(slope * 100).toFixed(3)}vw,${String(max / 16)}rem)`;
};

const soft = (token: string): string =>
  `color-mix(in srgb,var(--oc-${token}) 10%,var(--oc-surface))`;

export const STYLE = `
*{box-sizing:border-box}
html{scroll-padding-top:16px}
body{margin:0;background:var(--oc-bg);color:var(--oc-ink);font:${fluid(15, 16)}/1.5 var(--oc-text)}
[hidden]{display:none!important}
html:not(.js) .js-only{display:none}
h1,h2,h3,h4,p,ul,ol,dl,dd{margin:0;padding:0}
ul,ol{list-style:none}
h1,h2,.brand{font-family:var(--oc-title);font-weight:600;line-height:1.2}
h1{font-size:${fluid(28, 44)}}
h2{font-size:${fluid(20, 26)};margin-bottom:16px}
h3{font-size:1.05rem}
h4{font-size:1rem}
a{color:inherit;text-underline-offset:3px}
:focus-visible{outline:3px solid var(--oc-accent);outline-offset:2px}
button,input,select{font:inherit;color:inherit;background:var(--oc-surface);border:1px solid var(--oc-muted);border-radius:var(--oc-radius);padding:6px 12px;min-height:44px;max-width:100%}
button{cursor:pointer}
select{appearance:none;padding-right:32px;background:linear-gradient(45deg,transparent 50%,currentColor 50%) right 17px center/6px 6px no-repeat,linear-gradient(-45deg,transparent 50%,currentColor 50%) right 12px center/6px 6px no-repeat,var(--oc-surface)}
pre{margin:0;font:0.85rem/1.5 var(--oc-mono);white-space:pre-wrap;overflow-wrap:anywhere;max-height:24rem;overflow:auto}
.muted,.caption,.level{color:var(--oc-muted)}
.top,main,footer{max-width:1200px;margin-inline:auto;padding-inline:${fluid(16, 32)}}
.top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding-block:16px}
.brand{font-size:1.25rem;letter-spacing:.18em;text-decoration:none;overflow-wrap:anywhere;min-width:0}
main{display:grid;gap:${fluid(32, 48)}}
main>*{min-width:0}
footer{padding-block:32px;color:var(--oc-muted);font-size:.875rem;overflow-wrap:anywhere}
.older{padding:12px 16px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface)}
.hero{display:grid;gap:16px;padding:${fluid(20, 40)};background:var(--oc-surface);border:3px double var(--oc-ink)}
.hero p{max-width:70ch;color:var(--oc-ink-soft)}
.bar{display:flex;gap:2px;height:14px;min-width:80px}
.bar span{min-width:4px;border-radius:2px;background:var(--oc-ink)}
.bar .passed{background:var(--oc-passed)}.bar .failed{background:var(--oc-failed)}.bar .skipped{background:var(--oc-skipped)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:16px}
.kpis a{display:grid;padding:12px 16px;height:100%;text-decoration:none;border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.kpis b{font-size:${fluid(24, 32)};line-height:1.2;font-variant-numeric:tabular-nums}
.failures,.flaky-list{display:grid;gap:8px}
.failures li,.flaky-list li{display:grid;gap:4px;padding:12px 16px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow-wrap:anywhere}
.failures a{font-weight:600}
.why b{color:var(--oc-failed)}.muted+.failures{margin-top:12px}.warned .why b{color:var(--oc-warning)}
.filters{display:flex;flex-wrap:wrap;gap:16px;align-items:end;margin-bottom:16px}
.filters label{display:grid;gap:4px;font-size:.875rem;color:var(--oc-ink-soft);flex:1 1 200px;max-width:320px;min-width:0}
.views{display:flex;flex-wrap:wrap;gap:8px;flex:1 0 100%}
.views [aria-pressed=true]{background:var(--oc-accent);color:var(--oc-accent-ink);border-color:var(--oc-accent)}
.shown{flex:1 0 100%;color:var(--oc-muted)}
.empty{padding:24px;text-align:center}
.tree summary{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;cursor:pointer;padding:10px 12px;min-height:44px;list-style:none}
.tree summary::-webkit-details-marker{display:none}
.tree summary::before{content:'';flex:none;width:8px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg)}
.tree details[open]>summary::before{transform:rotate(45deg)}
.tree h3,.tree h4{overflow-wrap:anywhere;min-width:0}
.level{font-weight:400;font-size:.8rem}
.campaign{margin-bottom:16px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.suite{border-top:1px solid var(--oc-border)}
.suite>details>summary{background:var(--oc-surface-alt)}
.test{border-top:1px solid var(--oc-border)}
.test summary{flex-wrap:nowrap}
.test .name{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
.marks{display:flex;flex-wrap:wrap;gap:4px 8px;justify-content:flex-end;align-items:center}
.took{min-width:4.5em;text-align:end;font-variant-numeric:tabular-nums;color:var(--oc-muted)}
.badge{flex:none;display:inline-block;padding:1px 8px;border:1px solid currentColor;border-radius:99px;font:600 .75rem/1.6 var(--oc-text);white-space:nowrap}
.test summary>.badge{min-width:5.5em;text-align:center}
.badge.passed{color:var(--oc-passed);background:${soft('passed')}}
.badge.failed{color:var(--oc-failed);background:${soft('failed')}}
.badge.skipped,.badge.plain{color:var(--oc-skipped);background:var(--oc-surface)}
.badge.flaky{color:var(--oc-flaky);background:${soft('flaky')}}
.badge.warning{color:var(--oc-warning);background:${soft('warning')}}
.badge.crash{color:var(--oc-crash);background:${soft('crash')}}
.detail{display:grid;gap:16px;padding:8px ${fluid(12, 32)} 24px}
.detail>*{min-width:0}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
.facts dt{font-size:.8rem;color:var(--oc-muted)}
.facts dd{overflow-wrap:anywhere}
.tag{display:inline-block;padding:1px 8px;border-radius:var(--oc-radius);background:var(--oc-surface-alt);font:.8rem/1.6 var(--oc-mono);overflow-wrap:anywhere}
.attempts{display:grid;gap:16px}
.attempt{display:grid;gap:12px;padding-top:16px;border-top:1px solid var(--oc-border);min-width:0}
.attempt>*{min-width:0}
.attempt h4{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}
.attempt h4 .muted{font-weight:400}
.error{padding:12px;background:${soft('failed')};border-radius:var(--oc-radius)}
.warnings{display:grid;gap:8px}
.warnings li{padding:12px;background:${soft('warning')};border-inline-start:4px solid var(--oc-warning);border-radius:var(--oc-radius)}
.warnings p{white-space:pre-wrap;overflow-wrap:anywhere}
.warnings b{color:var(--oc-warning)}
.log mark{background:none}
.log .warning{color:var(--oc-warning);font-weight:600}.log .error{padding:0;color:var(--oc-failed)}
.log summary{padding-inline:0}
.log pre{padding:12px;background:var(--oc-surface-alt);border-radius:var(--oc-radius)}
.emission{display:grid;gap:8px;overflow-wrap:anywhere}
.shots{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(200px,100%),1fr));gap:16px}
.shots li{display:grid;gap:4px;align-content:start;min-width:0}
.shot,.missing{display:grid;height:140px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface-alt);overflow:hidden}
.shot img{width:100%;height:140px;object-fit:cover;object-position:left top}
.missing{place-items:center;border-style:dashed;color:var(--oc-muted)}
.caption{font-size:.8rem}
.scroll{overflow-x:auto;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
table{width:100%;border-collapse:collapse}
th,td{padding:10px 12px;text-align:start;white-space:nowrap;border-bottom:1px solid var(--oc-border)}
tbody tr:last-child>*{border-bottom:0}
thead th{font-size:.8rem;color:var(--oc-muted)}
tbody th{font-weight:400}
[aria-current=true] th{font-weight:700}
.n{text-align:end;font-variant-numeric:tabular-nums}
h3{margin-block:0}
.scroll+h3{margin-block:24px 12px}.scroll+p{margin-top:12px}
.zoom{width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;border:0;background:var(--oc-bg);color:var(--oc-ink)}
.zoom[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}
.zoom-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 16px;border-bottom:1px solid var(--oc-border)}
.zoom-head h2{flex:1 1 200px;margin:0;font:600 1rem/1.4 var(--oc-text);overflow-wrap:anywhere;min-width:0}
.zoom-head [aria-disabled=true]{opacity:.5}
.zoom-stage{overflow:auto;padding:16px}
.zoom-stage img{display:block;margin-inline:auto;max-width:none}
@media(max-width:639px){.test summary{flex-wrap:wrap}.test .name{flex-basis:calc(100% - 9em)}.marks{flex-basis:100%;justify-content:flex-start;padding-left:20px}.took{min-width:0}}
@media(hover:hover) and (pointer:fine){button:hover,.kpis a:hover,.shot:hover{border-color:var(--oc-ink)}.tree summary:hover .name{text-decoration:underline;text-underline-offset:3px}}
@media(forced-colors:active){.bar{border:1px solid CanvasText}.bar span{forced-color-adjust:none}.views [aria-pressed=true]{forced-color-adjust:none;background:Highlight;color:HighlightText}}
@media print{.js-only,.theme{display:none}.hero,.campaign{break-inside:auto}}
`;
