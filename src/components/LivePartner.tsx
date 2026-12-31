"use client";
import { readRand } from "@/lib/entry-values";
import { signal } from "@/lib/quality";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { LinkSimple } from "@phosphor-icons/react/dist/csr/LinkSimple";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";
import { commonGround, priorities, sharedOffers, type RoomView, type Vote } from "@/lib/partner";
import type { SavedQuote } from "@/lib/saved-quotes";
import { formatZar, toZar, toCents } from "@/lib/engine/money";
import { Select } from "./ui/Select";
import { Disclosure } from "./ui/Accordion";
import { Checkbox } from "./ui/Checkbox";
import { Textarea } from "./ui/Textarea";
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent-fill px-4 text-body font-medium text-on-accent disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60";
const action =
  "min-h-11 px-2 text-body font-medium text-ink underline-offset-4 hover:underline disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60";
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
  const [blind, hide] = useState(false);
  const [readOnly, restrict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!quotes.length && !invite) return null;
  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await call({
        action: "start",
        readOnly,
        blind: blind && !readOnly,
        offers: sharedOffers(quotes),
      });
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
            link can view them{readOnly ? "" : " and change the partner vote"}. Your chat and
            profile stay private.
          </p>
          <label className="flex min-h-11 items-center gap-2">
            <Checkbox disabled={busy} checked={readOnly} onCheckedChange={restrict} />
            View only, disable voting and comments for everyone
          </label>
          {!readOnly && (
            <label className="flex min-h-11 items-center gap-2">
              <Checkbox checked={blind} disabled={busy} onCheckedChange={hide} />
              Reveal priorities only when both people have chosen
            </label>
          )}
          <button
            type="button"
            aria-disabled={busy || undefined}
            aria-busy={busy || undefined}
            className={primary}
            onClick={() => void start()}
          >
            <UsersThree aria-hidden />
            {busy ? "Starting…" : "Start live review"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function SharedBudget({ plan, view }: { plan: NonNullable<Vote["proposal"]>; view: RoomView }) {
  const [adjust, set] = useState("");
  if (plan.budget === undefined || plan.expenses === undefined) return null;
  const budget = plan.budget,
    expenses = plan.expenses;
  const limit = adjust ? readRand(adjust) : toZar(budget);
  return (
    <div className="my-3 space-y-3">
      <p>
        Proposed monthly budget {formatZar(toZar(budget))}. Other costs {formatZar(toZar(expenses))}
        . Check exclusions and separate fees on each offer.
      </p>
      <label className="block">
        Try a private budget (R)
        <input
          className={field}
          inputMode="decimal"
          placeholder={String(toZar(budget))}
          value={adjust}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {limit === null ? (
        <p>Enter a valid amount.</p>
      ) : (
        view.offers.map((o, i) => {
          const left = toCents(limit) - expenses - toCents(o.monthlyZar);
          return (
            <p key={i}>
              <strong>{o.name}</strong>
              <span className="block text-catch">
                {o.finePrintCatch || "Confirm charges first."}
              </span>
              {formatZar(toZar(Math.abs(left)))} {left < 0 ? "over budget" : "left"}
            </p>
          );
        })
      )}
      {adjust && (
        <button className={action} type="button" onClick={() => set("")}>
          Reset private preview
        </button>
      )}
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
  const [includeBudget, include] = useState(false);
  const [limit, setLimit] = useState("");
  const [costs, setCosts] = useState("0");
  const amount = readRand(limit),
    expenses = readRand(costs);
  const [proposal, propose] = useState("");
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
    if (pending || (vote && connection !== "Live")) return;
    ack(Infinity);
    setNote("");
    try {
      if (
        vote &&
        vote.approved !== undefined &&
        (vote.approved !== vote.pick || !vote.reviewed?.includes(vote.approved))
      )
        vote = { ...vote, approved: undefined };
      const res = await call(
        vote ? { action: "vote", key: access, ...vote } : { action: "end", key: access },
      );
      if (res.status === 410 || (!vote && res.ok)) {
        setDone(true);
        return;
      }
      if (res.status === 409) {
        ack(0);
        setNote("Another edit arrived. Review the latest choices before retrying.");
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
          <Link className={action} href="/app">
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
      {view?.readOnly && (
        <section aria-label="View-only comparison" className="space-y-3">
          <strong>View only</strong>
          <p>
            Voting and comments are disabled. Prices are indicative. Confirm the terms with the
            provider.
          </p>
          {view.offers.map((o, i) => (
            <div key={i} className="border-t border-line pt-3 wrap-anywhere">
              <strong>
                <span className="flex min-w-0 flex-col">
                  <strong>{o.provider}</strong>
                  <span className="text-caption text-ink-muted">{o.name}</span>
                </span>
              </strong>
              <p className="text-catch">
                {o.finePrintCatch || "Full terms missing. Confirm the charges before deciding."}
              </p>
              <p>{formatZar(o.monthlyZar)} monthly</p>
            </div>
          ))}
        </section>
      )}
      {view && !view.readOnly && mine && other && (
        <>
          <Disclosure
            label={<>Find common ground, {commonGround(view).length}</>}
            triggerClassName={action}
            className="border-b border-line"
            contentClassName="pb-0"
          >
            <p>
              Includes offers you both picked or marked Interested with no outstanding concerns in
              reactions. Check the actual terms together.
            </p>
            {commonGround(view).map(({ o, i, checked }) => (
              <section key={i} className="border-t border-line py-2">
                <strong>{o.name}</strong>
                <p className="text-catch">{o.finePrintCatch || "Confirm restrictions first."}</p>
                <p>
                  {formatZar(o.monthlyZar)} monthly,{" "}
                  {checked ? "Both checked" : "Review terms and resolve questions"}
                </p>
                {checked && mine.pick === i && other.pick === i && (
                  <>
                    <button
                      type="button"
                      className={action}
                      disabled={connection !== "Live"}
                      aria-disabled={pending || undefined}
                      aria-busy={pending || undefined}
                      onClick={() => {
                        if (!pending && connection === "Live")
                          void update({ ...mine, approved: mine.approved === i ? undefined : i });
                      }}
                    >
                      {mine.approved === i ? "Withdraw approval" : "Approve this choice"}
                    </button>
                    <p role="status">
                      {mine.approved === i && other.approved === i
                        ? "Both approved this saved offer. No application has been made."
                        : other.approved === i
                          ? "Partner approved."
                          : "Waiting for partner approval."}
                    </p>
                  </>
                )}
              </section>
            ))}
            {!commonGround(view).length && (
              <p>Review the same offer together and mark your reactions below.</p>
            )}
          </Disclosure>
          {!!view.changes?.length && (
            <Disclosure label="Recent activity" triggerClassName={action} contentClassName="pb-0">
              {view.changes.map((c, i) => (
                <p key={i}>
                  {c.by}, {c.what}, {new Date(c.at).toLocaleTimeString("en-ZA")}
                </p>
              ))}
            </Disclosure>
          )}
          <p className="text-ink-muted">
            Shared snapshot. Later saved-offer changes stay separate. Anyone with the link can
            change the partner vote. Check the terms with the provider. A pick here never applies
            for a quote.
          </p>
          <p className="text-ink-muted">
            {connection !== "Live"
              ? "Checking connection…"
              : view.partnerActive
                ? "Partner active recently"
                : "Waiting for partner activity"}
          </p>
          <Disclosure
            label="Agree on a change"
            triggerClassName="py-2 font-medium text-ink"
            className="border-y border-line"
            contentClassName="pb-0"
          >
            <p>
              Agree on an assumption for a new comparison. The shared prices stay unchanged. The
              other person can read what you post. Leave out private details.
            </p>
            {other.proposal && (
              <div className="my-2 rounded-input bg-inset p-3 wrap-anywhere">
                <strong>Partner proposes</strong>
                <p>{other.proposal.text}</p>
                <SharedBudget key={other.proposal.id} plan={other.proposal} view={view} />
                <button
                  type="button"
                  className={action}
                  disabled={connection !== "Live"}
                  aria-disabled={pending || undefined}
                  aria-busy={pending || undefined}
                  onClick={() => {
                    if (!pending && connection === "Live")
                      void update({
                        ...mine,
                        accepted:
                          mine.accepted === other.proposal?.id ? undefined : other.proposal?.id,
                      });
                  }}
                >
                  {mine.accepted === other.proposal.id
                    ? "Withdraw agreement"
                    : "Agree to this change"}
                </button>
              </div>
            )}
            {mine.proposal && (
              <p className="wrap-anywhere">
                Your proposal, {mine.proposal.text},{" "}
                {other.accepted === mine.proposal.id ? "Accepted" : "Awaiting agreement"}
                <button
                  type="button"
                  className={action}
                  disabled={connection !== "Live"}
                  aria-disabled={pending || undefined}
                  aria-busy={pending || undefined}
                  onClick={() => {
                    if (!pending && connection === "Live")
                      void update({ ...mine, proposal: undefined });
                  }}
                >
                  Withdraw
                </button>
              </p>
            )}
            {mine.proposal && (
              <SharedBudget key={mine.proposal.id} plan={mine.proposal} view={view} />
            )}
            <label>
              Proposed change
              <input
                className={field}
                maxLength={200}
                value={proposal}
                onChange={(e) => propose(e.target.value)}
              />
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <Checkbox checked={includeBudget} onCheckedChange={include} />
              Share a budget scenario with everyone who has the link
            </label>
            {includeBudget && (
              <>
                <label className="block">
                  Monthly budget to share (R)
                  <input
                    inputMode="decimal"
                    className={field}
                    value={limit}
                    onChange={(e) => setLimit(e.target.value)}
                  />
                </label>
                <label className="block">
                  Other monthly costs to share (R)
                  <input
                    inputMode="decimal"
                    className={field}
                    value={costs}
                    onChange={(e) => setCosts(e.target.value)}
                  />
                </label>
              </>
            )}
            <button
              type="button"
              className={action}
              disabled={
                (includeBudget && (amount === null || expenses === null)) ||
                !proposal.trim() ||
                connection !== "Live"
              }
              aria-disabled={pending || undefined}
              aria-busy={pending || undefined}
              onClick={() => {
                if (pending || connection !== "Live") return;
                void update({
                  ...mine,
                  proposal: {
                    id: crypto.randomUUID(),
                    text: proposal.trim(),
                    ...(includeBudget && amount !== null && expenses !== null
                      ? { budget: toCents(amount), expenses: toCents(expenses) }
                      : {}),
                  },
                });
              }}
            >
              Share proposal
            </button>
          </Disclosure>
          <label className="block font-medium">
            Your priority
            {view.blind && (
              <span className="block font-normal">
                Priorities appear once both sides choose. Picks, reactions and comments are shared
                immediately.
              </span>
            )}{" "}
            <Select
              label="Your priority"
              className="mt-2"
              disabled={connection !== "Live"}
              value={mine.priority}
              onChange={(value) => {
                if (!pending) void update({ ...mine, priority: value });
              }}
              options={[
                { value: "", label: "Choose a priority" },
                ...priorities.map((p) => ({ value: p, label: p })),
              ]}
            />
          </label>
          <p aria-live="polite" className="rounded-input bg-inset px-3 py-3">
            {mine.priority && other.priority && (
              <>
                <strong>
                  {mine.priority === other.priority
                    ? "You agree on the priority."
                    : mine.pick !== null && mine.pick === other.pick
                      ? "Same pick, different priorities."
                      : "Different priorities. Review the trade-offs together."}
                </strong>
                <br />
              </>
            )}
            Partner priority, {other.priority || "Waiting for a choice"}
            <br />
            Partner pick, {other.pick === null ? "Undecided" : view.offers[other.pick].name}
          </p>
          <div className="space-y-4">
            {view.offers.map((q, i) => (
              <section className="space-y-2" key={i}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="wrap-anywhere">
                    {q.provider}, {q.name}
                  </strong>
                  {other.pick === i && (
                    <span className="text-callout font-medium text-ink-muted">Partner pick</span>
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
                    <strong className="figure text-figure-row font-semibold tabular-nums">
                      {formatZar(q.monthlyZar)}
                    </strong>{" "}
                    / month
                  </span>
                  <button
                    type="button"
                    className={mine.pick === i ? primary : action}
                    aria-pressed={mine.pick === i}
                    disabled={connection !== "Live"}
                    aria-disabled={pending || undefined}
                    aria-busy={pending || undefined}
                    onClick={() => {
                      if (!pending && connection === "Live")
                        void update({ ...mine, pick: mine.pick === i ? null : i });
                    }}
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
                <Disclosure
                  label={<>Questions and checks {other.comments?.[i] ? ", Partner comment" : ""}</>}
                  className="space-y-3 pb-2"
                  triggerClassName="py-2 font-medium text-ink"
                  contentClassName="pb-0"
                >
                  <div className="block">
                    <span className="text-ink-muted">Your reaction</span>
                    <Select
                      label="Your reaction"
                      disabled={connection !== "Live"}
                      value={mine.reactions?.[i] ?? ""}
                      onChange={(value) => {
                        if (pending) return;
                        void update({
                          ...mine,
                          reactions: view.offers.map((_, n) =>
                            i === n ? value : (mine.reactions?.[n] ?? ""),
                          ),
                        });
                      }}
                      options={[
                        { value: "", label: "No reaction" },
                        ...["Interested", "Concerned", "Need details"].map((r) => ({
                          value: r,
                          label: r,
                        })),
                      ]}
                    />
                  </div>
                  {other.reactions?.[i] && <p>Partner reaction, {other.reactions[i]}</p>}
                  {other.comments?.[i] && (
                    <p className="rounded-input bg-inset p-3 wrap-anywhere">
                      Partner, {other.comments[i]} {other.resolved?.includes(i) ? ", Resolved" : ""}
                    </p>
                  )}
                  {mine.comments?.[i] && (
                    <label className="flex min-h-11 items-center gap-2">
                      <Checkbox
                        checked={!!mine.resolved?.includes(i)}
                        disabled={connection !== "Live"}
                        onCheckedChange={(checked) => {
                          if (pending) return;
                          void update({
                            ...mine,
                            resolved: checked
                              ? [...(mine.resolved ?? []), i]
                              : mine.resolved?.filter((n) => n !== i),
                          });
                        }}
                      />
                      My question is resolved
                    </label>
                  )}
                  <form
                    key={mine.comments?.[i] ?? ""}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (pending || connection !== "Live") return;
                      const text = String(
                        new FormData(e.currentTarget).get("comment") ?? "",
                      ).trim();
                      void update({
                        ...mine,
                        resolved: mine.resolved?.filter((n) => n !== i),
                        approved: undefined,
                        comments: view.offers.map((_, j) =>
                          j === i ? text : (mine.comments?.[j] ?? ""),
                        ),
                      });
                    }}
                  >
                    <label>
                      Shared question or comment
                      <Textarea
                        name="comment"
                        maxLength={300}
                        defaultValue={mine.comments?.[i] ?? ""}
                      />
                    </label>
                    <p>
                      Everyone with the link can read this. Leave out private details. Clear and
                      save to remove.
                    </p>
                    <button
                      type="submit"
                      className={action}
                      disabled={connection !== "Live"}
                      aria-disabled={pending || undefined}
                      aria-busy={pending || undefined}
                    >
                      Save shared comment
                    </button>
                  </form>
                  <label className="flex min-h-11 items-center gap-2">
                    <Checkbox
                      disabled={connection !== "Live"}
                      checked={mine.reviewed?.includes(i) ?? false}
                      onCheckedChange={(checked) => {
                        if (pending) return;
                        void update({
                          ...mine,
                          reviewed: checked
                            ? [...(mine.reviewed ?? []), i]
                            : mine.reviewed?.filter((v) => v !== i),
                        });
                      }}
                    />
                    I checked these terms
                  </label>
                  <p>
                    {other.reviewed?.includes(i)
                      ? "Partner checked these terms"
                      : "Partner has not checked these terms yet."}
                  </p>
                </Disclosure>
              </section>
            ))}
          </div>
          <div role="status" className="min-h-14">
            {shared ? (
              <p className="confirmed rounded-input border border-line bg-inset p-3 font-medium text-ink">
                You both picked {view.offers[mine.pick!].name}.
                <button
                  type="button"
                  className={action}
                  onClick={async () => {
                    const index = mine.pick!;
                    const o = view.offers[index];
                    const text = [
                      "QuoteDesk, shared choice",
                      o.provider + ", " + o.name,
                      o.finePrintCatch || "Confirm full terms.",
                      formatZar(o.monthlyZar) + " a month",
                      "Priorities, " +
                        (mine.priority || "Undecided") +
                        " / " +
                        (other.priority || "Undecided"),
                      mine.reviewed?.includes(index) && other.reviewed?.includes(index)
                        ? "Both reviewed the terms."
                        : "Review outstanding.",
                      "Indicative snapshot. Confirm terms with the provider.",
                    ].join("\n");
                    try {
                      await navigator.clipboard.writeText(text);
                      setNote("Copied shared decision without comments or room link.");
                    } catch {
                      setNote("Could not copy. Select the offer text instead.");
                    }
                  }}
                >
                  Copy shared decision
                </button>
              </p>
            ) : mine.pick !== null && other.pick !== null && !pending && connection === "Live" ? (
              <div className="space-y-2">
                <strong>Different picks</strong>
                <p>
                  Your priority, {mine.priority || "Undecided"}
                  <br />
                  Partner priority, {other.priority || "Undecided"}
                </p>
                {[mine.pick, other.pick].map((id, i) => {
                  const offer = view.offers[id];
                  return (
                    <p key={id}>
                      {i ? "Partner" : "You"}, {offer.name},{" "}
                      <span className="text-catch">
                        {offer.finePrintCatch || "Confirm charges"}
                      </span>{" "}
                      , {formatZar(offer.monthlyZar)} / month
                    </p>
                  );
                })}
                <p className="font-semibold">
                  Monthly difference,{" "}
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
            className="min-h-11 font-medium text-catch aria-disabled:pointer-events-none aria-disabled:opacity-60"
            aria-disabled={pending || undefined}
            aria-busy={pending || undefined}
            onClick={() => {
              if (pending) return;
              if (closing) void update();
              else setClosing(true);
            }}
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
