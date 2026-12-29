const fineHoverQuery = '(hover: hover) and (pointer: fine)';
const hoverEvents = ['mouseenter', 'mouseleave', 'pointerenter', 'pointerleave'] as const;

let installed = false;

export function installTouchHoverGuard(): void {
  if (typeof window === 'undefined' || installed) return;
  installed = true;

  for (const type of hoverEvents) {
    document.addEventListener(type, blockHoverPointer, true);
  }
}

export function canHover(): boolean {
  return window.matchMedia(fineHoverQuery).matches;
}

function blockHoverPointer(event: Event): void {
  if (!canHover()) event.stopImmediatePropagation();
}
