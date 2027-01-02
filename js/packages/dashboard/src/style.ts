/** The layout. The colors and the fonts are in `theme.ts`: nothing here names a color. */

/** `min` up to 360px wide, `max` from 1280px, and a straight line between the two. */
const fluid = (min: number, max: number): string => {
  const slope = (max - min) / (1280 - 360);
  const start = min - slope * 360;
  return `clamp(${String(min / 16)}rem,${(start / 16).toFixed(4)}rem + ${(slope * 100).toFixed(3)}vw,${String(max / 16)}rem)`;
};

const soft = (token: string, pct = 9): string =>
  `color-mix(in srgb,var(--oc-${token}) ${String(pct)}%,var(--oc-surface))`;

/** An icon in the top right corner of the card, as the copy button of a code block: the words stay for a screen reader. */
const compactCopyCallout = (scope = ''): string => {
  const pre = scope ? `${scope} ` : '';
  return [
    `${pre}.fail-callout{position:relative;grid-template-columns:minmax(0,1fr)}`,
    `${pre}.fail-callout>:is(.fail-callout-top,.story-plain){padding-inline-end:36px}`,
    /* The wide layout puts the button in column 2. Left there, a narrow card would size that column from its padding, and max-width:100% would shrink the icon to nothing. */
    `${pre}.fail-callout>.copy-btn{grid-column:auto;grid-row:auto;position:absolute;inset-block-start:8px;inset-inline-end:8px;width:32px;height:32px;max-width:none;min-height:0;padding:0;color:var(--oc-muted);background:var(--oc-bg)}`,
    `${pre}.copy-btn .copy-label{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}`,
    `${pre}.copy-btn::before{content:'';position:absolute;inset:7px;background:currentColor;-webkit-mask:var(--oc-icon-copy) center/contain no-repeat;mask:var(--oc-icon-copy) center/contain no-repeat}`,
    `${pre}.copy-btn[data-state=copied]{color:var(--oc-accent)}`,
    `${pre}.copy-btn[data-state=copied]::before{-webkit-mask-image:var(--oc-icon-check);mask-image:var(--oc-icon-check)}`,
  ].join('\n');
};

