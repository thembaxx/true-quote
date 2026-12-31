"use client";
import { useState } from "react";
import { tabOnly } from "@/lib/branches";
import { Checkbox } from "./ui/Checkbox";
import { HoldToConfirmButton } from "./ui/HoldToConfirmButton";
const action =
  "min-h-11 text-left font-medium text-accent disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60";
const database = "quotedesk-local-documents";
type Item = { id: string; file: File };
/**
 * What actually goes into IndexedDB: the bytes and the metadata, not the
 * File. WebKit refuses to structured-clone a File into a store (the write
 * aborts, so Safari could never save an original), and an ArrayBuffer reads
 * back the same everywhere. Rows written before this shape stored a File;
 * the readback still accepts those.
 */
type Stored = {
  id: string;
  name?: string;
  type?: string;
  lastModified?: number;
  data?: ArrayBuffer;
  file?: File;
};

function itemOf(row: Stored): Item | null {
  if (typeof row?.id !== "string") return null;
  if (row.file instanceof File) return { id: row.id, file: row.file };
  if (row.data instanceof ArrayBuffer && typeof row.name === "string") {
    return {
      id: row.id,
      file: new File([row.data], row.name, {
        type: row.type ?? "",
        lastModified: row.lastModified ?? Date.now(),
      }),
    };
  }
  return null;
}

async function transaction(write?: (store: IDBObjectStore) => void) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(database, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("quotes", { keyPath: "id" });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise<Item[]>((resolve, reject) => {
      const tx = db.transaction("quotes", write ? "readwrite" : "readonly");
      const store = tx.objectStore("quotes");
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
      write?.(store);
      const rows = store.getAll();
      tx.oncomplete = () =>
        resolve(
          rows.result
            .map((row: Stored) => itemOf(row))
            .filter((item): item is Item => item !== null),
        );
    });
  } finally {
    db.close();
  }
}
export default function LocalQuotes({
  file,
  reopen,
}: {
  file: File | null;
  reopen: (file: File) => void;
}) {
  const [items, list] = useState<Item[]>([]);
  const [notice, say] = useState("");
  const [busy, working] = useState(false);
  const [consent, agree] = useState<File | null>(null);
  const [loaded, ready] = useState(false);
  async function sync(operation?: (store: IDBObjectStore) => void) {
    working(true);
    say("");
    try {
      const next = await transaction(operation);
      list(next);
      ready(true);
      agree(null);
      say(operation ? "Updated files on this device." : "");
    } catch {
      say("Could not access saved files. Check browser storage and try again.");
    } finally {
      working(false);
    }
  }
  const eligible = file && file.size <= 5 * 1024 * 1024 && /\.(pdf|txt|csv)$/i.test(file.name);
  return (
    <details
      className="border-y border-line py-1"
      onToggle={(e) => {
        if (e.currentTarget.open) void sync();
        else {
          agree(null);
          list([]);
          ready(false);
        }
      }}
    >
      <summary className={action}>Files on this device</summary>
      <p className="text-catch">
        Anyone using this browser profile can open saved originals, including details you later
        mask. Files remain here until deleted or browser storage is cleared.
      </p>
      {tabOnly() ? (
        <p>Tab-only mode prevents new saves.</p>
      ) : (
        eligible && (
          <>
            <label className="flex min-h-11 items-center gap-2 wrap-anywhere">
              <Checkbox
                checked={consent === file}
                onCheckedChange={(checked) => agree(checked ? file : null)}
              />
              Keep the original {file.name} on this device
            </label>
            <button
              className={action}
              type="button"
              disabled={consent !== file}
              aria-disabled={busy || undefined}
              aria-busy={busy || undefined}
              onClick={() => {
                if (busy || tabOnly() || file !== consent) return;
                void (async () => {
                  // The bytes, read before the write: WebKit cannot clone a
                  // File into IndexedDB (see Stored above).
                  const data = await file.arrayBuffer();
                  await sync((store) =>
                    store.add({
                      id: crypto.randomUUID(),
                      name: file.name,
                      type: file.type,
                      lastModified: file.lastModified,
                      data,
                    }),
                  );
                })();
              }}
            >
              Save original
            </button>
          </>
        )
      )}
      <p role="status">{busy ? "Checking local files…" : notice}</p>
      {loaded && !items.length && <p>No files saved.</p>}
      <div className="space-y-1">
        {items.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center gap-x-4">
            <button
              className={action + " flex-1 wrap-anywhere"}
              type="button"
              aria-disabled={busy || undefined}
              aria-busy={busy || undefined}
              onClick={() => {
                if (busy) return;
                reopen(row.file);
              }}
            >
              Open {row.file.name}
            </button>
            <HoldToConfirmButton
              ariaLabel={`Hold to delete ${row.file.name}`}
              idleLabel="Hold to delete…"
              holdingLabel="Keep holding…"
              confirmedLabel="Deleting…"
              dialogTitle={`Delete ${row.file.name}?`}
              dialogDescription="This removes the saved original from this browser profile. It cannot be recovered."
              dialogConfirmLabel="Delete file"
              dialogCancelLabel="Keep file"
              onConfirm={() => sync((store) => store.delete(row.id))}
              disabled={busy}
            />
          </div>
        ))}
      </div>
    </details>
  );
}
