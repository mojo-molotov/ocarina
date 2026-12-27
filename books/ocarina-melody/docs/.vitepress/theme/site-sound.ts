import type { Router } from 'vitepress';

import { withBase } from 'vitepress';
import { watch } from 'vue';

import { searchResizeSound, navigationSound, downloadSound, preparePaper, hoverSound, audible } from './book-sound.ts';
import { isPhoneOrTablet } from './device.ts';

const levels = {
  'focus-or-hover-article-preview-on-homepage': 0.1,
  'focus-or-hover-result-in-search-modal': 0.1,
  'background-music-loop': 0.035,
  'search-menu-close': 0.14,
  'search-menu-open': 0.07,
  'home-transition': 0.15,
  'image-change': 0.055,
  'article-open': 0.11,
  'theme-change': 0.12,
  'home-return': 0.11
};
type Track = keyof typeof levels;
const tracks = new Map<Track, HTMLAudioElement>();
const music = 'background-music-loop';
let installed = false;

export function installSiteSound(router: Router): void {
  if (typeof window === 'undefined' || installed || isPhoneOrTablet()) return;
  installed = true;
  // The short clips are ready before the first shortcut. Music still waits
  // for a user gesture and streams independently of the effects.
  for (const name of Object.keys(levels) as Track[]) if (name !== music) track(name).load();
  preparePaper();

  const root = document.documentElement;
  let collapsed = root.classList.contains('sidebar-collapsed');
  new MutationObserver(() => {
    const next = root.classList.contains('sidebar-collapsed');
    if (next !== collapsed && root.classList.contains('sidebar-animating')) navigationSound(!next);
    collapsed = next;
  }).observe(root, { attributeFilter: ['class'] });
  new MutationObserver((changes) => {
    if (changes.some(({ target }) => target instanceof Element && target.matches('.VPNavTranslations button[aria-expanded="true"]')))
      navigationSound(true);
  }).observe(document.body, { attributeFilter: ['aria-expanded'], subtree: true });

  // The cards preventDefault and use router.go. Only play once the requested
  // page actually loads, even if a disabled card receives a keyboard click.
  let pending: HTMLAnchorElement | null = null;
  window.addEventListener(
    'click',
    (event) => {
      pending = event.target instanceof Element ? event.target.closest('a.blog-item, .VPNavBarTitle a.title') : null;
      if (
        pending &&
        (event.button !== 0 ||
          event.metaKey ||
          event.ctrlKey ||
          event.altKey ||
          event.shiftKey ||
          pending.matches('[aria-disabled="true"], .disabled, [disabled]') ||
          pending.target === '_blank')
      )
        pending = null;
    },
    true
  );
  watch(
    () => router.route.path,
    () => {
      const link = pending;
      pending = null;
      if (!link || router.route.data.isNotFound || link.pathname !== location.pathname) return;
      if (link.matches('.blog-item') && document.querySelector('.VPDoc')) playEffect('article-open');
      else if (link.matches('.title') && document.querySelector('.VPHome')) playEffect('home-return');
    },
    { flush: 'post' }
  );

  function activate(event: Event): void {
    if (!event.isTrusted || (event.target instanceof Element && event.target.closest('.book-sound'))) return;
    play(music);
  }
  window.addEventListener('click', activate, true);
  window.addEventListener('keydown', activate, true);

  function sync(): void {
    if (!audible.value || document.hidden) {
      tracks.forEach((audio) => audio.pause());
    } else if (tracks.has(music)) {
      play(music);
    }
  }
  watch(audible, (enabled) => (enabled ? play(music) : sync()), { flush: 'sync' });
  document.addEventListener('visibilitychange', sync);

  // Follow Pagefind's scroll lock so Escape also stops height tracking.
  let panel: HTMLElement | null = null;
  let height = 0;
  let inputTime = -Infinity;
  let lastSound = -Infinity;
  function onSearchInput(): void {
    inputTime = performance.now();
  }
  // Measure the dialog itself: the results list may scroll inside a fixed panel.
  // Group the frames of the height transition and rapid successive updates.
  const resize = new ResizeObserver(([entry]) => {
    if (!panel || entry.target !== panel) return;
    const next = entry.contentRect.height;
    const delta = next - height;
    height = next;
    const now = performance.now();
    if (Math.abs(delta) < 1 || now - inputTime > 1500 || now - lastSound < 180) return;
    inputTime = -Infinity;
    lastSound = now;
    searchResizeSound(delta > 0);
  });
  // Hover, focus and keyboard selection (aria-selected) of a result.
  let lastItem: Element | null = null;
  // Choosing a result closes the modal and navigates: play the home-return
  // sound once the page changes instead of the modal close sound.
  let chosen = false;
  let navigated = false;
  let fromDoc = false;
  window.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      fromDoc = !!document.querySelector('.VPDoc');
      chosen = target instanceof Element && !!panel?.contains(target) && !!target.closest('[command-item]');
      // Closing search exposes the home card under the pointer before routing.
      if (chosen) lockCard();
    },
    true
  );
  watch(
    () => router.route.path,
    () => {
      if (!navigated) return;
      navigated = false;
      // Doc to doc already has the page-turn sound.
      if (!router.route.data.isNotFound && !(fromDoc && document.querySelector('.VPDoc'))) playEffect('home-return');
    },
    { flush: 'post' }
  );
  // After clicking a card, the page may flicker or lag before the doc loads:
  // don't replay the hover sound meanwhile.
  let cardLocked = false;
  let cardUnlock = 0;
  // Pressing the card already moves focus onto it (before the click event).
  const lockCard = (): void => {
    cardLocked = true;
    clearTimeout(cardUnlock);
    cardUnlock = window.setTimeout(() => (cardLocked = false), 4000);
  };
  const onCardPress = (event: Event): void => {
    if (event.target instanceof Element && event.target.closest('.VPHome a.blog-item')) lockCard();
  };
  window.addEventListener('pointerdown', onCardPress, true);
  window.addEventListener('click', onCardPress, true);
  watch(
    () => router.route.path,
    () => {
      clearTimeout(cardUnlock);
      cardUnlock = window.setTimeout(() => (cardLocked = false), 600);
    }
  );
  let lastCard: Element | null = null;
  const cardOf = (target: EventTarget | null): Element | null => (target instanceof Element ? target.closest('.VPHome a.blog-item') : null);
  function cardSound(event: Event): void {
    const card = cardOf(event.target);
    if (card === lastCard) return;
    lastCard = card;
    if (card && !cardLocked) playEffect('focus-or-hover-article-preview-on-homepage');
  }
  document.addEventListener('pointerover', cardSound, true);
  document.addEventListener('focusin', cardSound, true);
  document.addEventListener(
    'focusout',
    (event) => {
      // Moving focus within the same card is not leaving it.
      if (!cardOf((event as FocusEvent).relatedTarget) || cardOf((event as FocusEvent).relatedTarget) !== lastCard) lastCard = null;
    },
    true
  );
  let lastDownload = false;
  const downloadOf = (target: EventTarget | null): boolean => target instanceof Element && !!target.closest('a.download-button');
  function downloadHover(event: Event): void {
    const on = downloadOf(event.target);
    if (on && !lastDownload) downloadSound();
    lastDownload = on;
  }
  document.addEventListener('pointerover', downloadHover, true);
  document.addEventListener('focusin', downloadHover, true);
  document.addEventListener('focusout', () => (lastDownload = false), true);
  // Same breath as the language menu opening, on hover or focus of these controls.
  const breathSelector = [
    '.VPNavTranslations .VPMenuLink a:not(.active):not([aria-current])',
    '.VPNavBarTitle a.title',
    '.VPNavBar .blog-search',
    '.book-sound',
    '.VPSwitchAppearance',
    '.VPSocialLink',
    '.VPHome .sugar-pagination button:not(:disabled)',
    '.VPHome .sugar-pagination .sugar-pager li.number:not(.is-active)',
    '.recommend-container li:not(.active) a',
    '.VPDocAsideOutline .outline-link:not(.active)'
  ].join(',');
  let lastBreath: Element | null = null;
  function breathHover(event: Event): void {
    const el = event.target instanceof Element ? event.target.closest(breathSelector) : null;
    if (el === lastBreath) return;
    lastBreath = el;
    if (!el || (el.matches('.VPNavBarTitle a.title') && document.querySelector('.VPHome'))) return;
    if (el.matches('.book-sound') && !audible.value) return;
    hoverSound();
  }
  document.addEventListener('pointerover', breathHover, true);
  document.addEventListener('focusin', breathHover, true);
  document.addEventListener('focusout', () => (lastBreath = null), true);
  function itemSound(item: Element | null): void {
    if (!item || item === lastItem) return;
    lastItem = item;
    playEffect('focus-or-hover-result-in-search-modal');
  }
  const itemOf = (target: EventTarget | null): Element | null =>
    target instanceof Element && panel?.contains(target) ? target.closest('[command-item]') : null;
  document.addEventListener('pointerover', (event) => itemSound(itemOf(event.target)), true);
  document.addEventListener('focusin', (event) => itemSound(itemOf(event.target)), true);
  new MutationObserver((changes) => {
    for (const { target } of changes)
      if (target instanceof Element && panel?.contains(target) && target.matches('[command-item][aria-selected="true"]')) itemSound(target);
  }).observe(document.body, { attributeFilter: ['aria-selected'], subtree: true });
  new MutationObserver(() => {
    const open =
      document.body.style.overflow === 'hidden'
        ? (document.querySelector('.search-bar')?.closest<HTMLElement>('[command-dialog-wrapper]') ?? null)
        : null;
    if (open === panel) return;
    lastItem = null;
    if (!open && chosen) {
      chosen = false;
      navigated = true;
      panel?.removeEventListener('input', onSearchInput);
      resize.disconnect();
      panel = null;
      return;
    }
    tracks.get(open ? 'search-menu-close' : 'search-menu-open')?.pause();
    playEffect(open ? 'search-menu-open' : 'search-menu-close');
    panel?.removeEventListener('input', onSearchInput);
    resize.disconnect();
    panel = open;
    if (panel) {
      inputTime = -Infinity;
      height = panel.clientHeight;
      panel.addEventListener('input', onSearchInput);
      resize.observe(panel);
    }
  }).observe(document.body, { attributeFilter: ['style'], childList: true });
}

export function playEffect(name: Exclude<Track, typeof music>): void {
  play(name);
}

function play(name: Track): void {
  if (!audible.value || document.hidden) return;
  const audio = track(name);
  // Search results overlap: each hover plays on its own copy instead of restarting.
  if (name === 'focus-or-hover-result-in-search-modal') {
    const copy = new Audio(audio.src);
    copy.volume = audio.volume;
    void copy.play().catch(() => {});
    return;
  }
  if (audio.loop && !audio.paused) return;
  if (!audio.loop && audio.currentTime) audio.currentTime = 0;
  // Playback can still be blocked until a trusted gesture.
  void audio.play().catch(() => {});
}

function track(name: Track): HTMLAudioElement {
  let audio = tracks.get(name);
  if (!audio) {
    audio = new Audio(withBase(`/assets/sounds/${name}.ogg`));
    audio.preload = 'auto';
    audio.volume = levels[name] * (name === music ? 1 : 0.16);
    audio.loop = name === music;
    tracks.set(name, audio);
  }
  return audio;
}
