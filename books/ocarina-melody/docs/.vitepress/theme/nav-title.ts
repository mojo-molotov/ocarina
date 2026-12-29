let installed = false;
let observing = false;

export function installNavTitle(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;
  window.addEventListener('resize', syncNaturalTitleWidth);
  void document.fonts.ready.then(syncNaturalTitleWidth);
  watchTitle();
}

function watchTitle(): void {
  syncNaturalTitleWidth();
  const title = document.querySelector('.VPNavBarTitle');
  if (!(title instanceof HTMLElement)) {
    requestAnimationFrame(watchTitle);
    return;
  }
  if (observing) return;
  observing = true;
  // The logo and the web font arrive after the first measurement.
  const sizes = new ResizeObserver(syncNaturalTitleWidth);
  const observeContents = (): void => {
    sizes.disconnect();
    for (const node of title.querySelectorAll('.title > *')) sizes.observe(node);
    syncNaturalTitleWidth();
  };
  observeContents();
  new MutationObserver(observeContents).observe(title, {
    characterData: true,
    childList: true,
    subtree: true
  });
}

/* Measures the logo and text, not the link: its width is forced by style.css. */
function syncNaturalTitleWidth(): void {
  const link = document.querySelector('.VPNavBarTitle .title');
  if (!link) return;
  const contents = document.createRange();
  contents.selectNodeContents(link);
  // Browsers lay out in 64ths of a pixel: a whole pixel would nudge Search.
  const width = Math.ceil(contents.getBoundingClientRect().width * 64) / 64;
  if (width <= 0) return;
  document.documentElement.style.setProperty('--nav-title-natural', `${width}px`);
}
