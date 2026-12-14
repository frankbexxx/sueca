import { bindCapacitorBackButton } from '../navigation/useShellBrowserBack';

/**
 * Complementary flush points. Durability does not depend on them.
 * pagehide starts a flush and does not wait for it: an async write
 * started while the page is closing is not guaranteed to finish.
 */
export function bindSoloLifecycle(handlers: {
  onFlush: () => void;
  onBack: () => void;
}): () => void {
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') handlers.onFlush();
  };
  const onPageHide = () => {
    handlers.onFlush();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  let removeBack: (() => void) | undefined;
  let unbound = false;
  void bindCapacitorBackButton(() => handlers.onBack(), () => true).then((remove) => {
    if (unbound) {
      remove?.();
      return;
    }
    removeBack = remove;
  });
  return () => {
    unbound = true;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    removeBack?.();
  };
}
