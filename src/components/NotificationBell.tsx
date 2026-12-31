"use client";

import { useState } from "react";
import { Bell } from "@phosphor-icons/react/dist/csr/Bell";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { duration, ease, press, spring } from "@/lib/motion";
import { useNotifications } from "@/lib/notifications";

export function NotificationBell() {
  const { notifications, unreadCount, markAllRead, markRead, remove } = useNotifications();
  const [open, setOpen] = useState(false);
  const reduce = useAppReducedMotion();

  if (!notifications.length && !open) return null;
  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen(true)}
        whileTap={reduce ? undefined : press}
        transition={spring.snappy}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative grid size-11 place-items-center rounded-full text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Bell aria-hidden className="size-5" weight={unreadCount > 0 ? "fill" : "regular"} />
        <AnimatePresence initial={false}>
          {unreadCount > 0 && (
            <motion.span
              key="badge"
              aria-hidden
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              transition={reduce ? { duration: duration.micro } : spring.snappy}
              className="pointer-events-none absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-fill px-1 text-micro font-semibold leading-none tabular-nums text-on-accent ring-2 ring-page"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        sidebar
        footer={
          <div className="flex flex-col gap-2">
            {unreadCount > 0 && (
              <Button variant="secondary" fullWidth className="rounded-full" onClick={markAllRead}>
                Mark all read
              </Button>
            )}
            <Button
              variant="primary"
              fullWidth
              className="rounded-full"
              onClick={() => setOpen(false)}
            >
              Done
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-footnote text-ink-muted">
            Reminders for quotes you are weighing and alerts when a saved quote&apos;s figures may
            have changed. Manage either in Settings.
          </p>
          {notifications.length === 0 ? (
            <div className="rounded-row bg-inset px-4 py-8 text-center">
              <p className="text-callout font-medium text-ink">Price change reminders</p>
              <p className="mt-1 text-caption text-ink-muted">
                Save a quote and enable offer updates to hear when its figures may have changed.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5 overflow-hidden rounded-row bg-inset">
              <AnimatePresence initial={false}>
                {notifications.map((n) => (
                  <motion.li
                    key={n.id}
                    layout={!reduce}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                    transition={
                      reduce ? { duration: duration.micro, ease: ease.out } : spring.gentle
                    }
                    className={`flex flex-col gap-1.5 px-4 py-3.5 transition-opacity duration-micro ease-ui ${
                      n.read ? "opacity-75" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`text-callout font-semibold leading-snug ${
                          n.type === "offer-update" && !n.read ? "text-accent" : "text-ink"
                        }`}
                      >
                        {n.title}
                      </span>
                      {n.read && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-caption text-ink-subtle">
                          <Check aria-hidden className="size-3.5" weight="bold" />
                          Read
                        </span>
                      )}
                    </div>
                    <p className="text-footnote text-ink-muted">{n.body}</p>
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-caption tabular-nums text-ink-subtle">
                        {new Date(n.createdAt).toLocaleDateString("en-ZA", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                      <div className="flex items-center gap-1">
                        {!n.read && (
                          <button
                            type="button"
                            onClick={() => markRead(n.id)}
                            className="inline-flex min-h-11 items-center rounded-control px-2.5 text-caption font-medium text-ink transition-colors duration-micro ease-ui active:bg-line/70 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => remove(n.id)}
                          className="inline-flex min-h-11 items-center rounded-control px-2.5 text-caption font-medium text-warn transition-colors duration-micro ease-ui active:bg-warn-soft [@media(hover:hover)_and_(pointer:fine)]:hover:bg-warn-soft/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </Sheet>
    </>
  );
}
