import { nextTick, provide, ref } from 'vue';
import { useData } from 'vitepress';

import { lockScroll } from './interaction-lock.ts';
import { playEffect } from './site-sound.ts';

export function useAppearance(): void {
  const { isDark } = useData();
  const busy = ref(false);
  provide('appearance-busy', busy);
  provide('toggle-appearance', async () => {
    if (busy.value || document.querySelector('.page-turn-stage')) return;
    busy.value = true;
    const target = !isDark.value;
    const change = async () => {
      if (isDark.value === target) return;
      isDark.value = target;
      await nextTick();
      if (isDark.value === target) playEffect('theme-change');
    };
    const root = document.documentElement;
    const unlock = lockScroll();
    try {
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await change();
        return;
      }
      root.classList.add('changing-theme');
      await document.startViewTransition(change).finished;
    } finally {
      root.classList.remove('changing-theme');
      unlock();
      busy.value = false;
    }
  });
}
