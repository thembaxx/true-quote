"use client";

import { useCallback, useEffect, useState } from "react";

export type Notification = {
  id: string;
  type: "reminder" | "offer-update" | "info";
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  quoteId?: string;
  action?: { label: string; onClick: () => void };
};

const NOTIFICATIONS_KEY = "truequote.notifications";

const DEFAULT_NOTIFICATIONS: Notification[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

let notificationsCache: Notification[] | null = null;

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = () => {
    notificationsCache = null;
    listener();
  };
  try {
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      listeners.delete(listener);
    };
  } catch {
    listeners.delete(listener);
    return () => {};
  }
}

function getNotificationsSnapshot(): Notification[] {
  if (notificationsCache !== null) return notificationsCache;
  try {
    const stored = localStorage.getItem(NOTIFICATIONS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Notification[];
      notificationsCache = parsed.filter(
        (n: Notification) =>
          n.id && n.title && n.createdAt && Date.now() - n.createdAt < 30 * 24 * 60 * 60 * 1000,
      );
      return notificationsCache;
    }
  } catch {
    // Private mode can refuse storage.
  }
  return [...DEFAULT_NOTIFICATIONS];
}

function setNotifications(next: Notification[]): void {
  notificationsCache = next;
  try {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
  } catch {
    // Refused store still keeps notifications for this page view.
  }
  notify();
}

export function useNotifications(): {
  notifications: Notification[];
  unreadCount: number;
  add: (notification: Omit<Notification, "id" | "createdAt" | "read">) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
} {
  const [notifications, setNotificationsState] = useState<Notification[]>(() =>
    getNotificationsSnapshot(),
  );

  useEffect(() => {
    const unsubscribe = subscribe(() => {
      setNotificationsState(getNotificationsSnapshot());
    });
    return unsubscribe;
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const add = useCallback((notification: Omit<Notification, "id" | "createdAt" | "read">) => {
    const next: Notification = {
      ...notification,
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      read: false,
    };
    setNotificationsState((current) => {
      const updated = [next, ...current].slice(0, 50);
      setNotifications(updated);
      return updated;
    });
  }, []);

  const markRead = useCallback((id: string) => {
    setNotificationsState((current) => {
      const updated = current.map((n) => (n.id === id ? { ...n, read: true } : n));
      setNotifications(updated);
      return updated;
    });
  }, []);

  const markAllRead = useCallback(() => {
    setNotificationsState((current) => {
      const updated = current.map((n) => ({ ...n, read: true }));
      setNotifications(updated);
      return updated;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setNotificationsState((current) => {
      const updated = current.filter((n) => n.id !== id);
      setNotifications(updated);
      return updated;
    });
  }, []);

  return { notifications, unreadCount, add, markRead, markAllRead, remove };
}
