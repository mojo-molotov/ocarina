import type { Router } from 'vitepress';

import { watch } from 'vue';

const KEY = 'ocarina:reloaded-page';

/* A tab opened before a deployment asks for files that no longer exist, and
   VitePress then says "page not found". When the server still has the page,
   load it again in full. Once only: a page that fails again shows the 404, so
   the tab can never reload in a loop. */
export function installStalePageRecovery(router: Router): void {
  if (typeof window === 'undefined' || !import.meta.env.PROD) return;
  watch(
    () => router.route.data,
    ({ isNotFound }) => {
      const { pathname } = location;
      if (isNotFound) void recover(pathname);
      else if (read() === pathname) sessionStorage.removeItem(KEY);
    },
    { flush: 'post' }
  );
}

async function recover(pathname: string): Promise<void> {
  if (read() === pathname) return;
  try {
    // `reload` skips the browser's cache, which may hold the old page.
    const { ok } = await fetch(pathname, { cache: 'reload' });
    if (!ok || location.pathname !== pathname) return;
    // Without a stored mark there is no protection against a loop: do nothing.
    sessionStorage.setItem(KEY, pathname);
  } catch {
    return;
  }
  location.reload();
}

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}
