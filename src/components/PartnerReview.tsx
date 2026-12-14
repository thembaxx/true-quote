"use client";
import { UsersThree, CalendarBlank } from "@phosphor-icons/react";
import { HostRoom } from "./LivePartner";
import { useState } from "react";
import { calendarFile, partnerBrief, priorities } from "@/lib/partner";
import type { SavedQuote } from "@/lib/saved-quotes";
const action = "min-h-11 text-left font-medium text-accent";
const field =
  "block w-full min-h-11 rounded-input border border-line-strong bg-shell px-2 text-body";
export function PartnerReview({ quotes }: { quotes: SavedQuote[] }) {
  const [mine, setMine] = useState("");
  const [theirs, setTheirs] = useState("");
  const [status, setStatus] = useState("");
  const [download, setDownload] = useState("");
  const [date, setDate] = useState("");
  const brief = partnerBrief(quotes, mine);
  async function share(copy: boolean) {
    try {
      if (!copy && navigator.share) {
        await navigator.share({ text: brief });
        setStatus("Share sheet closed.");
        return;
      }
      await navigator.clipboard.writeText(brief);
      setStatus("Copied. Paste the comparison into a message.");
    } catch (error) {
      setStatus(
        error instanceof Error && error.name === "AbortError"
          ? "Sharing cancelled."
          : "Select and copy the preview text instead.",
      );
    }
  }
  return (
    <div className="review-tools divide-y divide-line text-body">
      <details>
        <summary className={"cursor-pointer py-2 " + action}>
          <UsersThree aria-hidden className="size-5 shrink-0" />
          <span>Review with a partner</span>
        </summary>
        <HostRoom quotes={quotes} />
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-medium">
            Share a text copy instead
          </summary>
          <p>
            Review the text first. Only the preview is shared. The full chat and your household
            details stay out of it.
          </p>
          {["My priority", "Partner’s reply"].map((label, i) => (
            <label key={label} className="my-2 block">
              {label}
              <select
                className={field}
                value={i ? theirs : mine}
                onChange={(e) => {
                  setStatus("");
                  (i ? setTheirs : setMine)(e.target.value);
                }}
              >
                <option value="">{i ? "Record their priority here" : "Choose a priority"}</option>
                {priorities.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
          ))}
          {mine && theirs && (
            <p role="status">
              {mine === theirs
                ? "You agree on the priority. Check the catch before shortlisting."
                : "Your priorities differ. Compare both against the charges and restrictions above."}
            </p>
          )}
          <textarea
            aria-label="Partner preview"
            readOnly
            value={brief}
            rows={7}
            className={field + " py-2"}
            onFocus={(e) => e.target.select()}
          />
          <div className="flex flex-wrap gap-4">
            <button type="button" className={action} onClick={() => void share(true)}>
              Copy preview
            </button>
            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <button type="button" className={action} onClick={() => void share(false)}>
                Share preview
              </button>
            )}
          </div>
          <p role="status">{status}</p>
        </details>
      </details>
      <details>
        <summary className={"cursor-pointer py-2 " + action}>
          <CalendarBlank aria-hidden className="size-5 shrink-0" />
          <span>Set a renewal reminder</span>
        </summary>
        <p>
          Import the downloaded event in your calendar to get a reminder. The event contains no
          quote details.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const url = URL.createObjectURL(
                new Blob([calendarFile(date, new Date(), crypto.randomUUID())], {
                  type: "text/calendar;charset=utf-8",
                }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "review-comparison.ics";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setDownload("Open the calendar file to finish adding the reminder.");
            } catch {
              setDownload(
                "Could not download. Add a manual comparison reminder for " +
                  date +
                  " in your calendar.",
              );
            }
          }}
        >
          <label>
            Review date
            <input
              required
              type="date"
              className={field}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button className={action} type="submit">
            Download calendar event
          </button>
          <p role="status">{download}</p>
        </form>
      </details>
    </div>
  );
}
