// The same vector ink goes into the live line, the curtain and every
// print. Native color glyphs can change size when an SVG is rasterized.
const marks = new Map([
  [
    '📖',
    `<path fill="#28527d" d="M1 5h22v16H1z"/><path fill="#fffdf3" stroke="#92a6ba" d="M2 3q5-1 10 2 5-3 10-2v15q-5-1-10 2-5-3-10-2z"/>
  <path fill="none" stroke="#9faab4" d="M12 5v15M4 7l6 1m-6 2 6 1m-6 2 6 1m4-6 6-1m-6 4 6-1m-6 4 6-1"/><path fill="#b13d32" d="M16 4h2v7l-1-1-1 1z"/>`
  ],
  [
    '🐱',
    `<path fill="#ffb538" d="M2 13V2l6 4q4-1 8 0l6-4v11a10 9 0 0 1-20 0"/><path stroke="#573720" stroke-width="2.5" stroke-linecap="round" d="M8 11v1m8-1v1"/><path fill="#a84045" d="M9 15h6l-3 3z"/>`
  ],
  [
    '⚠️',
    `<path fill="#ffca28" stroke="#e9a309" stroke-linejoin="round" d="M12 2 23 21H1z"/><path stroke="#302210" stroke-width="2.6" stroke-linecap="round" d="M12 9v5m0 3.5v.1"/>`
  ],
  [
    '✈️',
    `<path fill="#87c6ef" stroke="#28527d" stroke-linejoin="round" d="m3 16 4 1 4-5-9-5 2-2 11 3 5-5q4-2 2 2l-5 5 3 11-2 2-5-9-5 4 1 4-2 1-2-4-4-2z"/>`
  ],
  ['✅', `<rect x="1" y="1" width="22" height="22" rx="5" fill="#379742"/><path fill="none" stroke="white" stroke-width="3" d="m5 12 5 5 9-10"/>`]
]);

export function articleMarks(html: string): string {
  return html.replace(
    /📖|⚠️|✅|🐱|✈️/gu,
    (glyph) => `<span class="article-mark"><span>${glyph}</span><svg aria-hidden="true" viewBox="0 0 24 24">${marks.get(glyph)}</svg></span>`
  );
}
