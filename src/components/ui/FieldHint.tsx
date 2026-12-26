import { Info } from "@phosphor-icons/react/dist/csr/Info";
import { Tooltip } from "./Tooltip";

/** Optional guidance, available beside the input label without taking page space. */
export function FieldHint({ label, text }: { label: string; text: string }) {
  if (!text) return null;
  return (
    <Tooltip label={`${label}: ${text}`}>
      <button
        type="button"
        aria-label={`About ${label.toLowerCase()}`}
        className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full p-3 text-ink-muted focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Info aria-hidden className="size-4" />
      </button>
    </Tooltip>
  );
}
