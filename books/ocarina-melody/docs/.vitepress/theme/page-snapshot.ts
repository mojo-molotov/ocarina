/* Turns a part of the page into a picture that WebGL can bend. The browser draws it
   itself, from an SVG that holds the HTML, the styles, the fonts and the images: such
   a picture may load nothing from outside. */

type Face = { ranges: [number, number][]; rule: CSSFontFaceRule; base: string };

const files = new Map<string, Promise<string>>();

let sheets = { faces: [] as Face[], signature: '', css: '' };

/* The browser waits for the main font of a picture, not for those of the other
   alphabets, which come just after it. */
const lateFontsMs = 60;

/* What surrounds the copy only lends it its styles, and takes no room. */
const still = `
*, *::before, *::after { animation: none !important; transition: none !important; }
.page-snapshot-shell { display: contents !important; }
`;

/* `copy` is already placed in the window by its own style. The picture has the size
   of the window. */
export async function takeSnapshot(copy: HTMLElement, around: HTMLElement[]): Promise<HTMLImageElement> {
  const { innerHeight, innerWidth } = window;
  const { faces, css } = readSheets();
  const [fonts] = await Promise.all([embedFonts(faces, getComputedStyle(document.body).fontFamily, copy), embedImages(copy)]);

  let tree: HTMLElement = copy;
  for (const parent of around) {
    const shell = parent.cloneNode(false) as HTMLElement;
    shell.append(tree);
    tree = shell;
  }

  const root = document.documentElement;
  const markup = new XMLSerializer().serializeToString(tree).replaceAll(/\p{Cc}/gu, (letter) => ('\t\n\r'.includes(letter) ? letter : ''));
  // The styles of :root apply to the outermost element, which is the SVG here.
  const names = [...root.attributes]
    .filter(({ name }) => !/^(width|height|xmlns)/.test(name))
    .map(({ value, name }) => `${name}="${escapeText(value)}"`);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" ${names.join(' ')} width="${innerWidth}" height="${innerHeight}">` +
    `<style>${escapeText(`${fonts}${css}${still}svg { font-size: ${getComputedStyle(root).fontSize}; }`)}</style>` +
    `<foreignObject width="${innerWidth}" height="${innerHeight}">${markup}</foreignObject></svg>`;

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  await new Promise((resolve) => setTimeout(resolve, lateFontsMs));
  return image;
}

/* The styles of an element depend on what surrounds it: its parents, emptied, from
   the closest to the farthest. */
export function surroundings(element: Element): HTMLElement[] {
  const parents: HTMLElement[] = [];
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const shell = parent.cloneNode(false) as HTMLElement;
    shell.classList.add('page-snapshot-shell');
    parents.push(shell);
  }
  return parents;
}

/* Reads the images of a page ahead of its picture. */
export function readImages(copy: HTMLElement): void {
  for (const { src } of copy.querySelectorAll('img')) if (src && !src.startsWith('data:')) embed(src).catch(() => undefined);
}

/* Only the fonts whose characters appear in the text. */
async function embedFonts(faces: Face[], families: string, copy: HTMLElement): Promise<string> {
  const codes = [...new Set(copy.textContent)].map((letter) => letter.codePointAt(0) ?? 0);
  const slanted = copy.querySelector('em, i, cite, dfn, address') !== null;
  const wanted = faces.filter(
    ({ ranges, rule }) =>
      families.includes(rule.style.getPropertyValue('font-family')) &&
      (slanted || rule.style.getPropertyValue('font-style') !== 'italic') &&
      (ranges.length === 0 || codes.some((code) => ranges.some(([from, to]) => code >= from && code <= to)))
  );
  const texts = await Promise.all(
    wanted.map(async ({ rule, base }) => {
      const path = /url\("?([^")]+)"?\)/.exec(rule.style.getPropertyValue('src'))?.[1];
      return path === undefined ? '' : rule.cssText.replace(path, await embed(new URL(path, base).href));
    })
  );
  return texts.join('\n');
}

/* A picture has no mouse and its own width: media queries are settled here, as the
   window answers them. */
function readRules(rules: CSSRuleList, base: string, faces: Face[]): string {
  const texts: string[] = [];
  for (const rule of rules) {
    if (rule instanceof CSSFontFaceRule) faces.push({ ranges: readRanges(rule), rule, base });
    else if (rule instanceof CSSMediaRule) {
      if (window.matchMedia(rule.conditionText).matches) texts.push(readRules(rule.cssRules, base, faces));
    } else if (rule instanceof CSSGroupingRule && !(rule instanceof CSSStyleRule)) {
      texts.push(`${rule.cssText.slice(0, rule.cssText.indexOf('{'))}{${readRules(rule.cssRules, base, faces)}}`);
    } else if (!(rule instanceof CSSKeyframesRule)) texts.push(rule.cssText);
  }
  return texts.join('\n');
}

async function readFile(url: string): Promise<string> {
  const response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      resolve(String(reader.result));
    });
    reader.addEventListener('error', () => {
      reject(new Error(`Unreadable: ${url}`));
    });
    reader.readAsDataURL(blob);
  });
}

function readSheets(): typeof sheets {
  const all = [...document.styleSheets];
  const signature = [window.innerWidth, ...all.map((sheet) => sheet.cssRules.length)].join(' ');
  if (sheets.signature === signature) return sheets;

  const faces: Face[] = [];
  const css = all.map((sheet) => readRules(sheet.cssRules, sheet.href ?? document.baseURI, faces)).join('\n');
  sheets = { signature, faces, css };
  return sheets;
}

async function embedImages(copy: HTMLElement): Promise<void> {
  await Promise.all(
    [...copy.querySelectorAll('img')].map(async (image) => {
      const { src } = image;
      image.removeAttribute('srcset');
      image.removeAttribute('loading');
      if (src && !src.startsWith('data:')) image.setAttribute('src', await embed(src).catch(() => src));
    })
  );
}

function readRanges(rule: CSSFontFaceRule): [number, number][] {
  const value = rule.style.getPropertyValue('unicode-range');
  return [...value.matchAll(/U\+([\dA-F]+)(?:-([\dA-F]+))?/gi)].map(([, from = '0', to = from]) => [
    Number.parseInt(from, 16),
    Number.parseInt(to, 16)
  ]);
}

async function embed(url: string): Promise<string> {
  const reading = files.get(url) ?? readFile(url);
  files.set(url, reading);
  try {
    return await reading;
  } catch (error) {
    files.delete(url);
    throw error;
  }
}

function escapeText(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
}
