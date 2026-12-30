"use client";

import { useEffect } from "react";

/**
 * Registers the offline worker for every route in production. The worker
 * claims its clients on activation, so the current page is covered without a
 * reload. Development skips registration so HMR stays untouched.
 */
export function PwaRuntime() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | null = null;
    let disposed = false;
    const register = async () => {
      try {
        const next = await navigator.serviceWorker.register("/desk-offline.js", {
          scope: "/",
          updateViaCache: "none",
        });
        if (!disposed) registration = next;
      } catch {
        // Private windows or blocked storage still get the online app.
      }
    };
    void register();
    const refresh = () => {
      if (document.visibilityState !== "visible" || !registration) return;
      void registration.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return null;
}
