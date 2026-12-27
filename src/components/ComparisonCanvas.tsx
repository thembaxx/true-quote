"use client";
import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Segmented } from "./ui/Segmented";
import type { UIMessage } from "ai";
import { CommitmentPlanner } from "./CommitmentPlanner";
import { useReading } from "./ReadingPreferences";
import { focusOf } from "@/lib/presentation";
import { evidenceFor } from "@/lib/focused-evidence";
import { formatZar } from "@/lib/engine/money";
import { keepMoneyTogether } from "@/lib/keep-money";
import { replyToOffer } from "@/lib/refine-event";
import { Sheet } from "./ui/Sheet";
import { Select } from "./ui/Select";
import { Checkbox } from "./ui/Checkbox";
import { DecisionLab } from "./DecisionLab";
import { RateCardNote } from "./RateCardNote";
import { Limits, GpComparison } from "./DecisionTools";
import { OfferName } from "./ui/OfferName";
const wide = "(min-width: 1200px)";
const watch = (cb: () => void) => {
  const m = matchMedia(wide);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const button = "min-h-11 text-left font-medium text-accent hover:underline";
function ComparisonContent({
  turn,
  messages,
  chatId,
  halted,
  close,
}: {
  turn: string;
  messages: UIMessage[];
  chatId: string;
  halted: ReadonlySet<string>;
  close: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { copy } = useReading();
  const desktop = useSyncExternalStore(
    watch,
    () => matchMedia(wide).matches,
    () => false,
  );
  const rows = useMemo(
    () =>
      messages.flatMap((m) => {
        if (m.role !== "assistant" || focusOf(m) || halted.has(m.id)) return [];
        const data = evidenceFor(m);
        return data?.comparable ? [{ ...data, id: m.id }] : [];
      }),
    [messages, halted],
  );
  const key = "truequote.canvas." + chatId;
  const [pins, pin] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? "[]");
      return Array.isArray(saved) ? saved.filter((v) => typeof v === "string").slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [selected, select] = useState(searchParams.get("canvasComparison") ?? turn);
  const row = rows.find((r) => r.id === selected) ?? rows.at(-1);
  const [tab, setTab] = useState(searchParams.get("canvasTab") ?? "Explore");

  // Keep existing scroll and selection state synchronized with browser history.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    const selectedId = searchParams.get("canvasComparison");
    // oxlint-disable-next-line react/set-state-in-effect -- synchronize UI state with browser navigation.
    select(selectedId && rows.some((item) => item.id === selectedId) ? selectedId : turn);
    const nextTab = searchParams.get("canvasTab");
    // oxlint-disable-next-line react/set-state-in-effect -- synchronize UI state with browser navigation.
    setTab(
      nextTab && ["Pin offers", "Household", "Budget", "GP visits"].includes(nextTab)
        ? nextTab
        : "Explore",
    );
  }, [searchParams, rows, turn]);

  function change(next: string) {
    setTab(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === "Explore") params.delete("canvasTab");
    else params.set("canvasTab", next);
    const search = params.toString();
    router.replace(pathname + (search ? `?${search}` : ""), { scroll: false });
  }
  const all = rows.flatMap((r, i) =>
    r.offers.map((o) => ({
      offer: o,
      row: r,
      id: JSON.stringify([r.id, o.productId]),
      number: i + 1,
    })),
  );
  function toggle(id: string) {
    const next = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id].slice(0, 6);
    pin(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Optional. */
    }
  }
  const content = row ? (
    <div className="space-y-4 text-body wrap-anywhere text-ink">
      <div className="block">
        <Select
          showLabel
          label="Comparison"
          value={row.id}
          onChange={(value) => {
            const params = new URLSearchParams(searchParams.toString());
            params.set("canvasComparison", value);
            params.delete("canvasTab");
            select(value);
            setTab("Explore");
            router.replace(`${pathname}?${params}`, { scroll: false });
          }}
          options={rows.map((r, i) => ({
            value: r.id,
            label: `${i + 1}, ${r.offers[0].provider}, ${
              r.chips.map((c) => c.label).join(", ") || r.offers[0].name
            }`,
          }))}
        />
      </div>
      <Segmented
        className="flex w-full flex-wrap rounded-control [&>*]:min-w-0 [&>*]:flex-auto [&>*]:rounded-mini [&>*]:px-2 [&_span]:whitespace-normal [&_span]:wrap-anywhere"
        value={tab}
        label="Comparison tools"
        options={[
          { value: "Explore", label: copy.explore },
          { value: "Pin offers", label: copy.pin },
          { value: "Household", label: copy.house },
          { value: "Budget", label: copy.limit },
          ...(row.offers[0].category === "medical" && row.offers.length > 1
            ? [{ value: "GP visits", label: "GP visits" }]
            : []),
        ]}
        onValueChange={change}
      />
      <div hidden={tab !== "Household"}>
        <CommitmentPlanner
          items={all.filter((v) => pins.includes(v.id))}
          close={close}
          pin={() => change("Pin offers")}
        />
      </div>
      <div key={row.id}>
        <div hidden={tab !== "Explore"}>
          <DecisionLab
            months={row.months}
            offers={row.offers}
            turn={row.id}
            scope={key + "." + row.id}
            close={close}
          />
        </div>
        <div hidden={tab !== "Budget"}>
          <Limits offers={row.offers} expanded />
        </div>
        {tab === "GP visits" && (
          <GpComparison offers={row.offers} storageKey={"truequote.gp." + chatId + "." + row.id} />
        )}
        {tab === "Pin offers" && (
          <div className="space-y-3">
            <p>
              Pin up to six offers across comparisons in this tab. Inputs and periods may differ.
              Check the original terms before comparing.
            </p>
            {all
              .filter((item) => item.row === row)
              .map(({ offer: o, id }) => (
                <label
                  key={id}
                  className="flex min-h-11 cursor-pointer items-center gap-1 rounded-control active:bg-inset"
                >
                  <Checkbox
                    checked={pins.includes(id)}
                    disabled={pins.length >= 6 && !pins.includes(id)}
                    onCheckedChange={() => toggle(id)}
                  />
                  <OfferName provider={o.provider} name={o.name} />
                </label>
              ))}
            {all
              .filter((v) => pins.includes(v.id))
              .map(({ offer: o, row: r, id }) => (
                <section className="space-y-1 border-t border-line pt-3" key={id}>
                  <OfferName provider={o.provider} name={o.name} />
                  <p>{r.chips.map((c) => c.label).join(", ")}</p>
                  <p className="text-catch">{keepMoneyTogether(o.finePrintCatch)}</p>
                  <p className="font-semibold tabular-nums">{formatZar(o.monthlyZar)} a month</p>
                  <RateCardNote productId={o.productId} />
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className={button}
                      onClick={() => {
                        close();
                        replyToOffer(o, "the catch", o.finePrintCatch, r.id, "catch");
                      }}
                    >
                      Ask about this offer
                    </button>
                    <button type="button" className={button} onClick={() => toggle(id)}>
                      Unpin
                    </button>
                  </div>
                </section>
              ))}
          </div>
        )}
      </div>
      <button
        type="button"
        className={button}
        onClick={() => {
          close();
          requestAnimationFrame(() => {
            const el = document.getElementById("answer-" + row.id);
            el?.focus({ preventScroll: true });
            el?.scrollIntoView({ block: "start" });
          });
        }}
      >
        Return to the original answer
      </button>
    </div>
  ) : (
    <p>
      Complete a verified comparison first. Older offers with changed rates need a fresh comparison.
    </p>
  );
  return desktop ? (
    <aside
      aria-label="Comparison canvas"
      className="comparison-canvas fixed inset-y-0 right-0 z-40 w-[26rem] overflow-y-auto overscroll-contain border-l border-line bg-shell px-5 pb-8"
    >
      <header className="sticky top-0 z-10 mb-3 flex items-center justify-between border-b border-line bg-shell py-2">
        <h2 className="text-title-3 font-semibold">Comparison canvas</h2>
        <button type="button" className={button} onClick={close}>
          Close
        </button>
      </header>
      {content}
    </aside>
  ) : (
    <Sheet open title="Comparison canvas" onClose={close}>
      {content}
    </Sheet>
  );
}

export default function ComparisonCanvas(props: Parameters<typeof ComparisonContent>[0]) {
  return (
    <Suspense>
      <ComparisonContent {...props} />
    </Suspense>
  );
}
