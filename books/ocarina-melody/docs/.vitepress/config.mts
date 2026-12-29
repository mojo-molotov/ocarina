import { defineConfig } from 'vitepress';
import path from 'path';
import fs from 'fs';

import webpConfig, { convertWebpImages } from './plugins/webp.ts';
import { generateWellKnown } from './plugins/well-known.ts';
import { articleMarks } from './plugins/article-marks.ts';
import { generateSkills } from './plugins/skills.ts';
import { generateManual } from './plugins/manual.ts';
import { generateLlms } from './plugins/llm.ts';
import { generatePub } from './plugins/pub.ts';
import { blogTheme } from './blog-theme.ts';

const base = process.env.GITHUB_ACTIONS === 'true' ? '/ocarina/melody/' : '/';

export default defineConfig({
  vite: {
    plugins: [
      {
        transform(source, id) {
          if (id.endsWith('/BlogRecommendArticle.vue')) {
            // Keep the chapter number even when the sidebar is filtered.
            return source.replace('(isSearchActive ? 0 : startIdx) + idx + 1', 'recommendList.length - recommendList.indexOf(v)');
          }
        },
        name: 'chapter-numbers',
        enforce: 'pre'
      },
      {
        transform(source, id) {
          if (id.endsWith('/theme-default/components/VPNavAppearance.vue')) {
            return source
              .replace(
                '<script setup>',
                `<script setup>
import { inject } from 'vue'
const appearanceBusy = inject('appearance-busy')`
              )
              .replace('<VPSwitchAppearance ', '<BookSound /><VPSwitchAppearance :disabled="appearanceBusy" ');
          }
        },
        // Keep both preferences in the same measured group, including the
        // overflow menu and mobile navigation. VPNavAppearance has no slot.
        name: 'book-sound-beside-appearance',
        enforce: 'pre'
      },
      {
        transform(source, id) {
          if (id.includes('vitepress-plugin-pagefind') && id.endsWith('/CommandDialog.vue')) {
            return source.replace('appear :duration="250"', 'appear');
          }
          if (id.includes('vitepress-plugin-image-preview') && id.endsWith('/ImagePreview.vue')) {
            return source.replace('appear :duration="300"', 'appear');
          }
        },
        // Let Vue wait for the wrapper transition, including reduced motion.
        // The plugin otherwise unmounts the image unconditionally at 300 ms.
        name: 'dialog-css-duration',
        enforce: 'pre'
      },
      {
        load(id) {
          if (id.includes('@sugarat/theme') && id.includes('Pagination.vue')) {
            return fs.readFileSync(path.resolve(import.meta.dirname, 'theme/components/Pagination.vue'), 'utf-8');
          }
          if (id.includes('@sugarat/theme') && id.includes('BlogHomeBanner.vue')) {
            return fs.readFileSync(path.resolve(import.meta.dirname, 'theme/components/BlogHomeBanner.vue'), 'utf-8');
          }
        },
        name: 'patch-sugarat-components'
      },
      {
        config(config: any) {
          const blog = config?.vitepress?.site?.themeConfig?.blog;
          const siteLocales = config?.vitepress?.site?.locales;
          if (!blog?.locales || !siteLocales) return;

          const localeKeys = Object.keys(siteLocales);
          const nonRoot = localeKeys.filter((k) => k !== 'root');
          const inLocale = (route: string, k: string) => route === `/${k}` || route.startsWith(`/${k}/`);

          // The buggy filter is mutually exclusive, so unioning the per-locale lists
          // reconstructs the full set (blog.pagesData is absent in production builds).
          const all = new Map<string, any>();
          for (const k of localeKeys) {
            for (const page of blog.locales[k]?.pagesData ?? []) {
              all.set(page.route, page);
            }
          }
          const pages = [...all.values()];

          for (const k of localeKeys) {
            if (!blog.locales[k]) blog.locales[k] = {};
            blog.locales[k].pagesData = pages.filter((v) => (k === 'root' ? !nonRoot.some((nk) => inLocale(v.route, nk)) : inLocale(v.route, k)));
          }
        },
        // @sugarat/theme buckets articles into locales with `route.startsWith('/${k}')`
        // (no trailing slash), so a root-locale article whose slug starts with a locale
        // key — e.g. `ocarina-symphony` starts with `fr` — is misfiled into that
        // locale and dropped from English. Re-bucket with an exact `/${k}` or `/${k}/`
        // match after the theme's `config` hook has run.
        name: 'fix-sugarat-locale-prefix-match',
        enforce: 'post'
      },
      ...generateLlms(),
      ...generateSkills(),
      ...generateWellKnown(),
      ...generateManual(),
      ...generatePub(),
      ...(webpConfig.vite!.plugins as any)
    ],
    resolve: {
      alias: { 'theme-word-count': path.resolve(import.meta.dirname, '../../node_modules/@sugarat/theme/dist/utils/client/index.mjs') }
    }
  },
  locales: {
    fr: {
      themeConfig: {
        lastUpdated: {
          formatOptions: { dateStyle: 'medium', timeStyle: 'medium', forceLocale: true },
          text: 'Dernière mise à jour '
        },
        outline: {
          label: 'Sommaire',
          level: [2, 3]
        },
        returnToTopLabel: 'Retour en haut de page',
        skipToContentLabel: 'Passer au contenu',
        sidebarMenuLabel: 'Chapitres'
      },
      description: "Ocarina est le framework de test de navigateur web automatisé d'Igor.",
      title: "La Mélodie d'Ocarina",
      label: 'Français',
      lang: 'fr'
    },
    root: {
      themeConfig: {
        lastUpdated: {
          formatOptions: { dateStyle: 'medium', timeStyle: 'medium', forceLocale: true },
          text: 'Last update'
        },
        outline: {
          label: 'Table of contents'
        },
        skipToContentLabel: 'Skip to content',
        returnToTopLabel: 'Return to top',
        sidebarMenuLabel: 'Chapters'
      },
      description: "Ocarina is Igor's automated web browser testing framework.",
      title: 'The Melody of Ocarina',
      label: 'English',
      lang: 'en'
    }
  },
  transformHead({ page }) {
    const head: ['link', { type?: string; href: string; rel: string }][] = [
      ['link', { href: `${base}${page.startsWith('fr/') ? 'fr/' : ''}llms.txt`, rel: 'describedby' }],
      ['link', { href: `${base}.well-known/ard.json`, rel: 'ard' }],
      ['link', { href: `${base}.well-known/ai-catalog.json`, rel: 'ai-catalog' }]
    ];
    const markdownPage = page.endsWith('.html') ? page.replace(/\.html$/, '.md') : page.endsWith('.md') ? page : '';
    if (markdownPage !== '' && markdownPage !== '404.md' && !markdownPage.endsWith('index.md')) {
      head.unshift(['link', { href: `${base}${markdownPage}`, type: 'text/markdown', rel: 'alternate' }]);
    }
    return head;
  },
  sitemap: {
    // VitePress emits xhtml:link alternates for en/fr but no x-default
    // fallback. Google recommends an x-default hreflang pointing at the
    // default (English/root) version; add it to every multi-locale entry.
    transformItems: (items) =>
      items.map((item) => {
        if (!item.links?.length) return item;
        if (item.links.some((l) => l.lang === 'x-default')) return item;
        const root = item.links.find((l) => l.lang === 'en');
        if (!root) return item;
        return { ...item, links: [...item.links, { lang: 'x-default', url: root.url }] };
      }),
    hostname: 'https://mojo-molotov.github.io/ocarina/melody/'
  },

  themeConfig: {
    socialLinks: [
      {
        link: 'https://github.com/mojo-molotov/ocarina',
        icon: 'github'
      }
    ],
    lastUpdated: { formatOptions: { dateStyle: 'medium', timeStyle: 'medium', forceLocale: true } },
    outline: {
      level: [2, 3]
    },
    logo: '/logo.png'
  },
  markdown: {
    config: (md) => {
      webpConfig.markdown!.config!(md);
      const text = md.renderer.rules.text!;
      md.renderer.rules.text = (...args) => articleMarks(text(...args));
    }
  },
  async buildEnd({ outDir }) {
    await convertWebpImages(outDir);
  },
  head: [['link', { href: `${base}favicon.ico`, rel: 'icon' }]],
  extends: blogTheme,

  lastUpdated: true,
  lang: 'en',
  base
});
