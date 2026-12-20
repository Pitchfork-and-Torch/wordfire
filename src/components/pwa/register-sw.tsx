import { useEffect } from "react";

/**
 * Registers the service worker that keeps local play working offline.
 * Only the published site gets it: during development a cached copy of the
 * code would hide fresh edits, so any worker left over there is removed.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (!import.meta.env.PROD) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
        .catch(() => {});
      return;
    }
    const id = window.setTimeout(() => {
      void navigator.serviceWorker.register("/sw.js").catch(() => {
        /* the offline shell is optional */
      });
    }, 800);
    return () => window.clearTimeout(id);
  }, []);

  return null;
}
