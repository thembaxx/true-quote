import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { BrandMark } from "@/components/brand";
import { Preview } from "./Preview";
import { homeExamples } from "./home-examples";
import s from "./home.module.css";

function Logo() {
  return (
    <span className={s.brand}>
      <BrandMark tile className="size-9" />
      QuoteDesk
    </span>
  );
}
const answers = [
  [
    "Do I need a phone number?",
    "No. You can compare without an account, ID number or phone number. A callback is optional. Leave personal identifiers out of your question.",
  ],
  [
    "Where do the prices come from?",
    "QuoteDesk calculates prices from rate tables. Medical examples link to published documents. Insurance and credit examples use indicative rates. Open the rate details to see the version and effective date.",
  ],
  [
    "Is the price guaranteed?",
    "No. A comparison helps you shortlist options. Confirm the latest terms with the provider. Final cover may require underwriting, and credit depends on an affordability assessment.",
  ],
  [
    "Can I check my renewal?",
    "Yes. Choose your current plan and household size to compare the new contribution with what you pay today.",
  ],
];
export default function Home() {
  return (
    <div className={s.home}>
      <a className="sr-only focus:not-sr-only" href="#main">
        Skip to content
      </a>
      <header className={s.mast}>
        <Logo />
        <nav aria-label="Main">
          <a href="#preview">Examples</a>
          <a href="#how">How it works</a>
          <a href="#questions">FAQs</a>
          <Link href="/help">Help</Link>
        </nav>
        <Link className={s.open} href="/app" prefetch={false}>
          Open desk <ArrowUpRight weight="bold" />
        </Link>
      </header>
      <main id="main">
        <Preview examples={homeExamples()} />
        <section id="how" className={s.guide}>
          <div>
            <p className={s.kicker}>How it works</p>
            <h2>
              Your comparison.
              <br />
              Your business.
            </h2>
            <Link href="/limits">
              What our comparisons cover <ArrowUpRight />
            </Link>
          </div>
          <ol>
            {[
              [
                "Ask in your own words",
                "Tell us what you need in English, Afrikaans or isiZulu. Only include details that affect the price.",
              ],
              [
                "Check the fine print",
                "Review fees and exclusions first. See which figures match the rate table and which still need checking.",
              ],
              [
                "Keep your shortlist",
                "Save quotes on this device for 30 days. You choose whether to request a callback.",
              ],
            ].map(([title, detail], i) => (
              <li key={title}>
                <span>0{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section id="questions" className={s.faq}>
          <div>
            <p className={s.kicker}>FAQs</p>
            <h2>Before you compare</h2>
          </div>
          <div>
            {answers.map(([q, a], i) => (
              <details key={q}>
                <summary>
                  <span className={s.summaryLabel}>{q}</span>
                </summary>
                <p>{a}</p>
                {i === 3 && (
                  <Link href="/renewal">
                    Check my renewal <ArrowRight />
                  </Link>
                )}
              </details>
            ))}
          </div>
        </section>
        <section className={s.end}>
          <ShieldCheck size={36} />
          <h2>What would you like to compare?</h2>
          <Link className={s.primary} prefetch={false} href="/app">
            Start comparing <ArrowRight />
          </Link>
        </section>
      </main>
      <footer className={s.mast}>
        <Logo />
        <nav aria-label="Footer">
          <Link href="/help">Help</Link>
          <Link href="/limits">Limits</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/accessibility">Accessibility</Link>
        </nav>
        <span>South Africa · ZAR</span>
      </footer>
    </div>
  );
}
