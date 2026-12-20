import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";

/**
 * After an in-app page change, moves keyboard focus to the new page and
 * reads its title to screen readers. Without this, focus stays on a link
 * that no longer exists and the change is silent.
 */
export function RouteAnnouncer() {
  const router = useRouter();
  const [message, setMessage] = useState("");

  useEffect(() => {
    let timer = 0;
    const unsubscribe = router.subscribe("onResolved", (event) => {
      // The first load is announced by the browser itself.
      if (!event.fromLocation || !event.pathChanged) return;
      document.getElementById("main")?.focus({ preventScroll: true });
      window.clearTimeout(timer);
      // The page title is written just after the new screen renders.
      timer = window.setTimeout(() => setMessage(document.title), 120);
    });
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
    };
  }, [router]);

  return (
    <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  );
}
