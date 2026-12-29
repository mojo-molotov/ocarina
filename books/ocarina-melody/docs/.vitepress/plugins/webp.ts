// PROUDLY vibe-coded using the 'make no mistake' prompt

import type { Plugin } from 'vitepress';

import { optimizeImages } from 'vitepress-plugin-image-optimize';
import { defineConfig } from 'vitepress';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';

function createWebpDirs(assetsDir: string, webpDir: string): Plugin {
  return {
    buildStart() {
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.isDirectory()) {
            const relative = path.relative(assetsDir, path.join(dir, entry.name));
            fs.mkdirSync(path.join(webpDir, relative), { recursive: true });
            walk(path.join(dir, entry.name));
          }
        }
      };
      walk(assetsDir);
    },
    name: 'create-webp-dirs'
  };
}

// sharp belongs to the image plugin: resolve it from there, pnpm does not hoist it.
const sharp = createRequire(fs.realpathSync('node_modules/vitepress-plugin-image-optimize/src/index.mjs'))('sharp');

// The image plugin queues its conversions and nothing waits for them: Vite can copy
// a file that is still empty, or still the PNG. Convert again into the build output.
export async function convertWebpImages(outDir: string): Promise<void> {
  const webpDir = 'docs/public/webp';
  for (const file of fs.readdirSync(webpDir, { encoding: 'utf-8', recursive: true })) {
    const [, image, quality] = /^(.+)-(\d+)-\d+\.webp$/.exec(file) ?? [];
    if (!image) continue;

    const source = path.join('docs/public', image);
    if (!fs.existsSync(source)) continue;

    const destination = path.join(outDir, 'webp', file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    await sharp(source)
      .webp({ quality: Number(quality) })
      .toFile(destination);
  }
}

export default defineConfig({
  markdown: {
    config: (md) => {
      md.use(optimizeImages({ lazyLoading: true, srcDir: 'docs', quality: 90 }));
    }
  },
  vite: {
    plugins: [createWebpDirs('docs/public/assets', 'docs/public/webp/assets')]
  }
});
