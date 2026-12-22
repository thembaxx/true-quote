"use client";
import { reminderStatus } from "@/lib/desk-export";
import { changedSources } from "@/lib/rate-history";
import type { UIMessage } from "ai";
import { signal } from "@/lib/quality";
import { useMemo, useState } from "react";
import { activateDesk, labelArchive, archives, removeTree, restoreTree } from "@/lib/branches";
import { ArrowRight, GitBranch, Trash } from "@phosphor-icons/react";
import { Button } from "./ui/Button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/Accordion";
import { Select } from "./ui/Select";
import { Input } from "./ui/Input";
import { Badge } from "./ui/Badge";
function archivePreview(a: ReturnType<typeof archives>[number]) {
  try {
    const history = JSON.parse(
      a.entries.find(([key]) => key === "truequote.messages." + a.active)?.[1] ?? "[]",
    ) as UIMessage[];
    const answers = history.filter((m) => m.role === "assistant" && Array.isArray(m.parts));
    const changed = answers.some((m) => changedSources(m.parts).length > 0);
    const scenarios = a.entries
      .filter(([k]) => k.startsWith("truequote.gp." + a.active + "."))
      .flatMap(([, v]) => JSON.parse(v));
    const trials = a.entries
      .filter(([k]) => k.startsWith("truequote.canvas." + a.active + ".") && k.endsWith(".trials"))
      .flatMap(([, v]) => JSON.parse(v));
    scenarios.push(...trials);
    const decisions = a.entries.filter(([k]) =>
      k.startsWith("truequote.review." + a.active + "."),
    ).length;
    const reminders = a.entries
      .filter(([k]) => k.startsWith("truequote.review." + a.active + "."))
      .map(([, v]) => JSON.parse(v)?.review)
      .filter((d) => reminderStatus(d, new Date()))
      .sort();
    const names = scenarios
      .map((row) => (typeof row?.name === "string" ? row.name : ""))
      .filter(Boolean)
      .slice(-2);
    const description = [
      answers.length + " replies",
      decisions ? decisions + " saved " + (decisions === 1 ? "decision" : "decisions") : "",
      ...names,
      reminders.length ? reminderStatus(reminders[0], new Date()) + " · " + reminders[0] : "",
      changed ? "Rate source changed · check again" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return { description, needsRecheck: changed, hasDecision: decisions > 0 };
  } catch {
    return { description: "Open to review", needsRecheck: false, hasDecision: false };
  }
}
export function ComparisonLibrary({
  recentOnly = false,
  onReturn,
}: {
  recentOnly?: boolean;
  onReturn?: () => void;
}) {
  const [query, search] = useState("");
  const [category, filter] = useState("");
  const [items, setItems] = useState(archives);
  const [expanded, expand] = useState(Boolean(onReturn));
  const [status, setStatus] = useState("");
  const previews = useMemo(
    () => new Map(expanded ? items.map((item) => [item.root, archivePreview(item)] as const) : []),
    [expanded, items],
  );
  const [removing, setRemoving] = useState("");
  const [error, setError] = useState("");
  if (!items.length) {
    return recentOnly ? null : (
      <div className="space-y-3 py-3">
        <p className="text-title-3 font-semibold text-ink">No saved comparisons</p>
        <p className="text-body text-ink-muted">
          Comparisons saved on this device will appear here.
        </p>
        {onReturn && (
          <Button variant="secondary" onClick={onReturn}>
            Back to the desk
          </Button>
        )}
      </div>
    );
  }
  function open(a: (typeof items)[number]) {
    try {
      if (a.version !== undefined && a.version !== 1) {
        setError(
          "This comparison needs a newer version of QuoteDesk. Keep it saved and update before opening.",
        );
        return;
      }
      restoreTree(a);
      activateDesk();
    } catch {
      signal("restore-failed");
      setError("Could not restore. Check tab storage or refresh the library.");
      setItems(archives());
    }
  }
  function label(a: (typeof items)[number], title: string, pinned: boolean) {
    try {
      labelArchive(a, title, pinned);
      setError("");
    } catch {
      setError("Could not update this comparison. The library has been refreshed.");
    }
    setItems(archives());
  }
  const recent = items[0];
  if (recentOnly) {
    return (
      <div className="mt-4 border-t border-line pt-2">
        <Button
          variant="brand"
          fullWidth
          className="h-12 rounded-full"
          onClick={() => open(recent)}
          icon={<ArrowRight aria-hidden className="size-4 shrink-0" />}
        >
          Continue saved comparison
        </Button>
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }
  const needsRecheck = Array.from(previews.values()).filter((item) => item.needsRecheck).length;
  const hasDecision = Array.from(previews.values()).filter((item) => item.hasDecision).length;
  const filtered = Boolean(query || category || status);
  return (
    <div className="mx-auto mt-4 w-full max-w-[36rem]">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 border-y border-line py-3 text-left text-body"
        onClick={() => open(recent)}
      >
        <span>
          <strong>
            Continue{" "}
            {recent.count === 1 && recent.name === "GP scenarios" ? "GP comparison" : "comparison"}
          </strong>
          <span className="block text-ink-muted">
            {new Date(recent.at).toLocaleDateString("en-ZA")} · {recent.count}{" "}
            {recent.count === 1 ? "branch" : "branches"}
          </span>
        </span>
        <ArrowRight aria-hidden className="text-ink-muted" />
      </button>
      {error && <p role="alert">{error}</p>}
      <Accordion
        type="single"
        collapsible
        defaultValue={onReturn ? "saved" : undefined}
        onValueChange={(value) => expand(Boolean(value))}
        className="review-disclosure relative mx-auto mt-4 w-full max-w-[36rem] text-body text-ink"
      >
        <AccordionItem value="saved">
          <AccordionTrigger className="py-2 text-center font-medium text-ink">
            Saved comparisons on this device · {items.length}
          </AccordionTrigger>
          <AccordionContent>
            {expanded && (
              <div className="space-y-3 pb-4">
                {needsRecheck > 0 && (
                  <p className="text-catch">
                    A saved comparison uses older rates. Recheck the marked offers before deciding.
                  </p>
                )}
                <div>
                  <span className="text-ink-muted">Decision status</span>
                  <Select
                    label="Decision status"
                    value={status}
                    onChange={setStatus}
                    options={[
                      { value: "", label: `All comparisons · ${items.length}` },
                      { value: "recheck", label: `Needs rechecking · ${needsRecheck}` },
                      { value: "decision", label: `Has a saved decision · ${hasDecision}` },
                    ]}
                  />
                </div>
                <label className="block">
                  Search saved comparisons
                  <Input value={query} onChange={(e) => search(e.target.value)} />
                </label>
                <div className="block">
                  <span className="text-ink-muted">Product</span>
                  <Select
                    label="Product"
                    value={category}
                    onChange={filter}
                    options={[
                      { value: "", label: "All products" },
                      { value: "medical", label: "Medical aid" },
                      { value: "insurance", label: "Insurance" },
                      { value: "credit", label: "Loans and cards" },
                    ]}
                  />
                </div>
                {filtered && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      search("");
                      filter("");
                      setStatus("");
                    }}
                  >
                    Clear all filters
                  </Button>
                )}
              </div>
            )}
            {expanded &&
              items
                .slice()
                .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
                .map((a) => {
                  const preview = previews.get(a.root);
                  if (status === "recheck" && !preview?.needsRecheck) return null;
                  if (status === "decision" && !preview?.hasDecision) return null;
                  const transcripts = a.entries
                    .filter(([key]) => key.startsWith("truequote.messages."))
                    .map(([, v]) => v)
                    .join(" ");
                  if (
                    category &&
                    !(
                      {
                        medical: /tool-\w*medical/i,
                        insurance: /tool-\w*insurance/i,
                        credit: /tool-\w*(credit|loan)/i,
                      } as Record<string, RegExp>
                    )[category].test(transcripts)
                  )
                    return null;
                  if (
                    query.trim() &&
                    ![a.title, a.name, preview?.description, transcripts]
                      .join(" ")
                      .toLowerCase()
                      .includes(query.toLowerCase().trim())
                  )
                    return null;
                  return (
                    <div key={a.root} className="library-item">
                      <div
                        key={a.root}
                        className="flex items-center gap-2 border-t border-line py-2"
                      >
                        <GitBranch aria-hidden className="size-5 shrink-0 text-ink-muted" />
                        <button
                          className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left"
                          type="button"
                          onClick={() => open(a)}
                        >
                          <span className="min-w-0">
                            <strong className="block wrap-anywhere">
                              {a.pinned ? "Pinned · " : ""}
                              {a.title || a.name}
                            </strong>
                            {preview?.needsRecheck && (
                              <Badge tone="catch" className="mt-1">
                                Needs rechecking
                              </Badge>
                            )}
                            {!preview?.needsRecheck && preview?.hasDecision && (
                              <Badge tone="verify" className="mt-1">
                                Saved decision
                              </Badge>
                            )}
                            {!preview?.needsRecheck && !preview?.hasDecision && (
                              <Badge tone="neutral" className="mt-1">
                                In progress
                              </Badge>
                            )}
                            <span className="block text-body wrap-anywhere">
                              {preview?.description}
                            </span>
                            <span className="text-callout text-ink-muted">
                              {a.count} {a.count === 1 ? "branch" : "branches"} ·{" "}
                              {new Date(a.at).toLocaleString("en-ZA")}
                            </span>
                          </span>
                          <ArrowRight aria-hidden className="shrink-0 text-ink-muted" />
                        </button>
                        {removing === a.root ? (
                          <>
                            <button
                              type="button"
                              className="min-h-11 text-catch"
                              onClick={() => {
                                try {
                                  removeTree(a.root);
                                  setItems(archives());
                                } catch {
                                  setError("Could not remove the copy.");
                                }
                              }}
                            >
                              Delete
                            </button>
                            <button
                              className="min-h-11"
                              type="button"
                              onClick={() => setRemoving("")}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            aria-label={"Remove " + a.name}
                            className="grid size-11 place-items-center"
                            onClick={() => setRemoving(a.root)}
                          >
                            <Trash aria-hidden />
                          </button>
                        )}
                      </div>
                      <Accordion type="single" collapsible>
                        <AccordionItem value="organise">
                          <AccordionTrigger className="py-2 text-ink-muted hover:text-ink">
                            Organise comparison
                          </AccordionTrigger>
                          <AccordionContent>
                            <form
                              className="space-y-2 py-2"
                              onSubmit={(e) => {
                                e.preventDefault();
                                label(
                                  a,
                                  String(new FormData(e.currentTarget).get("title") ?? ""),
                                  !!a.pinned,
                                );
                              }}
                            >
                              <label>
                                Title
                                <input
                                  name="title"
                                  className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-3"
                                  defaultValue={a.title ?? ""}
                                  placeholder={a.name}
                                  maxLength={64}
                                />
                              </label>
                              <button
                                type="submit"
                                className="min-h-11 font-medium text-ink hover:underline"
                              >
                                Save title
                              </button>
                              <button
                                type="button"
                                className="ml-4 min-h-11 text-ink-muted hover:text-ink hover:underline"
                                onClick={() => label(a, a.title ?? "", !a.pinned)}
                              >
                                {a.pinned ? "Unpin" : "Pin comparison"}
                              </button>
                            </form>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    </div>
                  );
                })}
            {expanded && (
              <p className="[.library-item~&]:hidden">
                No matching comparisons. Clear all filters to see the full list.
              </p>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
