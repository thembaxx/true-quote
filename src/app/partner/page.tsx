"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { LivePartner } from "@/components/LivePartner";
function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}
export default function PartnerPage() {
  const key = useSyncExternalStore(
    subscribe,
    () => location.hash.slice(1),
    () => null,
  );
  return (
    <main className="mx-auto max-w-[38rem] space-y-6 px-5 py-8 text-ink">
      <p className="font-medium text-accent">QuoteDesk</p>
      <h1 className="text-title-1 font-bold">Review together</h1>
      {key === null ? (
        "Opening…"
      ) : /^[a-f0-9]{64}$/.test(key) ? (
        <LivePartner key={key} access={key} />
      ) : (
        <p>
          Ask your partner for the full invite link or{" "}
          <Link className="underline" href="/">
            start a comparison
          </Link>
          .
        </p>
      )}
    </main>
  );
}
