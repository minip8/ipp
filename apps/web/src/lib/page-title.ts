import { useLayoutEffect } from 'react';

/**
 * Names the tab after what the page shows, once that is known; null leaves the page's own title.
 * Next.js can write its title after the page has mounted, so ours is put back when that happens.
 */
export function usePageTitle(name: string | null | undefined) {
  const title = name ? `${name} · interview++` : null;
  // A layout effect, so that leaving takes our title away before the next page's is written.
  useLayoutEffect(() => {
    if (!title) return;
    let theirs = document.title;
    const apply = () => {
      // Without a <title> to write in, the browser would add one that Next.js does not know of.
      if (document.title === title || !document.head.querySelector('title')) return;
      theirs = document.title;
      document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      if (document.title === title) document.title = theirs;
    };
  }, [title]);
}
