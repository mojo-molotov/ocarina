import type { Theme } from 'vitepress';

import { defineComponent, h } from 'vue';
import BlogTheme from '@sugarat/theme';

import { installInteractionLock } from './interaction-lock.ts';
import HomeAtmosphere from './components/HomeAtmosphere.vue';
import { installImageViewerGuard } from './image-viewer.ts';
import './home-pager.css';
import './page-turn.css';
import './style.css';
import './touch-hover.css';
import { installStalePageRecovery } from './stale-page.ts';
import { installTouchHoverGuard } from './touch-hover.ts';
import { installSiteSound } from './site-sound.ts';
import { installHomePager } from './home-pager.ts';
import BookSound from './components/BookSound.vue';
import { installNavTitle } from './nav-title.ts';
import { installPageTurn } from './page-turn.ts';
import NotFound from './components/NotFound.vue';
import { useAppearance } from './appearance.ts';
import { isPhoneOrTablet } from './device.ts';

// Color palette
// import './user-theme.css'

const { enhanceApp: themeEnhanceApp, Layout } = BlogTheme;

export default {
  ...BlogTheme,
  enhanceApp(ctx) {
    installInteractionLock();
    themeEnhanceApp?.(ctx);
    ctx.app.component('BookSound', BookSound);
    if (typeof window !== 'undefined') document.documentElement.classList.toggle('mobile-device', isPhoneOrTablet());
    installSiteSound(ctx.router);
    installTouchHoverGuard();
    installImageViewerGuard();
    installPageTurn(ctx);
    installHomePager();
    installNavTitle();
    installStalePageRecovery(ctx.router);
  },
  Layout: defineComponent({
    setup() {
      useAppearance();
      return () =>
        h(Layout!, null, {
          'home-hero-before': () => h(HomeAtmosphere),
          'not-found': () => h(NotFound)
        });
    }
  })
} satisfies Theme;
