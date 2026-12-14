"use client";
import { signal } from "@/lib/quality";
import { useState } from "react";
import { activateDesk, archives, removeTree, restoreTree } from "@/lib/branches";
import { ArrowRight, GitBranch, Trash } from "@phosphor-icons/react";
export function ComparisonLibrary() {
  const [items, setItems] = useState(archives);
  const [removing, setRemoving] = useState("");
  const [error, setError] = useState("");
  if (!items.length) return error ? <p role="alert">{error}</p> : null;
  function open(a: (typeof items)[number]) {
    try {
      restoreTree(a);
      activateDesk();
    } catch {
      signal("restore-failed");
      setError("Could not restore. Check tab storage or refresh the library.");
      setItems(archives());
    }
  }
  const recent = items[0];
  return (
    <div className="mx-auto mt-4 w-full max-w-[36rem]">
      <button
        type="button"
        className="flex min-h-11 w-full items-center justify-between gap-3 border-y border-line py-3 text-left text-body"
        onClick={() => open(recent)}
      >
        <span>
          <strong>Continue {recent.count === 1 ? "GP comparison" : "comparison"}</strong>
          <span className="block text-ink-muted">
            {new Date(recent.at).toLocaleDateString("en-ZA")} · {recent.count}{" "}
            {recent.count === 1 ? "branch" : "branches"}
          </span>
        </span>
        <ArrowRight aria-hidden className="text-accent" />
      </button>
      {error && <p role="alert">{error}</p>}
      <details className="review-disclosure relative mx-auto mt-4 w-full max-w-[36rem] text-body text-ink">
        <summary className="min-h-11 cursor-pointer py-2 text-center font-medium text-accent">
          Saved comparisons on this device · {items.length}
        </summary>
        <p className="pb-2 text-callout text-ink-muted">
          Open a saved chat with its branches and GP scenarios. Delete removes the entire saved
          copy.
        </p>
        {items.map((a) => (
          <div key={a.root} className="flex items-center gap-2 border-t border-line py-2">
            <GitBranch aria-hidden className="size-5 shrink-0 text-ink-muted" />
            <button
              className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 text-left"
              type="button"
              onClick={() => open(a)}
            >
              <span className="min-w-0">
                <strong className="block truncate">{a.name}</strong>
                <span className="text-callout text-ink-muted">
                  {a.count} {a.count === 1 ? "branch" : "branches"} ·{" "}
                  {new Date(a.at).toLocaleString("en-ZA")}
                </span>
              </span>
              <ArrowRight aria-hidden className="shrink-0 text-accent" />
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
                <button className="min-h-11" type="button" onClick={() => setRemoving("")}>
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
        ))}
      </details>
    </div>
  );
}
