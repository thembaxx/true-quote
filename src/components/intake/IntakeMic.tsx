"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { Microphone } from "@phosphor-icons/react/dist/csr/Microphone";
import { Stop } from "@phosphor-icons/react/dist/csr/Stop";
import { speechRecognitionCtor, type SpeechRecognitionLike } from "@/lib/recognition";

const subscribe = () => () => {};
const getSupported = () => speechRecognitionCtor() !== null;
const getServerSupported = () => false;

/**
 * Progressive-enhancement dictation for one structured field. It only appears
 * where the browser exposes speech recognition, never starts on its own, and
 * returns the final transcript for the parent to parse and echo before the
 * value is accepted.
 */
export function IntakeMic({
  label,
  onHeard,
  disabled = false,
  buttonRef,
}: {
  label: string;
  onHeard: (transcript: string) => void;
  disabled?: boolean;
  buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
  const supported = useSyncExternalStore(subscribe, getSupported, getServerSupported);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(
    () => () => {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      try {
        if (recognition?.abort) recognition.abort();
        else recognition?.stop();
      } catch {
        /* Already ended. */
      }
    },
    [],
  );

  if (!supported) return null;

  const stop = () => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    setListening(false);
    try {
      recognition?.stop();
    } catch {
      /* Already ended. */
    }
  };

  const start = () => {
    const Ctor = speechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "en-ZA";
    recognition.continuous = false;
    recognition.interimResults = false;
    setError("");
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      const heard = Array.from(event.results)
        .map((result) => result?.[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (heard) onHeard(heard);
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Microphone access was denied. Allow microphone access, then try again.");
      } else if (event.error === "no-speech") {
        setError("No speech was heard. Try again or type the answer.");
      } else if (event.error === "audio-capture") {
        setError("No microphone was found on this device. Type the answer instead.");
      } else if (event.error === "network") {
        setError("Voice input needs a network connection in this browser. Type instead.");
      } else {
        setError("Voice input did not work on this device. Type the answer instead.");
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setListening(false);
      }
    };
    recognitionRef.current = recognition;
    try {
      setListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setError("Voice input did not work on this device. Type the answer instead.");
    }
  };

  return (
    <span className="flex shrink-0 flex-col items-start">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={listening ? "Stop voice input" : label}
        aria-pressed={listening}
        title={listening ? "Stop voice input" : label}
        onClick={() => {
          if (listening) stop();
          else start();
        }}
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-shell text-ink transition-colors duration-micro ease-ui disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          listening ? "border-warn text-warn" : ""
        }`}
      >
        {listening ? (
          <Stop aria-hidden className="size-4" weight="fill" />
        ) : (
          <Microphone aria-hidden className="size-4" />
        )}
      </button>
      {error && (
        <span role="status" className="mt-1 max-w-56 text-footnote text-ink-muted">
          {error}
        </span>
      )}
    </span>
  );
}
