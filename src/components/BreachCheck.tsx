"use client";

import { useId, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ArrowUpRight } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { Button } from "@/components/ui/Button";
import { Disclosure } from "@/components/ui/Accordion";
import { Input } from "@/components/ui/Input";
import { passwordHash } from "@/lib/breach-check";

/**
 * Two checks on one page: has my email been in a breach, and has my password
 * been seen in one. The email lookup goes through `/api/breach` so the
 * provider call and its rate limiting live server-side; the password never
 * leaves the browser except as a 5-character hash prefix, and the match is
 * made here against the suffix list the server returns.
 *
 * Lead with the finding: a breach says which services and what was exposed
 * before it says anything reassuring, and a password hit states the count
 * plainly rather than softening it.
 *
 * A heavy address comes back with hundreds of breach names (one sample
 * address returned 217). Rendering them all buried the page under an
 * 18,700px list, so the first handful lead and the rest sit behind a
 * disclosure: the reader gets the finding without the page becoming a dump.
 */

/** Breaches shown before the rest fold away. */
const LEAD_BREACHES = 6;
/** Exposed-data categories named in the lead line before it summarises. */
const LEAD_CATEGORIES = 5;

const fieldLabel = "block text-callout font-medium text-ink";
const panel = "rounded-card border border-line bg-shell px-4 py-4 sm:px-5";

type EmailResult = {
  status: "breached" | "clean" | "unavailable";
  source?: string;
  namesOnly?: boolean;
  breaches?: Array<{
    name: string;
    date?: string;
    recordsExposed?: number;
    exposedData?: string[];
    passwordRisk?: string;
  }>;
  reason?: string;
};

type PasswordResult =
  | { status: "exposed"; count: number }
  | { status: "safe" }
  | { status: "unavailable"; reason: string };

function sourceLabel(source: string | undefined): string {
  if (source === "leakcheck") return "LeakCheck";
  return "XposedOrNot";
}

