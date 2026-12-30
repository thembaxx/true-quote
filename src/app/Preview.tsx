"use client";
import Link from "next/link";
import { Tooltip } from "@/components/ui/Tooltip";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ArrowUp } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { Car } from "@phosphor-icons/react/dist/csr/Car";
import { FirstAidKit } from "@phosphor-icons/react/dist/csr/FirstAidKit";
import { Bank } from "@phosphor-icons/react/dist/csr/Bank";
import { CreditCard } from "@phosphor-icons/react/dist/csr/CreditCard";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { Microphone } from "@phosphor-icons/react/dist/csr/Microphone";
import { Stop } from "@phosphor-icons/react/dist/csr/Stop";
import { BookmarkSimple } from "@phosphor-icons/react/dist/csr/BookmarkSimple";
import { GlobeHemisphereEast } from "@phosphor-icons/react/dist/csr/GlobeHemisphereEast";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
import { readSavedChecksState, type SavedCheck } from "@/lib/saved-checks";
import { speechRecognitionCtor, type SpeechRecognitionLike } from "@/lib/recognition";
import type { Examples } from "./home-examples";
import s from "./home.module.css";

const icons = [FirstAidKit, Car, Bank, CreditCard];
const prompts = [
  ["English", "en-ZA", "Compare medical aid for two adults"],
  ["Afrikaans", "af-ZA", "Vergelyk mediese fondse vir twee volwassenes"],
  ["isiZulu", "zu-ZA", "Qhathanisa izinhlelo zosizo lwezempilo zabantu abadala ababili"],
];
function Composer() {
  const input = useRef<HTMLTextAreaElement>(null);
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState(0);
  const [saved, setSaved] = useState<SavedCheck[]>([]);
  const [notice, setNotice] = useState("");
  const [mic, setMic] = useState(false);
  const [listening, setListening] = useState(false);
  const session = useRef<SpeechRecognitionLike | null>(null);
  useEffect(() => {
    performance.mark("quotedesk.landing.editable");
    // oxlint-disable-next-line react/set-state-in-effect -- detect dictation after hydration
    setMic(!!speechRecognitionCtor());
    try {
      // oxlint-disable-next-line react/set-state-in-effect -- restore device-only checks after hydration
      setSaved(readSavedChecksState(window.localStorage).checks);
    } catch {
      /* Storage may be disabled. */
    }
    const stop = () => {
      if (document.hidden) session.current?.abort?.();
    };
    document.addEventListener("visibilitychange", stop);
    return () => {
      document.removeEventListener("visibilitychange", stop);
      session.current?.abort?.();
    };
  }, []);
  function speak() {
    if (session.current) {
      session.current.stop();
      return;
    }
    const Speech = speechRecognitionCtor();
    if (!Speech) return;
    const recognition = new Speech();
    recognition.lang = prompts[language][1];
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (e) => {
      const words = e.results[0]?.[0]?.transcript;
      if (words) setQuestion((old) => (old + " " + words).trim());
    };
    recognition.onerror = () =>
      setNotice("Dictation stopped. Check microphone access or type your question.");
    const done = () => {
      setListening(false);
      session.current = null;
    };
    recognition.onend = done;
    try {
      session.current = recognition;
      recognition.start();
      setListening(true);
      setNotice("");
    } catch {
      done();
      setNotice("Dictation unavailable. Type your question instead.");
    }
  }
  function openDesk() {
    if (listening) return;
    if (question.trim()) {
      try {
        sessionStorage.setItem("truequote.pending", question.trim());
      } catch {
        setNotice(
          "Tab storage is unavailable. Copy your question, then use Open desk to paste it.",
        );
        return;
      }
    }
    window.location.assign("/app");
  }
  return (
    <div className={s.composer}>
      <textarea
        ref={input}
        id="landing-question"
        rows={2}
        aria-label="What are you comparing?"
        placeholder={listening ? "Listening…" : "Try “" + prompts[language][2] + "”"}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            openDesk();
          }
        }}
      />
      <div className={s.tools}>
        <label>
          <GlobeHemisphereEast />
          <select
            disabled={listening}
            aria-label="Example and dictation language"
            value={language}
            onChange={(e) => setLanguage(Number(e.target.value))}
          >
            {prompts.map(([name], i) => (
              <option value={i} key={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {saved.length > 0 && (
          <label>
            <BookmarkSimple />
            <select
              aria-label="Saved checks"
              value=""
              onChange={(e) => {
                const item = saved.find((x) => x.key === e.target.value);
                if (item) {
                  setQuestion(item.fillText);
                  input.current?.focus();
                }
              }}
            >
              <option disabled value="">
                Saved
              </option>
              {saved.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.label} · {x.detail}
                </option>
              ))}
            </select>
          </label>
        )}
        <span />
        {mic && (
          <Tooltip label={listening ? "Stop dictation" : "Dictate your question"}>
            <button
              type="button"
              aria-label={listening ? "Stop dictation" : "Dictate question"}
              aria-pressed={listening}
              onClick={speak}
            >
              {listening ? <Stop weight="fill" /> : <Microphone />}
            </button>
          </Tooltip>
        )}
        <Tooltip label={question.trim() ? "Review in QuoteDesk" : "Open the comparison desk"}>
          <button
            className={s.send}
            type="button"
            disabled={listening}
            onClick={openDesk}
            aria-label={
              question.trim() ? "Review question in QuoteDesk" : "Open the comparison desk"
            }
          >
            <ArrowUp weight="bold" />
          </button>
        </Tooltip>
      </div>
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

export function Preview({ examples }: { examples: Examples }) {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState(0);
  const [sticky, setSticky] = useState(false);
  const demo = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const item = examples[index];
  const checkCar = item.label === "Car cover" && !item.rows.length;
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setSticky(entry.boundingClientRect.bottom < 0 && !entry.isIntersecting),
    );
    if (demo.current) observer.observe(demo.current);
    return () => observer.disconnect();
  }, []);
  function choose(i: number) {
    setIndex(i);
    setMode(0);
  }
  function choices(jump: boolean) {
    return (
      <div
        className={s.choices}
        role="group"
        aria-label={jump ? "Explore a category" : "Select example"}
      >
        {examples.map(({ label }, i) => {
          const Icon = icons[i];
          if (jump)
            return (
              <a key={label} href="#preview" onClick={() => choose(i)}>
                <Icon />
                {label}
              </a>
            );
          return (
            <button key={label} type="button" aria-pressed={index === i} onClick={() => choose(i)}>
              <Icon />
              {label}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <>
      <section className={s.hero}>
        <h1>
          Compare quotes.
          <br />
          <span>See the catch.</span>
        </h1>
        <p>
          Compare South African cover and credit with the fees, excesses and exclusions up front.
        </p>
        <Composer />
        {choices(true)}
        <div className={s.assurance}>
          <ShieldCheck />
          No sign-up or phone number needed
        </div>
      </section>
      <section ref={demo} id="preview" className={s.demo}>
        <div className={s.intro}>
          <p className={s.kicker}>Example comparison</p>
          <h2>
            The fine print,
            <br />
            brought forward.
          </h2>
          <h3>{item.title}</h3>
          <p>{item.note}</p>
          {index === 0 ? (
            <Link href="/renewal">
              Check my medical aid renewal <ArrowRight />
            </Link>
          ) : (
            <Link href="/limits">
              What these rates cover <ArrowRight />
            </Link>
          )}
        </div>
        <div className={s.panel}>
          {choices(false)}
          <div
            key={item.label}
            className={s.results}
            aria-live="polite"
            onTouchStart={(e) => {
              const t = e.touches[0];
              start.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const t = e.changedTouches[0];
              if (!start.current) return;
              const delta = start.current.x - t.clientX;
              if (
                Math.abs(delta) > 60 &&
                Math.abs(delta) > 2 * Math.abs(start.current.y - t.clientY)
              )
                choose((index + (delta > 0 ? 1 : -1) + examples.length) % examples.length);
              start.current = null;
            }}
          >
            {item.rows.length > 0 ? (
              <>
                <p>{item.inputs}</p>
                <div className={s.modes} role="group" aria-label="Example cost view">
                  <span
                    aria-hidden="true"
                    className={s.modeThumb}
                    style={{ transform: `translateX(${mode * 100}%)` }}
                  />
                  {[
                    "Monthly",
                    item.period === "Annual premiums" ? "Annual" : "Total",
                    "The catch",
                  ].map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={mode === i}
                      onClick={() => setMode(i)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className={s.risk}>
                  <WarningCircle weight="bold" />
                  The catch · {item.risk}
                </div>
                <div className={s.pair} data-terms={mode === 2 || undefined}>
                  {item.rows.map((r) => (
                    <article key={r.name + r.product}>
                      <h3>{r.name}</h3>
                      <p>{r.product}</p>
                      <strong>{r.risk}</strong>
                      {mode === 2 ? (
                        <p>{r.catchText}</p>
                      ) : (
                        <div className={s.figure}>
                          {[r.monthly, r.total].map((amount, i) => (
                            <span key={i} aria-hidden={mode !== i}>
                              {amount}
                              <small>{i === 0 ? "per month" : item.period}</small>
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
                {mode !== 2 && item.differences[mode] && (
                  <p className={s.delta}>{item.differences[mode]}</p>
                )}
                <details>
                  <summary>
                    <span className={s.summaryLabel}>
                      {item.rows.length > 0 && item.rows.every((r) => r.source)
                        ? "Published"
                        : "Indicative"}{" "}
                      rates · Sources
                    </span>
                  </summary>
                  {item.rows.map((r) => (
                    <div key={r.version + r.name + r.product}>
                      <b>
                        {r.name} · {r.product}
                      </b>
                      <p>{r.catchText}</p>
                      <p>
                        {r.date} · {r.version}
                      </p>
                      {r.source && <a href={r.source}>View source document</a>}
                    </div>
                  ))}
                  <Link href="/limits">How we calculate costs</Link>
                </details>
              </>
            ) : (
              <div className={s.unavailable}>
                <h3>
                  {checkCar ? "Have a car insurance quote?" : "No published rates for this example"}
                </h3>
                <p>
                  {checkCar
                    ? "We don’t have published car premiums for this example. Enter the premium and excess from your written quote to see what a claim could cost."
                    : "Try a fresh comparison with your own details."}
                </p>
                {checkCar && <p>Leave out names, ID numbers and contact details.</p>}
              </div>
            )}
            <Link
              className={s.primary}
              href={
                "/app?q=" +
                encodeURIComponent(checkCar ? "Check my car insurance quote" : item.question)
              }
              prefetch={false}
            >
              {checkCar ? "Check my car insurance quote" : "Compare " + item.label.toLowerCase()}{" "}
              <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
      {sticky && (
        <a className={s.sticky} href="#landing-question">
          Ask a question <ArrowUp />
        </a>
      )}
    </>
  );
}
