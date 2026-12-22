"use client";

import { useEffect, useRef } from "react";
import { readSavedQuotes } from "@/lib/saved-quotes";
import { useNotifications } from "@/lib/notifications";
import { useSettings } from "@/lib/settings";

/**
 * Checks saved quotes on mount and when preferences change, then creates
 * in-app notifications for quote reminders (quotes due for review) and offer
 * updates (saved quotes whose figures may have gone stale). Only runs when the
 * corresponding notification preference is enabled.
 */
export function NotificationGenerator() {
  const { prefs } = useSettings();
  const { add } = useNotifications();
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;

    const now = Date.now();
    const quotes = readSavedQuotes(window.localStorage, now);

    // Quote reminders: saved quotes that haven't been reviewed in 30 days.
    if (prefs.quoteReminders && quotes.length > 0) {
      const overdue = quotes.filter((q) => now - q.savedAt > 30 * 24 * 60 * 60 * 1000);
      for (const quote of overdue) {
        const days = Math.round((now - quote.savedAt) / (24 * 60 * 60 * 1000));
        add({
          type: "reminder",
          title: `Review ${quote.provider} ${quote.name}`,
          body: `Saved ${days} days ago. Prices and exclusions may have changed. Recheck before deciding.`,
          quoteId: quote.productId,
        });
      }
    }

    // Offer updates: saved quotes older than 7 days may have stale figures.
    if (prefs.offerUpdates && quotes.length > 0) {
      const stale = quotes.filter((q) => now - q.savedAt > 7 * 24 * 60 * 60 * 1000);
      for (const quote of stale) {
        const days = Math.round((now - quote.savedAt) / (24 * 60 * 60 * 1000));
        add({
          type: "offer-update",
          title: `${quote.provider} quote may have changed`,
          body: `Saved ${days} days ago. Check whether the monthly figure or catch is still current.`,
          quoteId: quote.productId,
        });
      }
    }
  }, [prefs.quoteReminders, prefs.offerUpdates, add]);

  return null;
}
