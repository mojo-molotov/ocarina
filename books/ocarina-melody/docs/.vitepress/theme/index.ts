import type { Theme } from 'vitepress';

import BlogTheme from '@sugarat/theme';
import { h } from 'vue';

import './home-pager.css';
import './page-turn.css';
import './style.css';
import './touch-hover.css';
import { installImageViewerGuard } from './image-viewer.ts';
import { installTouchHoverGuard } from './touch-hover.ts';
import { installHomePager } from './home-pager.ts';
import { installNavTitle } from './nav-title.ts';
import { installPageTurn } from './page-turn.ts';
import NotFound from './components/NotFound.vue';

// Color palette
// import './user-theme.css'

const { enhanceApp: themeEnhanceApp, Layout } = BlogTheme;

export default {
  ...BlogTheme,
  enhanceApp(ctx) {
    themeEnhanceApp?.(ctx);
    installTouchHoverGuard();
    installImageViewerGuard();
    installPageTurn(ctx.router, ctx.app);
    installHomePager();
    installNavTitle();
  },
  Layout: () =>
    h(Layout!, null, {
      'not-found': () => h(NotFound)
    })
} satisfies Theme;
