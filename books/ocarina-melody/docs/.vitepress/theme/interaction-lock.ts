// Capture before Pagefind's shortcuts. The router has its own guard.
// The stage itself is the lock, so removing it also releases every exit path.
export function installInteractionLock(): void {
  if (typeof window === 'undefined') return;
  const guard = (event: Event) => {
    const theme = document.documentElement.classList.contains('changing-theme');
    if (!theme && !document.querySelector('.page-turn-stage')) return;
    const target = event.target instanceof Element ? event.target : null;
    if (event instanceof KeyboardEvent) {
      // Leave browser shortcuts alone except for the site's own search shortcut.
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() !== 'k' && event.key !== 'Tab') return;
      if (event.key === 'F12' || event.key === 'F5') return;
      if (target?.closest('.book-sound') && (event.key === 'Enter' || event.key === ' ')) return;
    } else if (target?.closest('.book-sound, .VPSocialLink[target="_blank"][href*="github.com"]')) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of ['keydown', 'click', 'auxclick', 'pointerdown', 'mousedown']) {
    window.addEventListener(type, guard, { passive: false, capture: true });
  }
}

// A non-passive listener on the whole site would put every ordinary
// scroll through the main thread. Install it only for the transition.
export function lockScroll(): () => void {
  const controller = new AbortController();
  const prevent = (event: Event) => event.preventDefault();
  for (const type of ['wheel', 'touchmove']) {
    window.addEventListener(type, prevent, { signal: controller.signal, passive: false, capture: true });
  }
  return () => controller.abort();
}
