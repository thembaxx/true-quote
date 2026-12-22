"use client";

import { useState } from "react";
import { Bell } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useNotifications } from "@/lib/notifications";

export function NotificationBell() {
  const { notifications, unreadCount, markAllRead, markRead, remove } = useNotifications();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-haspopup="dialog"
        className="grid size-11 place-items-center rounded-full text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent relative"
      >
        <Bell aria-hidden className="size-5" />
        {unreadCount > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-1 size-4 rounded-full bg-accent-fill text-on-accent text-caption font-bold flex items-center justify-center"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        sidebar
        footer={
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-body text-ink-muted">
            Reminders for quotes you are weighing and alerts when a saved quote&apos;s figures may
            have changed. Turn either on in Settings &gt; Notifications.
          </p>
          {notifications.length === 0 ? (
            <p className="text-caption text-ink-muted">No notifications yet.</p>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col gap-1 p-3 rounded-card border border-line bg-surface-raised ${
                    n.read ? "opacity-70" : "border-accent-fill bg-inset/50"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className={`text-title-3 font-semibold text-ink ${
                        n.type === "offer-update" ? "text-accent-fill" : "text-ink"
                      }`}
                    >
                      {n.title}
                    </span>
                    {n.read && <span className="ml-auto text-caption text-ink-muted">Read</span>}
                  </div>
                  <p className="text-footnote text-ink-muted">{n.body}</p>
                  <div className="flex items-end gap-2">
                    <span className="text-micro text-ink-subtle">
                      {new Date(n.createdAt).toLocaleDateString("en-ZA", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="text-micro text-ink-muted underline underline-offset-2 hover:text-ink"
                    >
                      Mark read
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(n.id)}
                      className="text-micro text-warn underline underline-offset-2 hover:text-warn"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={markAllRead}
                className="w-full min-h-11 text-callout font-medium text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
              >
                Mark all read
              </button>
            </div>
          )}
        </div>
      </Sheet>
    </>
  );
}
