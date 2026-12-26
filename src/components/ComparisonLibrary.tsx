"use client";

import { useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { UIMessage } from "ai";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { GitBranch } from "@phosphor-icons/react/dist/csr/GitBranch";
import { PushPin } from "@phosphor-icons/react/dist/csr/PushPin";
import { Trash } from "@phosphor-icons/react/dist/csr/Trash";
import { animate, motion, useMotionValue } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { triggerHaptic } from "@/lib/haptics";
import { spring } from "@/lib/motion";
import { reminderStatus } from "@/lib/desk-export";
import { changedSources } from "@/lib/rate-history";
import { signal } from "@/lib/quality";
import { activateDesk, labelArchive, archives, removeTree, restoreTree } from "@/lib/branches";
import { Button } from "./ui/Button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/Accordion";
import { Select } from "./ui/Select";
import { Input } from "./ui/Input";
import { Badge } from "./ui/Badge";

const PAGE_SIZE = 5;

type Archive = ReturnType<typeof archives>[number];

function SwipeLibraryRow({
  label,
  pinned,
  onTogglePin,
  onDelete,
  children,
}: {
  label: string;
  pinned: boolean;
  onTogglePin: () => void;
  onDelete: () => void;
  children: ReactNode;
}) {
  const x = useMotionValue(0);
  const reduce = useAppReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const trayWidth = 148;

  const snapTo = (target: number, velocity = 0) => {
    setRevealed(target < 0);
    if (reduce) {
      x.set(target);
      return;
    }
    animate(x, target, { ...spring.gentle, velocity });
  };

  return (
    <div className="relative overflow-hidden rounded-control">
      <div
        aria-hidden={!revealed}
        inert={!revealed}
        className="absolute inset-y-0 right-0 flex items-stretch"
        style={{ width: trayWidth }}
      >
        <button
          type="button"
          aria-label={pinned ? `Unpin ${label}` : `Pin ${label}`}
          onClick={() => {
            triggerHaptic("tick");
            snapTo(0);
            onTogglePin();
          }}
          className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 bg-accent px-2 text-caption font-semibold text-on-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-on-accent"
        >
          <PushPin aria-hidden className="size-4" />
          <span>{pinned ? "Unpin" : "Pin"}</span>
        </button>
        <button
          type="button"
          aria-label={`Remove ${label}`}
          onClick={() => {
            triggerHaptic("tick");
            snapTo(0);
            onDelete();
          }}
          className="flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 bg-warn px-2 text-caption font-semibold text-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-canvas"
        >
          <Trash aria-hidden className="size-4" />
          <span>Delete</span>
        </button>
      </div>
      <motion.div
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -trayWidth, right: 0 }}
        dragElastic={{ left: 0.15, right: 0.05 }}
        dragMomentum={false}
        onDragEnd={(_, info) => {
          const shouldReveal = info.offset.x < -trayWidth * 0.45 || info.velocity.x < -300;
          if (shouldReveal !== revealed) triggerHaptic("tick");
          snapTo(shouldReveal ? -trayWidth : 0, info.velocity.x);
        }}
        className="relative bg-page"
      >
        {children}
      </motion.div>
    </div>
  );
}

function archivePreview(a: Archive) {
  try {
    const history = JSON.parse(
      a.entries.find(([key]) => key === "truequote.messages." + a.active)?.[1] ?? "[]",
    ) as UIMessage[];
    const answers = history.filter((m) => m.role === "assistant" && Array.isArray(m.parts));
    const recheck = answers.some((m) => changedSources(m.parts).length > 0);
    const decisions = a.entries.filter(([key]) =>
      key.startsWith("truequote.review." + a.active + "."),
    );
    const reminders = decisions
      .map(([, value]) => JSON.parse(value)?.review)
      .filter((date) => reminderStatus(date, new Date()))
      .sort();
    return {
      description: reminders.length
        ? `${reminderStatus(reminders[0], new Date())} ${reminders[0]}`
        : "",
      needsRecheck: recheck,
      hasDecision: decisions.length > 0,
    };
  } catch {
    return { description: "", needsRecheck: false, hasDecision: false };
  }
}