export function BreachCheck() {
  const headingId = useId();
  const [email, setEmail] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailResult, setEmailResult] = useState<EmailResult | null>(null);

  const [password, setPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordResult, setPasswordResult] = useState<PasswordResult | null>(null);
  const [passwordNote, setPasswordNote] = useState<string | null>(null);

  async function checkEmail() {
    const value = email.trim();
    if (!value || emailBusy) return;
    setEmailBusy(true);
    setEmailResult(null);
    try {
      const response = await fetch("/api/breach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: value }),
      });
      if (response.status === 400) {
        const body = await response.json().catch(() => null);
        setEmailResult({
          status: "unavailable",
          reason: body?.error ?? "That does not look like an email address.",
        });
        return;
      }
      if (response.status === 429) {
        setEmailResult({
          status: "unavailable",
          reason: "Too many lookups right now. Wait a minute and try again.",
        });
        return;
      }
      const body = await response.json();
      setEmailResult(body.lookup as EmailResult);
    } catch {
      setEmailResult({
        status: "unavailable",
        reason: "The lookup could not be reached. Check your connection and try again.",
      });
    } finally {
      setEmailBusy(false);
    }
  }

  async function checkPassword() {
    if (!password || passwordBusy) return;
    setPasswordBusy(true);
    setPasswordResult(null);
    setPasswordNote(null);
    try {
      const hash = await passwordHash(password);
      if (!hash) {
        setPasswordResult({
          status: "unavailable",
          reason:
            "Your browser will not hash locally on this connection, so the password was not checkable. Nothing was sent.",
        });
        return;
      }
      const response = await fetch("/api/breach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ passwordHash: hash }),
      });
      if (response.status === 429) {
        setPasswordResult({
          status: "unavailable",
          reason: "Too many lookups right now. Wait a minute and try again.",
        });
        return;
      }
      const body = await response.json();
      setPasswordResult(body.result as PasswordResult);
      setPassword("");
    } catch {
      setPasswordResult({
        status: "unavailable",
        reason: "The password check could not be reached. Check your connection and try again.",
      });
    } finally {
      setPasswordBusy(false);
    }
  }

  const breached = emailResult?.status === "breached" ? (emailResult.breaches ?? []) : [];
  const exposedData = [...new Set(breached.flatMap((entry) => entry.exposedData ?? []))];
  const leadBreaches = breached.slice(0, LEAD_BREACHES);
  const restBreaches = breached.slice(LEAD_BREACHES);
  const leadCategories = exposedData.slice(0, LEAD_CATEGORIES);
  const moreCategories = exposedData.length - leadCategories.length;

  return (
    <div className="flex flex-col gap-10">
      <section aria-labelledby={headingId + "-email"} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h2 id={headingId + "-email"} className="text-title-3 font-semibold text-ink">
            Has your email been in a breach?
          </h2>
          <p className="max-w-prose text-body text-ink-muted">
            The address is checked against two public breach indexes. It is not stored by QuoteDesk.
          </p>
        </div>

        <div className={panel}>
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel} htmlFor={headingId + "-email-input"}>
              Email address
            </label>
            <Input
              id={headingId + "-email-input"}
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailResult(null);
              }}
              placeholder="you@example.com"
            />
          </div>
          <Button
            className="mt-4"
            loading={emailBusy}
            onClick={() => void checkEmail()}
            disabled={!email.trim()}
            icon={<ArrowRight aria-hidden className="size-4" weight="bold" />}
          >
            Check email
          </Button>

          {emailResult && emailResult.status === "breached" && (
            <div role="status" className="mt-5 flex flex-col gap-4">
              <p className="text-body font-semibold text-ink">
                Found in {breached.length} {breached.length === 1 ? "breach" : "breaches"}.
              </p>
              {leadCategories.length > 0 && (
                <p className="text-body text-ink-muted">
                  Data exposed: {leadCategories.join(", ")}
                  {moreCategories > 0
                    ? `, and ${moreCategories} more ${moreCategories === 1 ? "type" : "types"}.`
                    : "."}
                </p>
              )}
              {emailResult.namesOnly && (
                <p className="text-body text-ink-muted">
                  Only the breach names were returned for this address.
                </p>
              )}
              <ul className="flex flex-col divide-y divide-line rounded-card border border-line">
                {leadBreaches.map((entry) => (
                  <li
                    key={entry.name}
                    className="flex min-w-0 flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <span className="min-w-0 wrap-anywhere text-body font-medium text-ink">
                      {entry.name}
                    </span>
                    {entry.date && (
                      <span className="shrink-0 text-callout text-ink-muted">{entry.date}</span>
                    )}
                  </li>
                ))}
              </ul>
              {restBreaches.length > 0 && (
                <Disclosure
                  label={`Show the other ${restBreaches.length} ${restBreaches.length === 1 ? "breach" : "breaches"}`}
                  triggerClassName="text-body font-medium text-ink"
                >
                  <ul className="flex flex-col divide-y divide-line rounded-card border border-line">
                    {restBreaches.map((entry) => (
                      <li
                        key={entry.name}
                        className="flex min-w-0 flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                      >
                        <span className="min-w-0 wrap-anywhere text-body font-medium text-ink">
                          {entry.name}
                        </span>
                        {entry.date && (
                          <span className="shrink-0 text-callout text-ink-muted">{entry.date}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              )}
              <p className="text-callout text-ink-muted">
                Checked with {sourceLabel(emailResult.source)}. If a password was among the exposed
                data, change it on that service and anywhere you reused it.
              </p>
            </div>
          )}

          {emailResult && emailResult.status === "clean" && (
            <div role="status" className="mt-5 flex flex-col gap-2">
              <p className="text-body font-semibold text-ink">
                No breach record found for this address.
              </p>
              <p className="text-callout text-ink-muted">
                Checked with {sourceLabel(emailResult.source)}. This only covers breaches in those
                indexes; a clean result is not proof nothing has ever leaked.
              </p>
            </div>
          )}

          {emailResult && emailResult.status === "unavailable" && (
            <div role="status" className="mt-5 flex items-start gap-2">
              <WarningCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted" />
              <p className="text-body text-ink-muted">
                {emailResult.reason ?? "The lookup could not be completed. Try again shortly."}
              </p>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby={headingId + "-password"} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h2 id={headingId + "-password"} className="text-title-3 font-semibold text-ink">
            Has your password been exposed?
          </h2>
          <p className="max-w-prose text-body text-ink-muted">
            Your browser hashes the password locally and sends only a five-character fragment. The
            password itself never leaves this page.
          </p>
        </div>

        <div className={panel}>
          <div className="flex flex-col gap-1.5">
            <label className={fieldLabel} htmlFor={headingId + "-password-input"}>
              Password to check
            </label>
            <Input
              id={headingId + "-password-input"}
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setPasswordResult(null);
                setPasswordNote(null);
              }}
            />
          </div>
          <Button
            className="mt-4"
            variant="secondary"
            loading={passwordBusy}
            onClick={() => void checkPassword()}
            disabled={!password}
          >
            Check password
          </Button>

          {passwordResult && passwordResult.status === "exposed" && (
            <div role="status" className="mt-5 flex flex-col gap-2">
              <p className="text-body font-semibold text-ink">
                This password has appeared in breaches.
              </p>
              <p className="text-body text-ink-muted">
                Seen {passwordResult.count.toLocaleString("en-ZA")} times in the Pwned Passwords
                index. Do not use it: choose a different password on every account where you use it.
              </p>
            </div>
          )}

          {passwordResult && passwordResult.status === "safe" && (
            <div role="status" className="mt-5 flex flex-col gap-2">
              <p className="text-body font-semibold text-ink">
                This password is not in the breach list.
              </p>
              <p className="text-callout text-ink-muted">
                That means it was not among the exposed passwords checked. It does not mean the
                account using it is safe.
              </p>
            </div>
          )}

          {passwordResult && passwordResult.status === "unavailable" && (
            <div role="status" className="mt-5 flex items-start gap-2">
              <WarningCircle aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted" />
              <p className="text-body text-ink-muted">
                {passwordResult.reason ?? "The check could not be completed. Try again shortly."}
              </p>
            </div>
          )}

          {passwordNote && <p className="mt-4 text-callout text-ink-muted">{passwordNote}</p>}
        </div>
      </section>

      <p className="text-callout text-ink-muted">
        Password results come from the Pwned Passwords range API, used under CC BY 4.0. Email
        results come from XposedOrNot, with LeakCheck as a fallback.{" "}
        <a
          href="https://haveibeenpwned.com/Passwords"
          className="inline-flex min-h-11 items-center rounded-mini text-callout font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          target="_blank"
          rel="noreferrer noopener"
        >
          How Pwned Passwords works
          <ArrowUpRight aria-hidden className="size-4 shrink-0" />
        </a>
      </p>
    </div>
  );
}
