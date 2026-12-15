"use client";
import { signal } from "@/lib/quality";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Check, LinkSimple, UsersThree } from "@phosphor-icons/react";
import { priorities, sharedOffers, type RoomView, type Vote } from "@/lib/partner";
import type { SavedQuote } from "@/lib/saved-quotes";
import { formatZar, toZar, toCents } from "@/lib/engine/money";
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent-fill px-4 text-body font-medium text-on-accent disabled:opacity-60";
const action = "min-h-11 px-2 text-body font-medium text-accent disabled:opacity-60";
const field =
  "min-h-11 w-full rounded-input border border-line-strong bg-shell px-3 text-body text-ink";
function call(body: object, signal?: AbortSignal) {
  return fetch("/api/partners", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
}
type Invite = { host: string; guest: string };
export function HostRoom({ quotes }: { quotes: SavedQuote[] }) {
  const storage = "truequote.room.active";
  const [invite, setInvite] = useState<Invite | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(storage) ?? "null");
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!quotes.length && !invite) return null;
  async function start() {
    setBusy(true);
    setError("");
    try {
      const res = await call({ action: "start", offers: sharedOffers(quotes) });
      if (!res.ok) throw Error();
      const keys = (await res.json()) as Invite;
      setInvite(keys);
      try {
        sessionStorage.setItem(storage, JSON.stringify(keys));
        window.dispatchEvent(new Event(storage));
      } catch {
        setError("Keep this window open to manage your room.");
      }
    } catch {
      setError("Could not start a room. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-3 border-y border-line py-4 text-body text-ink">
      {invite ? (
        <LivePartner
          access={invite.host}
          guest={invite.guest}
          onClosed={() => {
            setInvite(null);
            try {
              sessionStorage.removeItem(storage);
              window.dispatchEvent(new Event(storage));
            } catch {
              /* Already unavailable */
            }
          }}
        />
      ) : (
        <>
          <p className="font-semibold">Decide together</p>
          <p>
            Share the saved offer names, prices, catches and dates for 24 hours. Anyone with the
            link can view them and change the partner vote. Your chat and profile stay private.
          </p>
          <button type="button" disabled={busy} className={primary} onClick={start}>
            <UsersThree aria-hidden />
            {busy ? "Starting…" : "Start live review"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function LivePartner({
  access,
  guest,
  onClosed,
}: {
  access: string;
  guest?: string;
  onClosed?: () => void;
}) {
  const [view, setView] = useState<RoomView | null>(null);
  const [connection, setConnection] = useState("Connecting…");
  const [awaiting, ack] = useState(0);
  const pending = awaiting > (view?.revision ?? 0);
  const [note, setNote] = useState("");
  const [closing, setClosing] = useState(false);
  const [done, setDone] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const link = guest ? window.location.origin + "/partner#" + guest : "";
  useEffect(() => {
    if (done) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function watch() {
      let delay = 100;
      try {
        const response = await call({ action: "watch", key: access }, abort.signal);
        if (response.status === 410) {
          setDone(true);
          return;
        }
        if (!response.ok || !response.body) throw Error();
        const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
        let line = "";
        while (!abort.signal.aborted) {
          const chunk = await reader.read();
          if (chunk.done) break;
          line += chunk.value;
          const parts = line.split("\n");
          line = parts.pop() ?? "";
          for (const part of parts) {
            if (!part) continue;
            const next = JSON.parse(part) as RoomView;
            setView((old) => (!old || old.revision <= next.revision ? next : old));
            setConnection("Live");
          }
        }
      } catch {
        if (!abort.signal.aborted) {
          signal("reconnecting");
          setConnection("Reconnecting…");
          delay = 4000;
        }
      }
      if (!abort.signal.aborted) timer = setTimeout(watch, delay);
    }
    void watch();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [access, done]);
  async function update(vote?: Vote) {
    ack(Infinity);
    setNote("");
    try {
      const res = await call(
        vote ? { action: "vote", key: access, ...vote } : { action: "end", key: access },
      );
      if (res.status === 410 || (!vote && res.ok)) {
        setDone(true);
        return;
      }
      if (!res.ok) throw Error();
      const revision = Number(res.headers.get("X-Room-Revision"));
      if (!revision) throw Error();
      ack(revision);
    } catch {
      setNote("Could not confirm that change. Check your selection and try again.");
      ack(0);
    }
  }
  if (done)
    return (
      <div role="status">
        This review has ended or expired.{" "}
        {onClosed ? (
          <button type="button" className={action} onClick={onClosed}>
            Back to saved offers
          </button>
        ) : (
          <Link className={action} href="/">
            Start a comparison
          </Link>
        )}
      </div>
    );
  const mine = guest ? view?.owner : view?.partner;
  const other = guest ? view?.partner : view?.owner;
  const shared =
    connection === "Live" && !pending && mine?.pick !== null && mine?.pick === other?.pick;
  return (
    <div className="space-y-4 text-body text-ink">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="flex items-center gap-2">
          <span
            className={
              "size-2 rounded-full " + (connection === "Live" ? "bg-accent-fill" : "bg-ink-muted")
            }
          />
          {connection}
        </strong>
        {view && (
          <span className="text-callout text-ink-muted">
            Ends{" "}
            {new Date(view.expires).toLocaleString("en-ZA", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        )}
      </div>
      {guest && (
        <>
          <button
            type="button"
            className={primary}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setNote("Invite link copied. Share it privately.");
              } catch {
                setShowLink(true);
              }
            }}
          >
            <LinkSimple aria-hidden />
            Copy invite link
          </button>
          {showLink && (
            <input
              readOnly
              className={field}
              aria-label="Private invite link"
              value={link}
              onFocus={(e) => e.target.select()}
            />
          )}
        </>
      )}
      <p role="status">{pending ? "Saving your choice…" : note}</p>
      {view && mine && other && (
        <>
          <p className="text-ink-muted">
            Shared snapshot · later changes to your saved offers stay separate. Anyone with the link
            can change the partner vote. Check the terms with the provider. A pick here never
            applies for a quote.
          </p>
          <label className="block font-medium">
            Your priority
            <select
              disabled={pending || connection !== "Live"}
              value={mine.priority}
              className={field + " mt-2"}
              onChange={(e) => void update({ ...mine, priority: e.target.value })}
            >
              <option value="">Choose a priority</option>
              {priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <p aria-live="polite" className="rounded-input bg-inset px-3 py-3">
            Partner priority · {other.priority || "Waiting for a choice"}
            <br />
            Partner pick · {other.pick === null ? "Undecided" : view.offers[other.pick].name}
          </p>
          <div className="divide-y divide-line">
            {view.offers.map((q, i) => (
              <section className="space-y-2 py-4" key={i}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="wrap-anywhere">
                    {q.provider} · {q.name}
                  </strong>
                  {other.pick === i && (
                    <span className="text-callout font-medium text-accent">Partner pick</span>
                  )}
                </div>
                <p className="text-catch">
                  {q.finePrintCatch || "Full terms missing. Confirm all charges."}
                </p>
                <p className="text-callout text-ink-muted">
                  Saved {new Date(q.savedAt).toLocaleDateString("en-ZA")}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-title-3 tabular-nums">{formatZar(q.monthlyZar)}</strong>{" "}
                    / month
                  </span>
                  <button
                    type="button"
                    className={mine.pick === i ? primary : action}
                    aria-pressed={mine.pick === i}
                    disabled={pending || connection !== "Live"}
                    onClick={() => void update({ ...mine, pick: mine.pick === i ? null : i })}
                  >
                    {mine.pick === i ? (
                      <>
                        <Check aria-hidden />
                        Your pick
                      </>
                    ) : (
                      "Pick this"
                    )}
                  </button>
                </div>
              </section>
            ))}
          </div>
          <div role="status" className="min-h-14">
            {shared ? (
              <p className="confirmed rounded-input bg-accent-soft p-3 font-medium text-accent">
                You both picked {view.offers[mine.pick!].name}.
              </p>
            ) : mine.pick !== null && other.pick !== null && !pending && connection === "Live" ? (
              <div className="space-y-2">
                <strong>Different picks</strong>
                <p>
                  Your priority · {mine.priority || "Undecided"}
                  <br />
                  Partner priority · {other.priority || "Undecided"}
                </p>
                {[mine.pick, other.pick].map((id, i) => {
                  const offer = view.offers[id];
                  return (
                    <p key={id}>
                      {i ? "Partner" : "You"} · {offer.name} ·{" "}
                      <span className="text-catch">
                        {offer.finePrintCatch || "Confirm charges"}
                      </span>{" "}
                      · {formatZar(offer.monthlyZar)} / month
                    </p>
                  );
                })}
                <p className="font-semibold">
                  Monthly difference ·{" "}
                  {formatZar(
                    toZar(
                      Math.abs(
                        toCents(view.offers[mine.pick].monthlyZar) -
                          toCents(view.offers[other.pick].monthlyZar),
                      ),
                    ),
                  )}
                </p>
              </div>
            ) : (
              <p>{mine.pick === null ? "You’re undecided." : "Waiting for agreement."}</p>
            )}
          </div>
        </>
      )}
      {guest && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="min-h-11 font-medium text-catch"
            onClick={() => (closing ? void update() : setClosing(true))}
          >
            {closing ? "Confirm end for everyone" : "End live review"}
          </button>
          {closing && (
            <button type="button" className={action} onClick={() => setClosing(false)}>
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  );
}