export const STYLE = `
*{box-sizing:border-box}
html{--top-h:56px;scroll-padding-top:calc(var(--top-h) + 16px);scrollbar-gutter:stable}
body{margin:0;background:var(--oc-bg);color:var(--oc-ink);font:${fluid(15, 16)}/1.55 var(--oc-text);-webkit-font-smoothing:antialiased}
[hidden],.is-paged-out{display:none!important}
html:not(.js) .js-only{display:none}
h1,h2,h3,h4,p,ul,ol,dl,dd,figure{margin:0;padding:0}
ul,ol{list-style:none}
h1{font-family:var(--oc-title);font-weight:700;font-size:${fluid(26, 36)};line-height:1.15;letter-spacing:-.02em}
h2{font-size:.875rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--oc-ink-soft)}
h3{font-size:1rem;font-weight:600}
h4{font-size:.95rem;font-weight:600}
a{color:inherit;text-underline-offset:3px}
:focus-visible{outline:3px solid var(--oc-accent);outline-offset:2px}
button,input,select{font:inherit;color:inherit;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);padding:0 14px;min-height:44px;max-width:100%}
button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;line-height:1.2;transition:background-color .14s ease,border-color .14s ease,color .14s ease}
select{appearance:none;padding-inline-end:34px;background:linear-gradient(45deg,transparent 50%,currentColor 50%) right 17px center/6px 6px no-repeat,linear-gradient(-45deg,transparent 50%,currentColor 50%) right 12px center/6px 6px no-repeat,var(--oc-surface)}
pre,code{font-family:var(--oc-mono)}
pre{margin:0;font:.875rem/1.55 var(--oc-mono);white-space:pre-wrap;overflow-wrap:anywhere;max-height:24rem;overflow:auto}
.muted,.caption{color:var(--oc-muted)}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.ic{display:inline-block;margin-inline-end:5px;font-weight:700}

.top-inner,main,footer{max-width:1360px;margin-inline:auto;padding-inline:${fluid(16, 40)}}

/* The bar. main.ts gives it the widest of three layouts that holds: everything on one line; the date
   in the page; the tabs in a menu. No width is written here: the names and the fonts change with the theme. */
.top{position:sticky;top:0;z-index:30;background:var(--oc-surface);border-bottom:1px solid var(--oc-border)}
/* Always in sight: going to it with the keyboard must not scroll the page. */
.top :is(a,button){scroll-margin-top:calc(-1*var(--top-h) - 16px)}
.top-inner{display:flex;align-items:center;gap:14px;min-height:var(--top-h)}
.current-view{display:none;font-weight:600}
.nav-panel{display:flex;align-items:center;justify-content:space-between;gap:24px;flex:1 0 auto}
.nav-tabs{display:flex;margin-inline-start:-12px}
.nav-tabs button{min-height:var(--top-h);padding:0 12px;border:0;border-radius:0;background:transparent;color:var(--oc-ink-soft);font-size:.92rem;font-weight:500;white-space:nowrap;transition:color .1s ease}
.nav-tabs button[aria-selected=true]{color:var(--oc-ink);font-weight:600;box-shadow:inset 0 -2px var(--oc-accent)}
/* One gutter on the right, between what is drawn: the icons bring their own, inside their 44 px. */
.top-meta{display:flex;align-items:center;gap:28px;flex:none;margin-inline-start:auto}
.run-when,.verdict-when{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums}
.run-when{white-space:nowrap}
.verdict-when{display:none}
.top-link{display:inline-flex;align-items:center;min-height:44px;font-size:.92rem;font-weight:500;color:var(--oc-ink-soft);text-decoration:none;white-space:nowrap}
.top-tools{display:flex;align-items:center;flex:none;margin-inline-end:-13px}
.icon-btn{width:44px;height:44px;min-height:44px;padding:0;border:0;border-radius:var(--oc-radius);background:transparent;color:var(--oc-ink-soft);flex:none}
.icon-btn svg{display:block;flex:none}
.layout-btn,.menu-btn{display:none}
@media(min-width:1024px){.layout-btn{display:inline-flex}}
html:not(.js) .top-inner,html:not(.js) .nav-panel{flex-wrap:wrap;flex-shrink:1;gap:0 24px}
html:not(.js) .run-when{white-space:normal}

:is([data-nav=short],[data-nav=menu]) .run-when{display:none}
:is([data-nav=short],[data-nav=menu]) .verdict-when{display:block}
[data-nav=menu] .top-inner{justify-content:space-between}
[data-nav=menu] .current-view{display:block}
[data-nav=menu] .menu-btn{display:inline-flex}
[data-nav=menu] .nav-panel{position:absolute;inset:100% 0 auto;display:none;max-height:calc(100dvh - var(--top-h));overflow-y:auto;padding:8px 0;background:var(--oc-surface);border-block:1px solid var(--oc-border);box-shadow:0 12px 24px color-mix(in srgb,var(--oc-shadow) calc(14%*var(--oc-shadow-strength)),transparent)}
[data-nav=menu] .nav-panel.is-open{display:block}
[data-nav=menu] .nav-tabs{flex-direction:column;margin:0}
[data-nav=menu] :is(.nav-tabs button,.top-link){display:flex;justify-content:flex-start;width:100%;min-height:48px;padding-inline:${fluid(16, 40)};font-size:1rem}
[data-nav=menu] .nav-tabs button[aria-selected=true]{font-weight:700;box-shadow:inset 3px 0 var(--oc-accent)}
[dir=rtl][data-nav=menu] .nav-tabs button[aria-selected=true]{box-shadow:inset -3px 0 var(--oc-accent)}
[data-nav=menu] :is(.nav-tabs button,.top-link){transition:background-color .1s ease,color .1s ease}
[data-nav=menu] :is(.nav-tabs button,.top-link):focus-visible{outline-offset:-3px}
[data-nav=menu] :is(.nav-tabs button,.top-link):active{background:color-mix(in srgb,var(--oc-ink) 16%,var(--oc-surface))!important}
[data-nav=menu] .top-meta:has(.top-link){display:block;margin:8px 0 0;padding-top:8px;border-top:1px solid var(--oc-border)}

.skip-link{position:absolute;inset-inline-start:12px;top:-60px;z-index:40;padding:10px 16px;background:var(--oc-ink);color:var(--oc-bg);border-radius:var(--oc-radius);font-weight:600}
.skip-link:focus{top:12px}
main:focus,.tag-panel:focus{outline:none}

/* One space between the blocks of the page: from the labels to the results, then before each block. */
:root{--block-gap:32px}
main{display:grid;gap:${fluid(18, 24)};padding-top:${fluid(18, 26)}}
main>*{min-width:0}

.older{padding:12px 16px;border:1px solid color-mix(in srgb,var(--oc-warning) 35%,var(--oc-border));background:${soft('warning', 8)};font-size:.94rem;border-radius:var(--oc-radius)}
.older a{font-weight:600}
.note{padding:12px 16px;border:1px solid var(--oc-ink);background:var(--oc-surface);font-weight:600;border-radius:var(--oc-radius)}

/* Verdict — compact editorial header */
.verdict{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:14px 32px;padding-bottom:${fluid(16, 20)};border-bottom:1px solid var(--oc-border)}
.verdict-main{display:grid;gap:6px;min-width:0;flex:1 1 380px}
.eyebrow{display:inline-flex;align-items:center;font-size:.8125rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.eyebrow.is-failed{color:var(--oc-failed)}
.eyebrow.is-passed{color:var(--oc-passed)}
.eyebrow.is-skipped{color:var(--oc-skipped)}
.verdict-sub{font-size:1rem;line-height:1.5;color:var(--oc-ink-soft);max-width:72ch}
.delta{font-size:.92rem;color:var(--oc-ink-soft)}
.delta.is-better strong,.delta.is-better .ic{color:var(--oc-passed)}
.delta.is-worse strong,.delta.is-worse .ic{color:var(--oc-failed)}
.delta a{display:inline-block;font-weight:600;white-space:nowrap}

.verdict-stats{display:grid;gap:8px;justify-items:end;flex:0 1 280px;min-width:200px}
.bar{display:flex;gap:3px;height:8px;width:100%;border-radius:99px;overflow:hidden;background:var(--oc-surface-alt)}
.bar span{min-width:5px;background:var(--oc-ink)}
.bar .passed{background:var(--oc-passed)}.bar .failed{background:var(--oc-failed)}.bar .skipped{background:var(--oc-skipped)}
.raw-json{display:inline-flex;align-items:center;min-height:36px;margin-top:4px;padding:0 14px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface);font-size:.875rem;font-weight:600;text-decoration:none}
.meter-text{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums}

/* Filter bar — strict 44px height & symmetric gaps across every control */
.tests-section{display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
.controls{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.filters{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
.filter-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.field{display:grid;grid-template-columns:minmax(0,1fr);gap:4px}
.field-label{font-size:.875rem;font-weight:600;color:var(--oc-ink-soft)}
.search-field{flex:1 1 280px;min-width:min(200px,100%)}
.search-field input{width:100%;height:44px;padding:0 14px;font-size:.94rem}
/* Never narrower than the longest sort: side by side when both fit, else one above the other. */
.tag-field,.sort-field{flex:0 1 180px;min-width:min(calc(6.7rem + 50px),100%)}
.sort-field select,.tag-btn{width:100%;height:44px;font-size:.9rem}
.tag-field{position:relative}
/* A field on the last row of its block has its label below; on another row, above. */
.filter-bar>.field>.field-label{order:1}
.filter-bar>.tag-field>.tag-panel{top:50px}
.tag-btn{display:block;overflow:hidden;text-align:start;text-overflow:ellipsis;white-space:nowrap;padding-block:0 2px;padding-inline:14px 34px;background:linear-gradient(45deg,transparent 50%,currentColor 50%) right 17px center/6px 6px no-repeat,linear-gradient(-45deg,transparent 50%,currentColor 50%) right 12px center/6px 6px no-repeat,var(--oc-surface)}
.tag-btn.is-on{border-color:var(--oc-ink);font-weight:600}
.tag-panel{position:absolute;top:calc(100% + 6px);inset-inline-start:0;z-index:25;width:min(280px,calc(100vw - 32px));margin:0;padding:6px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface);box-shadow:0 12px 28px color-mix(in srgb,var(--oc-shadow) calc(18%*var(--oc-shadow-strength)),transparent)}
.tag-find{padding:4px 4px 8px}
.tag-find input{width:100%;font-size:.9rem}
/* It has the focus as soon as the list opens: a thin line is enough, inside the field. */
.tag-panel [type=search]:focus-visible{border-color:var(--oc-ink-soft);outline:1px solid var(--oc-ink-soft);outline-offset:-2px}
.tag-options{max-height:min(308px,45dvh);overflow-y:auto;overscroll-behavior:contain}
.tag-group-title{margin:2px 0;padding:4px 10px 2px;color:var(--oc-ink-soft);font-size:.75rem;font-weight:600;letter-spacing:.02em}
.tag-group-add{margin-top:6px;padding-top:8px;border-top:1px solid var(--oc-border)}
.tag-option{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 10px;border-radius:var(--oc-radius);font-size:.94rem;cursor:pointer}
.tag-option input{flex:none;width:18px;height:18px;min-height:0;margin:0;accent-color:var(--oc-accent);cursor:inherit}
.tag-name{flex:1;min-width:0;overflow-wrap:anywhere}
.tag-n{color:var(--oc-ink-soft);font-size:.875rem;font-variant-numeric:tabular-nums;white-space:nowrap;direction:ltr;unicode-bidi:isolate}
.tag-n.is-zero{color:var(--oc-muted)}
.tag-option:has(:focus-visible){outline:3px solid var(--oc-accent);outline-offset:-3px}
.tag-option :focus-visible{outline:none}
.tag-none{padding:12px 10px;color:var(--oc-ink-soft);font-size:.94rem}
.tag-clear{width:100%;justify-content:flex-start;margin-top:6px;padding:0 10px;border:0;border-top:1px solid var(--oc-border);border-radius:0;font-size:.9rem}
.tag-clear[aria-disabled=true]{opacity:.45;cursor:default}
.views{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.views button{height:44px;padding:0 14px;font-size:.9rem;font-weight:500;background:var(--oc-surface);border-color:var(--oc-border);white-space:nowrap}
.views .pill-n{display:inline-grid;font-variant-numeric:tabular-nums;font-weight:700}
/* Keeps the room of the whole run's number: a filter must not move the buttons. */
.views .pill-n::after{content:attr(data-widest) / '';height:0;visibility:hidden}
.views .failed .pill-n{color:var(--oc-failed)}
.views .passed .pill-n{color:var(--oc-passed)}
.views .flaky .pill-n{color:var(--oc-flaky)}
.views .crashed .pill-n{color:var(--oc-crash)}
.views .warned .pill-n{color:var(--oc-warning)}
.views [aria-pressed=true]{background:var(--oc-accent);color:var(--oc-accent-ink);border-color:var(--oc-accent)}
.views [aria-pressed=true] .pill-n{color:inherit}
/* Until the script has read the address, no default passes for a choice; then the choice shows without a slide. */
[data-arriving] *{transition:none!important}
[data-arriving=other] .views [aria-pressed=true]{background:var(--oc-surface);color:var(--oc-ink);border-color:var(--oc-border)}
[data-arriving=other] .nav-tabs button[aria-selected=true]{color:var(--oc-ink-soft);font-weight:500;box-shadow:none}
[data-arriving=other] :is([data-panel],.shown){visibility:hidden}
[data-arriving=other] :is(.sort-field select,.tag-btn){color:transparent}
[data-arriving=other] .search-field input::placeholder{color:transparent}
@media(max-width:760px){:is([data-arriving=other],[data-arriving=default]) .top-inner{visibility:hidden}:is([data-arriving=other],[data-arriving=default]) .verdict-when{display:block}}
.filter-tip{position:fixed;z-index:40;pointer-events:none;max-width:min(320px,calc(100vw - 24px));padding:10px 14px;background:var(--oc-ink);color:var(--oc-bg);border:1px solid transparent;border-radius:var(--oc-radius);font-size:.94rem;line-height:1.45;box-shadow:0 4px 16px color-mix(in srgb,var(--oc-shadow) calc(28%*var(--oc-shadow-strength)),transparent)}
.reset-btn{width:44px;height:44px;padding:0;flex:none}
.views button[aria-disabled=true],.reset-btn[aria-disabled=true],.sort-field select:disabled{opacity:.45;cursor:default}
.shown{display:inline-grid;font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums;white-space:nowrap}
/* Keeps the room of the longest count: a shorter one must not move the rest of the bar. */
.shown::after{content:attr(data-widest) / '';visibility:hidden}
.shown>*,.shown::after{grid-area:1/1}
/* The count and the reset are one block, at the far right. The filters wrap beside it: it is never alone on a
   line. Only on a phone, too narrow for both, it follows the last filter. */
.bar-end{display:flex;align-items:center;gap:14px;flex:none;margin-inline-start:auto}
/* On a phone: the search and the reset, the tags and the sort, then the status filters as tabs right above what
   they change. The count is on the line of the first heading. */
@media(max-width:640px){
  .filters{position:relative;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 10px;reading-flow:grid-order}
  .filter-bar,.bar-end{display:contents}
  .search-field{order:-3;grid-area:1/1/2/-1;margin-inline-end:54px}
  .reset-btn{order:-2;grid-area:1/1/2/-1;place-self:end}
  .tag-field,.sort-field{order:-1;min-width:0}
  .search-field+.sort-field{grid-column:1/-1}
  /* The tabs share the whole width of each row; the script balances the rows. */
  .views{grid-column:1/-1;gap:0;margin-top:6px;background:repeating-linear-gradient(transparent 0 43px,var(--oc-border) 43px 44px)}
  .views button[aria-pressed],[data-arriving=other] .views button[aria-pressed]{flex:1 1 auto;padding:0 8px;border:0;border-radius:0;background:none;color:var(--oc-ink-soft);box-shadow:none}
  :root:not([data-arriving=other]) .views button[aria-pressed=true]{color:var(--oc-ink);box-shadow:inset 0 -3px var(--oc-accent)}
  .tab-break{flex:0 0 100%;height:0}
  :is([data-arriving=other],[data-arriving=default]) .views button{visibility:hidden}
  /* One line for the count, always at the same place, and the list always starts under it. A heading shares this
     line; without one, or when large text would make the two touch, the room is kept. */
  .shown{position:absolute;top:calc(100% + 18px);inset-inline-end:0;font-size:.875rem;line-height:1.355rem;text-align:end}
  .filters:not([data-count=none]){margin-bottom:calc(1.355rem + 12px)}
  @media(min-width:18.6em){.filters[data-count=heading]{margin-bottom:0}}
  [data-count=none] .shown{clip-path:inset(50%)}
}
/* The tags and the sort no longer fit side by side: the longest sort would be cut. */
@media(max-width:calc(13.4em + 143px)){
  .filters{grid-template-columns:minmax(0,1fr)}
  .filter-bar>.tag-field>.field-label{order:0}
  .filter-bar>.tag-field>.tag-panel{top:calc(100% + 6px)}
}
@media(min-width:641px){
  /* The labels below the fields belong to them, not to the results. */
  .filters:not([data-count=none]){margin-bottom:calc(var(--block-gap) - 18px)}
  .status-bar{flex-wrap:nowrap;align-items:flex-start}
  .views{flex:1}
  .tab-break{display:none}
}
.empty{padding:32px 0;text-align:center;color:var(--oc-ink-soft)}
/* Nothing to show: the message has the usual space above and below it. */
.tests-section:has(>.empty:not([hidden])){gap:0}
.tests-section:has(>.empty:not([hidden]))>[data-panel]{display:none}
.tests-section:has(>.empty:not([hidden]))+.history{margin-top:0}
.tests-section>.empty{display:grid;place-items:center;margin-bottom:calc(-1*${fluid(18, 24)});padding:var(--block-gap) 0}

/* Tests list */
.tests-view{display:grid;gap:${fluid(22, 28)}}
.block{display:grid;gap:12px}
.block-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 16px}
.count{display:inline-block;margin-inline-start:6px;font-variant-numeric:tabular-nums;color:var(--oc-ink)}
.block-failed .block-head h2,.block-failed .block-head .count{color:var(--oc-failed)}

.test-list{display:grid;gap:10px}
.test{background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);transition:border-color .14s ease,box-shadow .14s ease}
.test.accent-failed{border-color:color-mix(in srgb,var(--oc-failed) 34%,var(--oc-border))}
.test:has(>details[open]){grid-column:1 / -1}
.test>details>summary{display:flex;align-items:flex-start;justify-content:space-between;gap:12px 20px;padding:15px 18px;min-height:56px;cursor:pointer;list-style:none}
.test>details>summary::-webkit-details-marker{display:none}
.test.is-compact>details>summary{padding:12px 16px;min-height:48px}

.row-left{display:grid;gap:4px;min-width:0;flex:1 1 auto}
.row-top{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:.875rem}
.row-status{font-weight:700}
.row-status.is-failed{color:var(--oc-failed)}
.row-status.is-passed{color:var(--oc-passed)}
.row-status.is-skipped{color:var(--oc-skipped)}
.row-flag{font-weight:600}
.row-flag.is-flaky{color:var(--oc-flaky)}
.row-flag.is-crash{color:var(--oc-crash)}
.row-flag.is-warning{color:var(--oc-warning)}
.crumb{color:var(--oc-muted)}
.copy-badge{display:inline-flex;align-items:center;gap:4px;margin-inline-end:8px;padding:0 7px 0 6px;border-radius:99px;background:var(--oc-surface-alt);color:var(--oc-ink-soft);font-size:.8rem;font-weight:700;line-height:1.6;font-variant-numeric:tabular-nums;vertical-align:.08em;white-space:nowrap}
.copy-badge svg{flex:none}
.test .name{font-size:1.04rem;font-weight:600;line-height:1.35;overflow-wrap:break-word}
.test.is-compact .name{font-size:.96rem;font-weight:500}
.row-why{font-size:.94rem;color:var(--oc-ink-soft);overflow-wrap:break-word;margin-top:1px}
.row-why.is-failed{color:var(--oc-failed)}
.row-why.is-flaky{color:var(--oc-flaky)}
.row-why.is-crash{color:var(--oc-crash)}
.row-why.is-warning{color:var(--oc-warning)}

.row-right{display:flex;align-items:center;gap:10px;flex:none;padding-top:2px}
.took{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums;white-space:nowrap}
.chev{font-size:1.25rem;line-height:1;color:var(--oc-muted);transition:transform .14s ease}
.test>details[open]>summary{border-bottom:1px solid var(--oc-border)}
.test>details[open]>summary .row-why,.test>details[open]>summary .row-step{display:none}
.test>details[open]>summary .chev{transform:rotate(90deg)}

/* Split view (desktop master-detail, toggled from navbar icon) */
.split-view{display:grid;grid-template-columns:minmax(340px,430px) minmax(0,1fr);gap:18px;align-items:start}
.split-left{display:grid;gap:10px;min-width:0}
.split-list{display:grid;gap:8px}
.split-item{width:100%;display:grid;gap:4px;text-align:start;padding:12px 14px;min-height:54px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);justify-items:stretch;justify-content:stretch;align-items:start}
.split-item.is-failed{border-color:color-mix(in srgb,var(--oc-failed) 34%,var(--oc-border))}
.split-item[aria-current=true]{background:var(--oc-surface-alt);border-color:var(--oc-accent);box-shadow:0 0 0 1px var(--oc-accent)}
.split-item-top{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;font-size:.84rem}
.split-item-status{font-weight:700}
.split-item-status.is-failed{color:var(--oc-failed)}
.split-item-status.is-passed{color:var(--oc-passed)}
.split-item-status.is-flaky{color:var(--oc-flaky)}
.split-item-status.is-warning{color:var(--oc-warning)}
.split-item-status.is-crash{color:var(--oc-crash)}
.split-item-status.is-skipped{color:var(--oc-skipped)}
.split-item-name{font-size:.95rem;font-weight:600;line-height:1.35;color:var(--oc-ink);overflow-wrap:break-word}
.split-item-sub{font-size:.84rem;color:var(--oc-muted);overflow-wrap:break-word}

.split-detail{position:sticky;top:calc(var(--top-h) + 16px);max-height:calc(100dvh - var(--top-h) - 32px);overflow-y:auto;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);min-width:0}
.split-detail-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:14px 18px;border-bottom:1px solid var(--oc-border);background:var(--oc-surface);position:sticky;top:0;z-index:2}
.split-detail-title{display:grid;gap:2px;min-width:0;flex:1 1 260px}
.split-detail-title h2{font-size:1.08rem;font-weight:700;text-transform:none;letter-spacing:0;color:var(--oc-ink);overflow-wrap:break-word}
.split-detail-crumb{font-size:.875rem;color:var(--oc-muted)}
.split-nav{display:inline-flex;align-items:center;gap:6px;flex:none}
.split-nav-pos{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums;padding-inline:4px}
.split-nav button{width:44px;height:44px;padding:0;font-size:1rem}
.split-nav button[aria-disabled=true]{opacity:.45;cursor:default}

/* Opened test story */
.story{display:grid;gap:18px;padding:18px 20px 22px}
.story>*{min-width:0}

.fail-callout{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:8px 16px;padding:14px 16px;background:${soft('failed', 7)};border:1px solid color-mix(in srgb,var(--oc-failed) 35%,var(--oc-border));border-radius:var(--oc-radius)}
.fail-callout-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}
.story-step{font-size:.84rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--oc-failed)}
.story-step.is-passed{color:var(--oc-passed)}
.fail-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:.875rem;color:var(--oc-ink-soft)}
.fail-meta code{font-size:.875rem;color:var(--oc-ink)}
.fail-callout>*{grid-column:1}
.fail-callout>.compared{grid-column:1 / -1}
.fail-callout>.story-extra{grid-column:1 / -1}
.fail-callout>.copy-btn{grid-column:2;grid-row:1 / span 2;align-self:center}
:root{--oc-icon-copy:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='8' y='2' width='8' height='4' rx='1'/%3E%3Cpath d='M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'/%3E%3C/svg%3E");--oc-icon-check:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E")}
.copy-btn{height:44px;padding:0 14px;font-size:.875rem;font-weight:600;background:var(--oc-surface)}
.story-plain{font-size:1.06rem;font-weight:600;line-height:1.4;color:var(--oc-ink);overflow-wrap:break-word}
.story-extra{padding:10px 12px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);color:var(--oc-ink-soft)}

.note-callout{display:grid;gap:6px;padding:12px 16px;border:1px solid var(--oc-border);background:var(--oc-surface-alt);border-radius:var(--oc-radius)}
.note-callout.is-passed{border-color:color-mix(in srgb,var(--oc-passed) 35%,var(--oc-border));background:${soft('passed', 7)}}

/* Step-by-step story from manifest log */
.logged-story{display:grid;gap:14px}
.steps-section{display:grid;gap:10px}
.steps-title{font-size:.84rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--oc-ink-soft)}
.steps-title .muted{text-transform:none;letter-spacing:0;font-weight:500}
.steps-fold{border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-bg);overflow:hidden}
.steps-fold>summary{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;padding:10px 14px;min-height:46px;cursor:pointer;list-style:none;font-size:.92rem;font-weight:600;color:var(--oc-ink-soft)}
.steps-fold>summary::-webkit-details-marker{display:none}
.steps-fold>summary>span:first-child::before{content:'▸ ';color:var(--oc-muted)}
.steps-fold[open]>summary{border-bottom:1px solid var(--oc-border);background:var(--oc-surface-alt)}
.steps-fold[open]>summary>span:first-child::before{content:'▾ '}
.steps-fold-body{display:grid;gap:14px;padding:14px;background:var(--oc-surface)}
.log-missing{font-size:.9rem}

.step-story{display:grid;gap:6px}
.step-row{display:grid;gap:10px;padding:10px 14px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface)}
.step-row.is-quiet{padding:8px 14px;border-color:color-mix(in srgb,var(--oc-border) 60%,transparent);background:var(--oc-bg);color:var(--oc-ink-soft)}
.step-row.is-quiet .step-msg{font-size:.92rem;font-weight:400}
.step-row.is-warned{border-color:color-mix(in srgb,var(--oc-warning) 38%,var(--oc-border));background:${soft('warning', 7)}}
.step-row.is-recovered{border-color:color-mix(in srgb,var(--oc-passed) 40%,var(--oc-border));background:${soft('passed', 8)}}
.step-row.is-broken{padding:14px;border-color:color-mix(in srgb,var(--oc-failed) 42%,var(--oc-border));background:${soft('failed', 7)}}
.step-row.is-broken .step-msg{font-size:1.02rem;font-weight:700;color:var(--oc-ink)}

.step-head{display:grid;grid-template-columns:5.5rem minmax(0,1fr);align-items:start;gap:8px 12px}
.step-badge{display:inline-flex;align-items:center;font:.84rem/1.4 var(--oc-mono);font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;padding-top:2px;color:var(--oc-muted)}
.step-badge.is-passed{color:var(--oc-passed)}
.step-badge.is-failed{color:var(--oc-failed)}
.step-badge.is-warning{color:var(--oc-warning)}
.step-row.is-quiet .step-badge.is-passed{color:var(--oc-muted)}
.step-main{display:grid;gap:4px;min-width:0}
.step-line-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px 14px}
.step-msg{font-size:.95rem;font-weight:500;line-height:1.4;overflow-wrap:anywhere}
.step-msg.is-mono{font:.875rem/1.45 var(--oc-mono);color:var(--oc-ink-soft)}
.step-at{flex:none;font:.8125rem/1.4 var(--oc-mono);color:var(--oc-muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.step-extra{font-size:.875rem;line-height:1.45;color:var(--oc-ink-soft);white-space:pre-wrap;overflow-wrap:anywhere}
.step-err{padding:8px 12px;margin-top:2px;background:var(--oc-surface);border:1px solid color-mix(in srgb,var(--oc-failed) 35%,var(--oc-border));border-radius:var(--oc-radius);font-size:.9rem;line-height:1.45;color:var(--oc-ink);overflow-wrap:anywhere}
.step-err code{color:var(--oc-failed);font-weight:700;font-size:.875rem}

.step-lines{display:grid;gap:8px}
.step-subline{display:grid;gap:3px;padding-top:6px;border-top:1px solid color-mix(in srgb,var(--oc-border) 55%,transparent)}
.step-subline:first-child{padding-top:0;border-top:0}
.step-subline .ic.is-passed{color:var(--oc-passed)}
.step-subline .ic.is-failed{color:var(--oc-failed)}
.step-subline .ic.is-warning{color:var(--oc-warning)}
.step-subline .ic.is-info,.step-subline .ic.is-debug{color:var(--oc-muted)}
.step-subline.is-warning .step-msg{color:var(--oc-ink);font-weight:600}
.step-subline.is-failed .step-msg{color:var(--oc-failed);font-weight:700}


/* Flaky / multi-attempt side-by-side comparison */
/* The attempts are always one under the other. */
.logged-story{container-type:inline-size}
.attempt-compare{display:grid;gap:14px;min-width:0}
/* Always in sight: the Mac hides its own, and nothing would say that there is more. */
.film-strip::-webkit-scrollbar{height:10px}
.film-strip::-webkit-scrollbar-thumb{border:2px solid transparent;border-radius:99px;background:var(--oc-muted) padding-box}
.attempt-card{display:grid;gap:12px;align-content:start;padding:14px 16px;background:var(--oc-bg);border:1px solid var(--oc-border);border-radius:var(--oc-radius);min-width:0}
.attempt-card.is-failed{border-color:color-mix(in srgb,var(--oc-failed) 35%,var(--oc-border))}
.attempt-card.is-passed{border-color:color-mix(in srgb,var(--oc-passed) 35%,var(--oc-border))}
.attempt-card-head{display:grid;gap:2px}
.attempt-sub{font-size:.84rem}
.attempt-sub:empty{display:none}

/* The screenshots of an attempt: frames of one size, in a strip that scrolls without moving the page */
.film{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0}
.film-strip{--w:clamp(160px,18vw,212px);position:relative;display:flex;gap:12px;min-width:0;padding:4px 4px 10px;margin:-4px;overflow-x:auto;overscroll-behavior-x:contain}
.film-frame{flex:0 0 var(--w);display:grid;gap:5px;align-content:start}
.film-frame .shot,.film-frame .missing{position:relative;width:var(--w);height:var(--w);border:1px solid var(--oc-border)}
.film-frame .shot img{display:block;width:100%;height:100%;object-fit:cover;object-position:top center}
.film-frame.is-fail .shot{border-color:var(--oc-failed);box-shadow:0 0 0 2px var(--oc-failed)}
.film-flag{position:absolute;inset:auto 0 0;padding:6px 10px;background:var(--oc-failed);color:var(--oc-surface);font-size:.875rem;font-weight:700;text-align:center}
.film-cap{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.film-cap b{color:var(--oc-ink)}
.film-frame.is-fail .film-cap{color:var(--oc-failed);font-weight:600}
.sim-warning{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 10px;max-width:52ch;font-size:.9rem;line-height:1.45;color:var(--oc-ink-soft)}
.sim-icon{font-size:1.15rem;line-height:1.3}
.sim-title{font-weight:600;color:var(--oc-ink)}
.frame-sim{justify-self:start;white-space:nowrap;padding:1px 7px;border:1px solid color-mix(in srgb,var(--oc-warning) 35%,var(--oc-border));border-radius:99px;background:${soft('warning', 8)};font-size:.8125rem;font-weight:600;font-variant-numeric:tabular-nums;color:var(--oc-warning)}

.warnings{display:grid;gap:8px}
.warnings li{padding:10px 14px;background:${soft('warning', 8)};border:1px solid color-mix(in srgb,var(--oc-warning) 35%,var(--oc-border));border-radius:var(--oc-radius)}
.warnings b{font-size:.875rem;color:var(--oc-warning)}
.warnings p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:.94rem;margin-top:2px}

.emission{display:grid;gap:10px;padding:12px 14px;background:var(--oc-surface-alt);border-radius:var(--oc-radius);overflow-wrap:anywhere;font-size:.94rem}

.attempts-wrap{display:grid;gap:10px;padding-top:10px;border-top:1px solid var(--oc-border)}
.attempts-title{font-size:.84rem;text-transform:uppercase;letter-spacing:.05em;color:var(--oc-ink-soft)}
.attempts{display:grid;gap:14px}
.attempt{display:grid;gap:10px;padding:12px 14px;background:var(--oc-bg);border:1px solid var(--oc-border);border-radius:var(--oc-radius);min-width:0}
.attempt-head{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}
.state{font-size:.875rem;font-weight:700}
.state.is-passed{color:var(--oc-passed)}.state.is-failed{color:var(--oc-failed)}.state.is-skipped{color:var(--oc-skipped)}

.error-pre{padding:12px 14px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);color:var(--oc-ink)}
.error-pre b{color:var(--oc-failed)}

.log summary{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 16px;min-height:44px;padding:4px 0;font-size:.9rem;font-weight:600;color:var(--oc-ink-soft);cursor:pointer;list-style:none}
.log summary::-webkit-details-marker{display:none}
.log summary>span:first-child::before{content:'▸ ';color:var(--oc-muted)}
.log summary .muted{font-weight:400}
.log[open]>summary>span:first-child::before{content:'▾ '}
.log pre{padding:12px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.log mark{background:none}
.log .warning{color:var(--oc-warning);font-weight:600}.log .error{color:var(--oc-failed)}

.shot,.missing{display:grid;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface);overflow:hidden}
.missing{place-items:center;border-style:dashed;color:var(--oc-muted);font-size:.875rem}
.caption{font-size:.8125rem}

/* Folded metadata */
.tech{border-top:1px solid var(--oc-border)}
.tech>summary{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;padding:10px 0 0;min-height:44px;cursor:pointer;list-style:none;font-size:.9rem;font-weight:600;color:var(--oc-ink-soft)}
.tech>summary::-webkit-details-marker{display:none}
.tech>summary>span:first-child::before{content:'▸ ';color:var(--oc-muted)}
.tech[open]>summary>span:first-child::before{content:'▾ '}
/* The log and the details of a test: one group of two lines, under one separator. */
.logged-story>.log{border-top:1px solid var(--oc-border);padding-top:8px}
.logged-story>.log[open]{padding-bottom:8px}
.logged-story:has(>.log)+.tech{margin-top:-18px;border-top:0}
.logged-story:has(>.log)+.tech>summary{padding-top:0}
.logged-story>.log>summary,.logged-story:has(>.log)+.tech>summary{min-height:36px;padding-block:0}
@media(pointer:coarse){
  .logged-story>.log>summary,.logged-story:has(>.log)+.tech>summary{min-height:44px}
}
.tech-body{display:grid;gap:14px;padding:12px 0 2px;container-type:inline-size}

/* Six facts, by two or by three: never a hole. The Test ID, a seventh, has its own line. */
.compared{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-block:10px}
.compared>div{display:grid;align-content:start;gap:4px;padding:10px 12px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.compared dt{font-size:.8125rem;color:var(--oc-muted)}
.compared dd{white-space:pre-wrap;overflow-wrap:anywhere;font-family:ui-monospace,monospace;font-size:.875rem;color:var(--oc-ink)}
.split-view .compared{grid-template-columns:minmax(0,1fr)}
@media(max-width:1000px){.compared{grid-template-columns:minmax(0,1fr)}}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:12px 16px;font-size:.875rem}
.facts>div{display:grid;gap:2px}
.facts>:first-child:nth-last-child(odd){grid-column:1 / -1}
@container (min-width:560px){.facts{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:28px}}
.facts dt{font-size:.8125rem;color:var(--oc-muted)}
.facts dd{overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tag{display:inline-block;padding:2px 9px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-surface-alt);font:.8125rem/1.5 var(--oc-mono);overflow-wrap:anywhere}

/* Discreet passed group */
.passed-group{background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow:hidden}
.passed-summary{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 16px;padding:14px 18px;min-height:52px;cursor:pointer;list-style:none}
.passed-summary::-webkit-details-marker{display:none}
.passed-title{font-weight:600;color:var(--oc-ink-soft)}
.passed-title .ic{color:var(--oc-passed)}
.passed-action{display:inline-flex;align-items:center;gap:8px;font-size:.9rem;color:var(--oc-ink-soft)}
.passed-group[open]>.passed-summary{border-bottom:1px solid var(--oc-border);background:var(--oc-surface-alt)}
.passed-group:not([open])>.passed-summary .when-open,.passed-group[open]>.passed-summary .when-closed{display:none}
.passed-group[open]>.passed-summary .chev{transform:rotate(90deg)}
.passed-campaigns{display:grid;gap:20px;padding:18px;background:var(--oc-bg)}
.passed-campaign{display:grid;gap:8px}
.passed-campaign h3{font-size:.84rem;text-transform:uppercase;letter-spacing:.05em;color:var(--oc-ink-soft)}

/* Campaigns view */
.alt-view{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.camp-block{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.camp-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px}
.camp-head h2{color:var(--oc-ink);font-size:1rem;text-transform:none;letter-spacing:0}
.suite-card{background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow:hidden}
.suite-card.has-fail{border-color:color-mix(in srgb,var(--oc-failed) 38%,var(--oc-border))}
.suite-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:14px 18px;min-height:54px;cursor:pointer;list-style:none}
.suite-head::-webkit-details-marker{display:none}
.suite-name{flex:999 1 auto;font-weight:600;font-size:1rem;color:var(--oc-ink)}
/* Alone on its line, on a phone, it fills it: the arrow stays at the right edge. */
.suite-right{flex:1 1 auto;display:flex;align-items:center;gap:12px}
.suite-right .chev{margin-inline-start:auto}
.suite-counts{font-size:.875rem;font-variant-numeric:tabular-nums;color:var(--oc-ink-soft)}
.suite-counts .bad{color:var(--oc-failed);font-weight:700}
.suite-counts .good{color:var(--oc-passed);font-weight:600}
.suite-mini{width:80px;height:7px;display:flex;gap:2px;border-radius:99px;overflow:hidden;background:var(--oc-surface-alt)}
.suite-mini .passed{background:var(--oc-passed)}.suite-mini .failed{background:var(--oc-failed)}.suite-mini .skipped{background:var(--oc-skipped)}
.suite-card[open]>.suite-head{border-bottom:1px solid var(--oc-border);background:var(--oc-surface-alt)}
.suite-card[open]>.suite-head .chev{transform:rotate(90deg)}
.suite-body{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:14px;background:var(--oc-bg)}
.suite-rows{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.suite-row{min-width:0;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.suite-row>summary{display:flex;align-items:center;justify-content:space-between;gap:6px 14px;padding:11px 14px;min-height:46px;cursor:pointer;list-style:none}
.suite-row>summary::-webkit-details-marker{display:none}
.suite-row>summary>.row-right{padding-top:0}
.suite-row[open]>summary{border-bottom:1px solid var(--oc-border)}
.suite-row[open]>summary .suite-row-sub{display:none}
.suite-row[open]>summary .chev{transform:rotate(90deg)}
.suite-row.is-failed{border-color:color-mix(in srgb,var(--oc-failed) 35%,var(--oc-border))}
.suite-row-main{display:grid;gap:2px;min-width:0;flex:1 1 200px}
.suite-row-name{font-weight:600;font-size:.95rem;overflow-wrap:break-word}
.suite-row-ic{margin-inline-end:6px;font-weight:700}
.suite-row.is-failed .suite-row-ic{color:var(--oc-failed)}.suite-row.is-passed .suite-row-ic{color:var(--oc-passed)}.suite-row.is-flaky .suite-row-ic{color:var(--oc-flaky)}.suite-row.is-warning .suite-row-ic{color:var(--oc-warning)}.suite-row.is-crash .suite-row-ic{color:var(--oc-crash)}.suite-row.is-skipped .suite-row-ic{color:var(--oc-skipped)}
.opened-test{min-width:0;scroll-margin-top:calc(var(--top-h) + 16px)}
.gallery>.opened-test{grid-column:1/-1}
.opened-sub{font-size:.875rem;color:var(--oc-ink-soft);overflow-wrap:break-word}
[data-opens][aria-current=true]{outline:2px solid var(--oc-accent);outline-offset:1px}
.suite-row-sub{font-size:.875rem;color:var(--oc-ink-soft);overflow-wrap:break-word}
.suite-row.is-failed .suite-row-sub{color:var(--oc-failed)}

/* Pagination bar */
.pager{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding-top:12px;margin-top:4px}
.pager-info{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums}
.pager-nav{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.pager-btn{min-height:44px;min-width:44px;padding:0 12px;font-size:.875rem;font-weight:500;font-variant-numeric:tabular-nums;background:var(--oc-surface);border:1px solid var(--oc-border)}
.pager-btn[aria-current=page]{background:var(--oc-accent);color:var(--oc-accent-ink);border-color:var(--oc-accent);font-weight:700}
.pager-btn[aria-disabled=true]{opacity:.45;cursor:default}
.pager-gap{display:inline-flex;align-items:center;justify-content:center;min-width:24px;color:var(--oc-muted);font-size:.875rem}

/* Timeline view: Worker lanes (Allure-inspired) + Run flow (figatellultimate-inspired) + Slowest tests */
.wt-card,.flow-card,.slow-card,.graph-card{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:14px;padding:18px 20px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.card-title-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px}
.card-title-row h2,.flow-head-text h2,.slow-head h2,.graph-card h2{color:var(--oc-ink);font-size:1.02rem;text-transform:none;letter-spacing:0}
.card-sub{font-size:.875rem;color:var(--oc-ink-soft)}

.wt-lanes{display:grid;gap:10px}
.wt-lane{display:grid}
.wt-track{position:relative;height:30px;background:var(--oc-bg);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow:hidden}
.wt-seg{position:absolute;top:3px;bottom:3px;min-width:5px;border-radius:3px;border:1px solid color-mix(in srgb,var(--oc-surface) 80%,transparent);cursor:pointer;text-decoration:none;transition:opacity .12s ease}
.wt-seg.is-passed{background:var(--oc-passed)}
.wt-seg.is-failed{background:var(--oc-failed)}
.wt-seg.is-flaky{background:var(--oc-flaky)}
.wt-seg.is-warning{background:var(--oc-warning)}
.wt-seg.is-crash{background:var(--oc-crash)}
.wt-seg.is-skipped{background:var(--oc-skipped)}
.wt-axis{display:flex;justify-content:space-between;font:.8125rem var(--oc-mono);font-variant-numeric:tabular-nums;color:var(--oc-muted)}
.wt-legend{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:.84rem;color:var(--oc-ink-soft)}
.wt-legend-item{display:inline-flex;align-items:center;gap:6px}
.wt-dot{width:10px;height:10px;border-radius:2px;display:inline-block}
.wt-dot.is-passed{background:var(--oc-passed)}.wt-dot.is-failed{background:var(--oc-failed)}.wt-dot.is-flaky{background:var(--oc-flaky)}.wt-dot.is-warning{background:var(--oc-warning)}.wt-dot.is-crash{background:var(--oc-crash)}.wt-dot.is-skipped{background:var(--oc-skipped)}

.flow-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px}
.flow-head-text{display:grid;gap:2px;flex:1 1 300px;min-width:0}
.pipe-controls{display:inline-flex;flex-wrap:wrap;gap:6px}
.pipe-controls button{height:44px;padding:0 14px;font-size:.875rem;font-weight:600;background:var(--oc-surface)}
.pipe-controls button[aria-disabled=true]{opacity:.45;cursor:default}
.pipe-controls .pipe-play{background:var(--oc-accent);color:var(--oc-accent-ink);border-color:var(--oc-accent)}
.pipe-date{padding:9px 14px;background:var(--oc-surface-alt);border:1px solid var(--oc-border);border-radius:var(--oc-radius);font:.875rem/1.45 var(--oc-mono);font-variant-numeric:tabular-nums;color:var(--oc-ink-soft);overflow-wrap:anywhere}
.pipe-date strong{color:var(--oc-ink)}
.pipe-time{display:grid;gap:4px}
.pipe-time-cap{font-size:.875rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums}
.pipe-area{display:block;width:calc(100% - 20px);height:54px;margin:4px 10px 0}
.pipe-area .pipe-fill{fill:${soft('accent', 16)};stroke:var(--oc-accent);stroke-width:1.75;vector-effect:non-scaling-stroke}
.pipe-area .pipe-cursor{stroke:var(--oc-ink);stroke-width:1.5;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
.pipe-range{display:block;width:100%;height:44px;min-height:44px;margin:-22px 0 0;padding:0;border:0;border-radius:0;appearance:none;background:none;cursor:pointer}
.pipe-range::-webkit-slider-runnable-track{height:2px;background:var(--oc-muted)}
.pipe-range::-moz-range-track{height:2px;background:var(--oc-muted)}
.pipe-range::-webkit-slider-thumb{appearance:none;width:20px;height:20px;margin-top:-9px;border:2px solid var(--oc-surface);border-radius:50%;background:var(--oc-accent);box-shadow:0 1px 3px color-mix(in srgb,var(--oc-shadow) calc(25%*var(--oc-shadow-strength)),transparent)}
.pipe-range::-moz-range-thumb{box-sizing:border-box;width:20px;height:20px;border:2px solid var(--oc-surface);border-radius:50%;background:var(--oc-accent)}
.pipe-bounds .field-label{font-family:var(--oc-text)}
.pipe-bounds{display:flex;justify-content:space-between;font:.8125rem var(--oc-mono);font-variant-numeric:tabular-nums;color:var(--oc-muted);margin-top:-6px}
.pipe-frame{min-width:0}
.pipe{display:grid;gap:12px;align-content:start}
.pipe-stage{min-width:0;display:grid;gap:10px;align-content:start;padding:14px 16px;border:1px solid var(--oc-border);border-radius:var(--oc-radius);background:var(--oc-bg)}
.pipe-stage.is-failed{border-color:color-mix(in srgb,var(--oc-failed) 35%,var(--oc-border))}
.pipe-stage.is-passed{border-color:color-mix(in srgb,var(--oc-passed) 32%,var(--oc-border))}
.pipe-stage.is-running{border-color:color-mix(in srgb,var(--oc-accent) 35%,var(--oc-border))}
.pipe-stage h3{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:.94rem;font-weight:700;color:var(--oc-ink)}
.pipe-count{font:700 1.4rem/1 var(--oc-mono);font-variant-numeric:tabular-nums}
.pipe-stage.is-failed .pipe-count{color:var(--oc-failed)}
.pipe-stage.is-passed .pipe-count{color:var(--oc-passed)}
.pipe-stage.is-running .pipe-count{color:var(--oc-accent)}
.pipe-empty{font-size:.875rem;color:var(--oc-muted)}
.pipe-group{min-width:0}
.pipe-group summary{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;min-height:44px;padding:4px 0;cursor:pointer;list-style:none}
.pipe-group summary::-webkit-details-marker{display:none}
.pipe-label{flex:1 0 100%;font-size:.875rem;font-weight:600;color:var(--oc-ink-soft)}
.pipe-label::before{content:'▸ ';color:var(--oc-muted)}
.pipe-group[open] .pipe-label::before{content:'▾ '}
.pipe-marks{display:flex;flex-wrap:wrap;align-items:center;gap:5px;min-width:0}
.pipe-mark{display:inline-block;flex:none;width:12px;height:12px;border-radius:3px;border:1.5px solid var(--oc-muted);background:var(--oc-surface);transition:transform .16s ease}
.pipe-mark.is-passed{background:${soft('passed', 22)};border-color:var(--oc-passed)}
.pipe-mark.is-flaky{background:${soft('flaky', 24)};border-color:var(--oc-flaky);border-radius:50%}
.pipe-mark.is-crash{background:${soft('crash', 24)};border-color:var(--oc-crash);border-radius:50%}
.pipe-mark.is-warning{background:${soft('warning', 24)};border-color:var(--oc-warning);border-radius:50%}
.pipe-mark.is-failed{background:${soft('failed', 24)};border-color:var(--oc-failed)}
.pipe-mark.is-skipped{background:var(--oc-surface-alt);border-color:var(--oc-skipped);border-style:dashed}
.pipe-mark.is-running{background:var(--oc-accent);border-color:var(--oc-accent)}
.pipe-mark.is-queued{background:var(--oc-surface);border-color:var(--oc-muted)}
@media(prefers-reduced-motion:no-preference){
  .pipe-mark.is-new{animation:pipe-pop .28s ease-out}
  @keyframes pipe-pop{from{transform:scale(1.45)}to{transform:scale(1)}}
}
.pipe-list{display:grid;gap:2px;margin-top:6px;padding-top:6px;border-top:1px solid var(--oc-border);max-height:300px;overflow-y:auto}
.pipe-list a{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:6px;min-height:34px;border-radius:4px;font-size:.875rem;line-height:1.35;text-decoration:none;color:var(--oc-ink)}
.pipe-list .pipe-item-name{overflow-wrap:anywhere;font-weight:500}
.pipe-list .pipe-item-meta{flex:none;font-size:.8125rem;color:var(--oc-muted);font-variant-numeric:tabular-nums}
.pipe-list a.is-failed .pipe-item-name{color:var(--oc-failed);font-weight:600}
.pipe-running-list{display:grid;gap:6px}
.pipe-running-item{display:grid;gap:2px;padding:8px 10px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);text-decoration:none;font-size:.875rem}
.pipe-running-item strong{font-weight:600;color:var(--oc-ink);overflow-wrap:anywhere}
.pipe-running-item span{font-size:.8125rem;color:var(--oc-muted)}
.pipe-tip{position:fixed;z-index:40;pointer-events:none;max-width:300px;padding:7px 11px;background:var(--oc-ink);color:var(--oc-bg);border-radius:var(--oc-radius);font-size:.84rem;line-height:1.35;box-shadow:0 4px 12px color-mix(in srgb,var(--oc-shadow) calc(25%*var(--oc-shadow-strength)),transparent)}

/* Active filter summary on Graphs & Timeline */
.filter-scope{background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow:hidden}
.filter-scope-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 16px;padding:12px 16px;min-height:48px;font-size:.9rem;color:var(--oc-ink-soft)}
.filter-scope-text{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;min-width:0}
.filter-scope-text strong{color:var(--oc-ink);font-weight:600}
.filter-scope-criteria{font-size:.875rem;color:var(--oc-muted);overflow-wrap:anywhere}
details.filter-scope>summary{cursor:pointer;list-style:none}
details.filter-scope>summary::-webkit-details-marker{display:none}
details.filter-scope[open]>summary{border-bottom:1px solid var(--oc-border);background:var(--oc-surface-alt)}
details.filter-scope:not([open])>summary .when-open,details.filter-scope[open]>summary .when-closed{display:none}
details.filter-scope[open]>summary .chev{transform:rotate(90deg)}
.filter-scope-action{display:inline-flex;align-items:center;gap:8px;font-size:.875rem;font-weight:600;color:var(--oc-ink-soft);white-space:nowrap}
.filter-scope-body{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:14px;background:var(--oc-bg)}

.slow-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px}
.slow-head-text{display:grid;gap:2px;min-width:0}
.slow-toggle{min-height:44px;padding:0 14px;font-size:.875rem;font-weight:600;background:var(--oc-surface);justify-self:start}
.tl-list{display:grid;gap:10px}
.tl-row{min-width:0;background:var(--oc-bg);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
.tl-row>summary{display:grid;grid-template-rows:auto 1fr auto;gap:7px;padding:12px 16px;cursor:pointer;list-style:none}
.tl-row.is-untimed>summary{grid-template-rows:auto auto;align-content:start}
.tl-row>summary::-webkit-details-marker{display:none}
.tl-row[open]{background:var(--oc-surface)}
.tl-row[open]>summary{border-bottom:1px solid var(--oc-border)}
.tl-row[open]>summary .chev{transform:rotate(90deg)}
.tl-row.is-failed{border-color:color-mix(in srgb,var(--oc-failed) 34%,var(--oc-border))}
.tl-top{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.tl-name{font-weight:600;font-size:.95rem;overflow-wrap:break-word}
.tl-dur{font-weight:700;font-size:.9rem;font-variant-numeric:tabular-nums;white-space:nowrap}
.tl-dur.is-muted{color:var(--oc-muted);font-weight:600}
.tl-meta{font-size:.84rem;color:var(--oc-ink-soft)}
.tl-track{position:relative;height:7px;border-radius:99px;background:var(--oc-surface-alt);overflow:hidden}
.tl-bar{position:absolute;top:0;bottom:0;min-width:6px;border-radius:99px;background:var(--oc-ink)}
.tl-row.is-failed .tl-bar{background:var(--oc-failed)}.tl-row.is-passed .tl-bar{background:var(--oc-passed)}.tl-row.is-flaky .tl-bar{background:var(--oc-flaky)}.tl-row.is-warning .tl-bar{background:var(--oc-warning)}.tl-row.is-crash .tl-bar{background:var(--oc-crash)}

/* Graphs view — pure SVG charts grounded strictly in Ocarina's manifest */
.graphs-grid{display:grid;gap:16px}
.graph-donut-wrap{display:flex;flex-wrap:wrap;align-items:center;gap:20px 28px}
.donut-svg{width:148px;height:148px;flex:none}
.donut-track{fill:none;stroke:var(--oc-surface-alt);stroke-width:14}
.donut-seg{fill:none;stroke-width:14;stroke-linecap:butt}
.donut-seg.is-passed{stroke:var(--oc-passed)}.donut-seg.is-failed{stroke:var(--oc-failed)}.donut-seg.is-skipped{stroke:var(--oc-skipped)}
.donut-pct{font:700 22px/1 var(--oc-text);fill:var(--oc-ink)}
.donut-sub{font:500 12px/1 var(--oc-text);fill:var(--oc-muted)}
.graph-legend{display:grid;gap:8px;flex:1 1 180px;min-width:0}
.graph-legend-row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:.92rem}
.graph-legend-key{display:inline-flex;align-items:center;gap:8px;color:var(--oc-ink-soft)}
.graph-legend-val{font-weight:700;font-variant-numeric:tabular-nums;color:var(--oc-ink)}

.hbar-list{display:grid;gap:11px}
.hbar-item{display:grid;gap:5px}
.hbar-top{display:flex;align-items:baseline;justify-content:space-between;gap:12px;font-size:.9rem}
.hbar-name{font-weight:600;color:var(--oc-ink);overflow-wrap:anywhere}
.hbar-val{font-size:.84rem;color:var(--oc-ink-soft);font-variant-numeric:tabular-nums;white-space:nowrap}
.hbar-track{display:flex;gap:2px;height:10px;border-radius:99px;overflow:hidden;background:var(--oc-surface-alt)}
.hbar-seg{min-width:4px}
.hbar-seg.is-passed{background:var(--oc-passed)}.hbar-seg.is-failed{background:var(--oc-failed)}.hbar-seg.is-skipped{background:var(--oc-skipped)}.hbar-seg.is-accent{background:var(--oc-accent)}

.hist-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:10px;align-items:end;min-height:150px;padding-top:12px}
.hist-col{display:grid;gap:6px;justify-items:center;align-content:end;height:100%}
.hist-count{font-size:.84rem;font-weight:700;font-variant-numeric:tabular-nums;color:var(--oc-ink)}
.hist-bar-wrap{width:100%;max-width:44px;height:104px;display:flex;align-items:flex-end;background:var(--oc-bg);border-radius:var(--oc-radius);overflow:hidden;padding:2px}
.hist-bar{width:100%;min-height:4px;border-radius:4px;background:var(--oc-accent)}
.hist-bar.is-passed{background:var(--oc-passed)}.hist-bar.is-failed{background:var(--oc-failed)}
.hist-label{font-size:.8125rem;color:var(--oc-ink-soft);text-align:center;font-variant-numeric:tabular-nums}
.hist-stack{width:100%;display:flex;flex-direction:column-reverse;gap:1px;border-radius:4px;overflow:hidden}
.hist-stack span{display:block;width:100%;min-height:3px}
.hist-stack .is-passed{background:var(--oc-passed)}.hist-stack .is-failed{background:var(--oc-failed)}.hist-stack .is-skipped{background:var(--oc-skipped)}

/* Screenshots gallery view */
.gal-group{display:grid;gap:12px}
.gal-group+.gal-group{margin-top:10px}
.gal-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 14px}
.gal-head.is-failed h2{color:var(--oc-failed)}
.gallery{display:grid;grid-auto-flow:dense;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:16px}
.gal-card{display:grid;grid-row:span 2;grid-template-rows:subgrid;gap:0;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow:hidden}
.gal-card.is-failed{border-color:color-mix(in srgb,var(--oc-failed) 45%,var(--oc-border))}
.gal-meta{display:grid;align-content:start;gap:4px;padding:12px 14px}
.gal-status{font-size:.875rem;font-weight:700;color:var(--oc-skipped)}
.gal-card.is-failed .gal-status,.gal-why{color:var(--oc-failed)}
.gal-card.is-passed .gal-status{color:var(--oc-passed)}.gal-card.is-flaky .gal-status{color:var(--oc-flaky)}.gal-card.is-warning .gal-status{color:var(--oc-warning)}.gal-card.is-crash .gal-status{color:var(--oc-crash)}
.gal-title{font-weight:600;font-size:1rem;line-height:1.35;text-decoration:none;overflow-wrap:break-word}
.gal-why,.gal-sub{font-size:.9rem;line-height:1.45;overflow-wrap:anywhere}
.gal-sub{color:var(--oc-ink-soft)}
.gal-img-btn{display:grid;grid-template:1fr auto / 100%;align-items:start;gap:0;width:100%;min-width:0;padding:0;border:0;border-top:1px solid var(--oc-border);border-radius:0;background:var(--oc-surface-alt)}
.gal-img-btn img{display:block;width:100%;height:auto;min-height:120px;max-height:320px;object-fit:cover;object-position:top center}
.gal-more{display:block;padding:10px 14px;border-top:1px solid var(--oc-border);background:var(--oc-surface);font-size:.875rem;font-weight:600;color:var(--oc-ink-soft)}

/* History */
/* About the other runs, not this one: well apart from the rest of the page. */
.history{display:grid;gap:14px;margin-top:calc(var(--block-gap) - ${fluid(18, 24)})}
.history>.pager{padding-top:0;margin-top:-4px}
.history>.subhead{margin-top:calc(var(--block-gap) - 14px)}
.scroll{overflow-x:auto;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius)}
table{width:100%;border-collapse:collapse}
th,td{padding:11px 14px;text-align:start;white-space:nowrap;border-bottom:1px solid var(--oc-border);font-size:.9rem}
tbody tr:last-child>*{border-bottom:0}
thead th{font-size:.84rem;color:var(--oc-ink-soft);font-weight:600;background:var(--oc-surface-alt)}
tbody th{font-weight:500}
[aria-current=true] th{font-weight:700}
.here{display:inline-block;margin-inline-start:6px;padding:2px 8px;border-radius:99px;font-size:.78rem;font-weight:600;background:var(--oc-accent);color:var(--oc-accent-ink)}
.trend{display:block;font-size:.875rem;font-weight:600;white-space:nowrap}
.trend.is-better{color:var(--oc-passed)}.trend.is-worse{color:var(--oc-failed)}.trend.is-same{color:var(--oc-muted)}
.n{text-align:end;font-variant-numeric:tabular-nums}
.num-failed{color:var(--oc-failed);font-weight:700}
.num-passed{color:var(--oc-passed);font-weight:600}
.subhead{margin-top:8px;font-size:.875rem;text-transform:uppercase;letter-spacing:.05em;color:var(--oc-ink-soft)}
.flaky-list{display:grid;gap:8px}
.flaky-list li{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 10rem;align-items:baseline;gap:4px 16px;padding:12px 16px;background:var(--oc-surface);border:1px solid var(--oc-border);border-radius:var(--oc-radius);overflow-wrap:anywhere}
.flaky-list .name{font-weight:600}
.flaky-list li>:nth-child(3){text-align:end;font-variant-numeric:tabular-nums}

/* Footer: the link to every run is alone, at the far right. */
footer{display:grid;gap:10px;padding-block:0 40px;margin-top:var(--block-gap);font-size:.9rem;color:var(--oc-ink-soft)}
.foot-meta{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:12px 48px;padding-top:24px;border-top:1px solid var(--oc-border);overflow-wrap:anywhere;color:var(--oc-muted);font-size:.875rem}
.foot-meta a{margin-inline-start:auto;font-weight:600}

/* Screenshot zoom lightbox */
.zoom{overflow:hidden;width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;border:0;background:var(--oc-bg);color:var(--oc-ink)}
/* Only the viewer scrolls: the page behind it stays where it was. */
html:has(.zoom[open]){overflow:hidden}
.zoom[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}
/* The buttons hold on to the top: a title on more lines does not move them. */
.zoom-head{display:flex;gap:8px;align-items:flex-start;padding:8px 16px;border-bottom:1px solid var(--oc-border)}
.zoom-head h2{flex:1 1 200px;align-self:center;margin:0;font:600 1rem/1.4 var(--oc-text);text-transform:none;letter-spacing:0;color:var(--oc-ink);overflow-wrap:anywhere;min-width:0}
.zoom-head [aria-disabled=true]{opacity:.5}
.zoom-sim{flex:none;position:relative;display:grid;align-items:center;min-height:44px;margin-block:0;margin-inline:0 8px}
.zoom-sim.is-none,.sim-room{visibility:hidden}
.zoom-sim>.frame-sim{grid-area:1 / 1;justify-self:end}
.zoom-sim .frame-sim{display:inline-block;padding:3px 10px;font-size:.875rem}
.zoom-stage{grid-area:2 / 1;position:relative;display:grid;overflow:auto;overscroll-behavior:contain;padding:16px}
.zoom-stage.is-sliding{overflow:hidden}
/* Never under a finger: a touch that starts on it would be lost when it goes away. */
.zoom-beside{pointer-events:none;position:absolute;left:0;display:grid;overflow:hidden;padding:16px;background:var(--oc-bg)}
.zoom-number{grid-area:2 / 1;place-self:center;z-index:1;pointer-events:none;padding:.12em .3em;border-radius:.16em;background:color-mix(in srgb,var(--oc-ink) 82%,transparent);color:var(--oc-bg);font:700 clamp(5rem,24vmin,13rem)/1 var(--oc-text);font-variant-numeric:tabular-nums;white-space:nowrap;animation:zoom-number 1.3s ease-in forwards}
.zoom-number span{font-size:.4em;font-weight:600}
:root{--toast-x:calc(100% + 48px)}
[dir=rtl]{--toast-x:calc(-100% - 48px)}
.zoom-toast{grid-area:2 / 1;place-self:start end;z-index:2;display:flex;align-items:flex-start;gap:12px;width:max-content;max-width:min(400px,calc(100vw - 32px));margin:20px 16px 0;padding-block:14px;padding-inline:16px 10px;border:1px solid var(--oc-border);border-radius:calc(var(--oc-radius) + 4px);background:var(--oc-surface);color:var(--oc-ink);box-shadow:0 1px 2px color-mix(in srgb,var(--oc-shadow) calc(10%*var(--oc-shadow-strength)),transparent),0 12px 32px color-mix(in srgb,var(--oc-shadow) calc(22%*var(--oc-shadow-strength)),transparent);animation:toast-in .5s cubic-bezier(.2,.9,.3,1) .35s backwards,toast-out .4s ease-in 7s forwards}
/* Being read: it waits. */
.zoom-toast:is(:hover,:focus-within):not(.is-leaving){animation-play-state:paused}
.toast-mark{flex:none;display:grid;place-items:center;width:24px;height:24px;margin-top:4px;border-radius:50%;background:color-mix(in srgb,currentColor 14%,transparent);color:var(--oc-ink-soft);font-size:.8rem;font-weight:700;line-height:1}
.zoom-toast.is-failed .toast-mark{color:var(--oc-failed)}
.toast-text{display:grid;gap:2px;flex:1 1 auto;min-width:0;padding-block:4px;font-size:.9rem;line-height:1.45;color:var(--oc-ink-soft)}
.toast-text strong{font-size:.95rem;font-weight:600;color:var(--oc-ink)}
.toast-close{flex:none;width:36px;height:36px;min-height:0;padding:0;margin-block:-2px;border:0;background:none;color:var(--oc-muted);font-size:1.25rem;line-height:1}
/* Its own name: a browser would go on with the toast-out that is already counting. */
.zoom-toast.is-leaving{animation:toast-leave .45s ease-in forwards}
@keyframes toast-in{from{transform:translateX(var(--toast-x))}}
@keyframes toast-out{to{transform:translateX(var(--toast-x))}}
@keyframes toast-leave{to{transform:translateX(var(--toast-x))}}
@media(prefers-reduced-motion:reduce){
  @keyframes toast-in{from{opacity:0}}
  @keyframes toast-out{to{opacity:0}}
  @keyframes toast-leave{to{opacity:0}}
}
@keyframes zoom-number{0%,55%{opacity:1}100%{opacity:0}}
.zoom-stage img{display:block;margin:auto;max-width:none}

@media(min-width:641px){
  .pipe{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(min-width:860px){
  .graphs-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(min-width:900px){
  .pipe{grid-template-columns:minmax(0,.95fr) minmax(0,1.05fr) minmax(0,1.25fr) minmax(0,.95fr)}
}
@media(min-width:960px){
  /* Two by two. Without a neighbour, because it is open or the last one, a test takes the whole row. */
  .passed-campaign .test-list,.suite-rows,.tl-list{display:flex;flex-wrap:wrap}
  :is(.passed-campaign .test-list,.suite-rows,.tl-list)>*{flex:1 1 calc(50% - 6px);min-width:0}
  .passed-campaign .test:has(>details[open]){flex-basis:100%}
  /* An open test and its neighbour go one above the other. No other pair changes. */
  :is(.suite-rows,.tl-list)>:is([open],:nth-child(odd):has(+[open]),[open]:nth-child(odd)+*){flex-basis:100%}
}
@media(max-width:1200px){
  ${compactCopyCallout(':where(.split-view)')}
}
@media(max-width:900px){
  /* Said, not shown: the title needs the room. */
  .sim-to{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
}
@media(max-width:760px){
  .verdict-stats{grid-template-columns:minmax(0,1fr) auto;align-items:center;justify-items:start;width:100%;flex-basis:100%}
  .verdict-stats>.bar{grid-column:1/-1}
  .verdict-stats>.raw-json{grid-column:2;margin-top:0}
  .search-field{flex-basis:100%}
  .filter-bar>.search-field>.field-label{order:0}
  .tag-field,.sort-field{flex:1 1 130px}
  .wt-axis span:not(:first-child):not(:last-child){display:none}
}
@media(max-width:640px){
  .test>details>summary{padding:13px 14px}
  .story{padding:14px}
  .suite-mini{display:none}
  .suite-body,.filter-scope-body{padding:8px}
  /* The buttons first, with the cross at the end of their line, whatever the title below. */
  .zoom-head{flex-wrap:wrap}
  .zoom-head h2{order:2;flex-basis:100%}
  .zoom-close{order:1;margin-inline-start:auto}
  /* In the bottom inline-end corner, over the screenshot: the bar keeps its room, and a finger goes through. */
  .zoom-sim{position:absolute;inset-inline-end:calc(12px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));z-index:1;min-height:0;margin:0;border-radius:99px;background:var(--oc-bg);pointer-events:none}
  [dir=rtl] .zoom-sim{inset-inline-end:calc(12px + env(safe-area-inset-left))}
  .zoom-sim .frame-sim{display:block}
  .zoom-sim .sim-room{display:none}
  ${compactCopyCallout()}
  .flaky-list li{grid-template-columns:minmax(0,1fr)}
  .flaky-list li>:nth-child(3){text-align:start}
  .wt-card,.flow-card,.slow-card,.graph-card{padding:14px}
  .step-head{grid-template-columns:minmax(0,1fr);gap:4px}
  .step-line-top{display:grid;gap:2px}
}
@media(max-width:380px){.zoom-head{gap:8px 5px}}
@media(hover:hover) and (pointer:fine){
  .nav-tabs button:not([aria-selected=true]):hover{color:var(--oc-ink);box-shadow:inset 0 -2px var(--oc-border)}
  .field :is(input,select,.tag-btn):not(:disabled,:focus-visible,.is-on):hover{border-color:var(--oc-muted)}
  .tag-option:hover,.tag-clear:not([aria-disabled=true]):hover{background:color-mix(in srgb,var(--oc-ink) 9%,var(--oc-surface))}
  .icon-btn:hover,.toast-close:hover{background:var(--oc-surface-alt);color:var(--oc-ink)}
  .views button:not([aria-pressed=true],[aria-disabled=true]):hover,.reset-btn:not([aria-disabled=true]):hover,.pager-btn:not([aria-current=page]):not([aria-disabled=true]):hover,.slow-toggle:hover,.pipe-controls button:not(.pipe-play):not([aria-disabled=true]):hover,.split-nav button:not([aria-disabled=true]):hover,.clear-btn:hover,.copy-btn:hover,.raw-json:hover{background:var(--oc-surface-alt);border-color:var(--oc-muted)}
  @media(max-width:640px){.views button:not([aria-pressed=true],[aria-disabled=true]):hover{background:none;color:var(--oc-ink);box-shadow:inset 0 -3px var(--oc-muted)}}
  .test:hover,.split-item:hover{border-color:var(--oc-muted);box-shadow:0 2px 6px color-mix(in srgb,var(--oc-shadow) calc(6%*var(--oc-shadow-strength)),transparent)}
  .suite-row:hover,.tl-row:hover,.gal-card:hover,.pipe-running-item:hover{border-color:var(--oc-muted)}
  .wt-seg:hover{opacity:.82}
  .pipe-list a:hover{background:var(--oc-surface-alt);text-decoration:underline}
  .film-frame:not(.is-fail) .shot:hover{border-color:var(--oc-muted)}
  .top-link:hover,.gal-title:hover{color:var(--oc-ink);text-decoration:underline}
  /* In the menu, hover fills the row. The mark on the side is for the current view only. */
  [data-nav=menu] :is(.nav-tabs button,.top-link):hover{background:color-mix(in srgb,var(--oc-ink) 9%,var(--oc-surface));color:var(--oc-ink);text-decoration:none}
  [data-nav=menu] .nav-tabs button:not([aria-selected=true]):hover{box-shadow:none}
}
/* RTL adjustments for directional glyphs, dropdown arrows, and chevrons. */
[dir=rtl] select,[dir=rtl] .tag-btn{background:linear-gradient(45deg,transparent 50%,currentColor 50%) left 12px center/6px 6px no-repeat,linear-gradient(-45deg,transparent 50%,currentColor 50%) left 17px center/6px 6px no-repeat,var(--oc-surface)}
[dir=rtl] :is(.steps-fold:not([open])>summary>span:first-child,.log:not([open]) summary>span:first-child,.tech:not([open])>summary>span:first-child,.pipe-group:not([open]) .pipe-label)::before{content:'◂ '}
[dir=rtl] :is(.test>details[open]>summary,.passed-group[open]>.passed-summary,.suite-card[open]>.suite-head,.suite-row[open]>summary,details.filter-scope[open]>summary,.tl-row[open]>summary) .chev{transform:rotate(-90deg)}
/* The guarantee: whatever the script does, no tooltip without a mouse. */
@media not all and (hover:hover) and (pointer:fine){.filter-tip,.pipe-tip{display:none!important}}
@media(forced-colors:active){
  .bar{border:1px solid CanvasText}
  .bar span{forced-color-adjust:none}
  .views [aria-pressed=true],.pager-btn[aria-current=page],.pipe-controls .pipe-play{forced-color-adjust:none;background:Highlight;color:HighlightText}
  .nav-tabs button[aria-selected=true]{outline:2px solid Highlight;outline-offset:-4px}
}
@media print{.raw-json,.js-only,.skip-link,.top-link,.controls{display:none}.top{position:static}.verdict,.block,.test{break-inside:avoid}}
`;
