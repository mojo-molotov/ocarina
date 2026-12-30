import type { MarkdownRenderer } from 'vitepress';

import { createHash } from 'crypto';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';

const PUBLIC = 'docs/public';
const QUALITY = 90;

interface WebpImage {
  height: number;
  width: number;
  url: string;
}

async function convert(source: string): Promise<[string, WebpImage]> {
  const content = fs.readFileSync(source);
  const src = `/${path.relative(PUBLIC, source).split(path.sep).join('/')}`;
  // The name follows the content: a changed image gets a new address, and only that one.
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
  const url = `/webp${src}-${QUALITY}-${hash}.webp`;
  const destination = path.join(PUBLIC, url);

  if (!fs.existsSync(destination)) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    // Renamed once complete: a build that stops halfway leaves no broken image behind.
    const partial = `${destination}.${process.pid}.tmp`;
    await sharp(content).webp({ quality: QUALITY }).toFile(partial);
    fs.renameSync(partial, destination);
  }

  const { height, width } = await sharp(content).metadata();
  return [src, { height, width, url }];
}

async function convertAll(): Promise<Map<string, WebpImage>> {
  const assets = path.join(PUBLIC, 'assets');
  const sources = fs.readdirSync(assets, { encoding: 'utf-8', recursive: true }).filter((file) => /\.(png|jpe?g)$/i.test(file));
  return new Map(await Promise.all(sources.map((file) => convert(path.join(assets, file)))));
}

// VitePress makes several Markdown renderers: they share one conversion.
let converted: Promise<Map<string, WebpImage>> | undefined;

// Shows the images of docs/public/assets in WebP. They are all converted before the first
// page is drawn: Vite looks for the files, and drawing a page cannot wait for one.
// While the book is served for writing, a new image stays in its own format until a restart.
export async function webpImages(md: MarkdownRenderer): Promise<void> {
  const images = await (converted ??= convertAll());
  const drawImage = md.renderer.rules.image!;

  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const image = images.get(decodeURI(token.attrGet('src') ?? ''));
    if (!image) return drawImage(tokens, idx, options, env, self);

    const alt = md.utils.escapeHtml(token.content);
    const title = md.utils.escapeHtml(token.attrGet('title') ?? '');
    return `<img src="${encodeURI(image.url)}" alt="${alt}" title="${title}" width="${image.width}" height="${image.height}" loading="lazy" style="width: ${image.width}px;" />`;
  };
}