function matchesCategory(transcript: string, category: string) {
  if (!category) return true;
  const patterns: Record<string, RegExp> = {
    medical: /tool-\w*medical/i,
    insurance: /tool-\w*insurance/i,
    credit: /tool-\w*(credit|loan)/i,
  };
  return patterns[category]?.test(transcript) ?? false;
}

export function ComparisonLibrary({
  recentOnly = false,
  onReturn,
}: {
  recentOnly?: boolean;
  onReturn?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = recentOnly ? "" : (searchParams.get("savedSearch") ?? "");
  const category = recentOnly ? "" : (searchParams.get("product") ?? "");
  const status = recentOnly ? "" : (searchParams.get("status") ?? "");
  const [items, setItems] = useState(archives);
  const [expanded, expand] = useState(Boolean(onReturn || query || category || status));
  const [showAll, setShowAll] = useState(false);
  const [removing, setRemoving] = useState("");
  const [error, setError] = useState("");
  const previews = useMemo(
    () => new Map(expanded ? items.map((item) => [item.root, archivePreview(item)] as const) : []),
    [expanded, items],
  );

  function setFilter(key: "savedSearch" | "product" | "status", value: string) {
    setShowAll(false);
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    const search = params.toString();
    router.replace(pathname + (search ? `?${search}` : ""), { scroll: false });
  }

  function resetFilters() {
    setShowAll(false);
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ["savedSearch", "product", "status"]) params.delete(key);
    const search = params.toString();
    router.replace(pathname + (search ? `?${search}` : ""), { scroll: false });
  }

  function open(a: Archive) {
    try {
      if (a.version !== undefined && a.version !== 1) {
        setError("Update QuoteDesk before opening this comparison. Your saved copy is unchanged.");
        return;
      }
      restoreTree(a);
      activateDesk();
    } catch {
      signal("restore-failed");
      setError("Could not restore this comparison. Refresh the page and try again.");
      setItems(archives());
    }
  }

  function label(a: Archive, title: string, pinned: boolean) {
    try {
      labelArchive(a, title, pinned);
      setError("");
    } catch {
      setError("Could not update this comparison.");
    }
    setItems(archives());
  }

  if (!items.length) {
    return recentOnly ? null : (
      <div className="space-y-3 py-3">
        <p className="text-title-3 font-semibold text-ink">Pick up where you left off</p>
        <p className="text-body text-ink-muted">
          Open a past comparison here to review its prices and conditions.
        </p>
        {onReturn && (
          <Button variant="secondary" onClick={onReturn}>
            Start a comparison
          </Button>
        )}
      </div>
    );
  }

  const recent = items[0];
  if (recentOnly) {
    return (
      <div className="mt-4 w-full border-t border-line pt-2">
        <Button
          variant="brand"
          fullWidth
          onClick={() => open(recent)}
          icon={<ArrowRight aria-hidden />}
        >
          Continue saved comparison
        </Button>
        {error && (
          <p role="alert" className="mt-2 text-catch">
            {error}
          </p>
        )}
      </div>
    );
  }

  const filteredItems = items
    .slice()
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
    .filter((a) => {
      const preview = previews.get(a.root);
      if (status === "recheck" && !preview?.needsRecheck) return false;
      if (status === "decision" && !preview?.hasDecision) return false;
      const transcript = a.entries
        .filter(([key]) => key.startsWith("truequote.messages."))
        .map(([, value]) => value)
        .join(" ");
      if (!matchesCategory(transcript, category)) return false;
      return (
        !query.trim() ||
        [a.title, a.name, transcript].join(" ").toLowerCase().includes(query.toLowerCase().trim())
      );
    });

  return (
    <div className="mt-4 w-full">
      <button
        type="button"
        className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left text-body"
        onClick={() => open(recent)}
      >
        <strong>Continue saved comparison</strong>
        <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
      </button>
      {error && (
        <p role="alert" className="text-catch">
          {error}
        </p>
      )}
      <Accordion
        type="single"
        collapsible
        value={expanded ? "saved" : ""}
        onValueChange={(value) => expand(value === "saved")}
        className="review-disclosure relative mt-2 w-full text-body text-ink"
      >
        <AccordionItem value="saved">
          <AccordionTrigger className="py-2 font-medium text-ink">
            Saved comparisons
          </AccordionTrigger>
          <AccordionContent>
            {expanded && (
              <div className="grid gap-3 border-b border-line pb-4 sm:grid-cols-3">
                <label className="block text-ink">
                  Search
                  <Input
                    value={query}
                    onChange={(event) => setFilter("savedSearch", event.target.value)}
                    aria-label="Search saved comparisons"
                  />
                </label>
                <Select
                  showLabel
                  label="Product"
                  value={category}
                  onChange={(value) => setFilter("product", value)}
                  options={[
                    { value: "", label: "All products" },
                    { value: "medical", label: "Medical aid" },
                    { value: "insurance", label: "Insurance" },
                    { value: "credit", label: "Loans and cards" },
                  ]}
                />
                <Select
                  showLabel
                  label="Status"
                  value={status}
                  onChange={(value) => setFilter("status", value)}
                  options={[
                    { value: "", label: "All statuses" },
                    { value: "recheck", label: "Needs rechecking" },
                    { value: "decision", label: "Saved decision" },
                  ]}
                />
                {(query || category || status) && (
                  <Button
                    variant="ghost"
                    className="sm:col-span-3 sm:justify-self-start"
                    onClick={resetFilters}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            )}
            {filteredItems.slice(0, showAll ? filteredItems.length : PAGE_SIZE).map((a) => {
              const preview = previews.get(a.root);
              return (
                <div key={a.root} className="library-item border-b border-line last:border-b-0">
                  <SwipeLibraryRow
                    label={a.title || a.name}
                    pinned={Boolean(a.pinned)}
                    onTogglePin={() => label(a, a.title ?? "", !a.pinned)}
                    onDelete={() => setRemoving(a.root)}
                  >
                    <div className="flex items-center gap-2 py-2">
                      <button
                        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left"
                        type="button"
                        onClick={() => open(a)}
                      >
                        <GitBranch aria-hidden className="size-5 shrink-0 text-ink-muted" />
                        <span className="min-w-0 flex-1">
                          <strong className="block font-medium wrap-anywhere">
                            {a.title || a.name}
                          </strong>
                          {preview?.needsRecheck && (
                            <Badge tone="catch" className="mt-1">
                              Needs rechecking
                            </Badge>
                          )}
                          {preview?.description && (
                            <span className="block text-callout text-ink-muted wrap-anywhere">
                              {preview.description}
                            </span>
                          )}
                        </span>
                        <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
                      </button>
                      {removing === a.root ? (
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            className="text-catch"
                            onClick={() => {
                              try {
                                removeTree(a.root);
                                setItems(archives());
                                setRemoving("");
                              } catch {
                                setError("Could not delete this comparison.");
                              }
                            }}
                          >
                            Delete comparison
                          </Button>
                          <Button variant="ghost" onClick={() => setRemoving("")}>
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="size-11 px-0"
                          aria-label={`Delete ${a.title || a.name}`}
                          onClick={() => setRemoving(a.root)}
                        >
                          <Trash aria-hidden />
                        </Button>
                      )}
                    </div>
                  </SwipeLibraryRow>
                  <Accordion type="single" collapsible>
                    <AccordionItem value="organise">
                      <AccordionTrigger className="py-2 text-ink-muted hover:text-ink">
                        Organise comparison
                      </AccordionTrigger>
                      <AccordionContent>
                        <form
                          className="space-y-2 py-2"
                          onSubmit={(event) => {
                            event.preventDefault();
                            label(
                              a,
                              String(new FormData(event.currentTarget).get("title") ?? ""),
                              !!a.pinned,
                            );
                          }}
                        >
                          <label>
                            Title
                            <Input
                              name="title"
                              defaultValue={a.title ?? ""}
                              placeholder={a.name}
                              maxLength={64}
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <Button type="submit" variant="secondary">
                              Save title
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => label(a, a.title ?? "", !a.pinned)}
                            >
                              {a.pinned ? "Unpin comparison" : "Pin comparison"}
                            </Button>
                          </div>
                        </form>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              );
            })}
            {expanded && filteredItems.length > PAGE_SIZE && !showAll && (
              <Button variant="secondary" className="mt-3" onClick={() => setShowAll(true)}>
                Show more
              </Button>
            )}
            {expanded && filteredItems.length === 0 && (
              <div className="space-y-2 py-3">
                <p>No matching comparisons.</p>
                <Button variant="secondary" onClick={resetFilters}>
                  Clear filters
                </Button>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
