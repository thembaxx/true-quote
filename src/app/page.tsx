import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { BrandMark } from "@/components/brand";
import { Preview } from "./Preview";
import styles from "./home.module.css";

function Logo() {
  return (
    <span className={styles.brand}>
      <BrandMark />
      QuoteDesk
    </span>
  );
}

export default function Home() {
  return (
    <div className={styles.home}>
      <a className="sr-only focus:not-sr-only" href="#main">
        Skip to content
      </a>
      <header className={styles.mast}>
        <Logo />
        <nav aria-label="Main">
          <a href="#preview">Examples</a>
          <a href="#how">How it works</a>
          <Link prefetch={false} href="/help">
            Help
          </Link>
        </nav>
        <Link prefetch={false} className={styles.open} href="/app">
          Open desk <ArrowUpRight aria-hidden weight="bold" />
        </Link>
      </header>
      <main id="main">
        <section className={styles.hero} aria-labelledby="headline">
          <h1 id="headline">
            Compare quotes.
            <br />
            <em>See the catch.</em>
          </h1>
          <p>Medical aid, insurance and loans in South&nbsp;Africa.</p>
          <Link prefetch={false} className={styles.primary} href="/app">
            Start comparing <ArrowRight aria-hidden weight="bold" />
          </Link>
          <div className={styles.assurance}>
            <ShieldCheck aria-hidden size={20} weight="duotone" />
            No sign-up or phone number needed
          </div>
        </section>
        <section id="preview" className={styles.demo} aria-labelledby="demo-title">
          <div>
            <h2 id="demo-title">What to watch for</h2>
            <p>Choose a category to see what can change the cost.</p>
          </div>
          <Preview />
        </section>
        <section className={styles.guide} id="how" aria-labelledby="guide-title">
          <h2 id="guide-title">How it works</h2>
          <ol>
            <li>
              <h3>Ask in your own words</h3>
              <p>
                Tell QuoteDesk what you need and what you can spend. Share only the details you’re
                comfortable with.
              </p>
            </li>
            <li>
              <h3>Check the conditions</h3>
              <p>See where fees, exclusions or co-payments could change what you pay.</p>
            </li>
            <li>
              <h3>Compare your options</h3>
              <p>
                Review costs side by side and shortlist the quotes you want to keep. A callback is
                always optional.
              </p>
            </li>
          </ol>
          <Link href="/limits" prefetch={false}>
            What the comparisons cover <ArrowRight aria-hidden />
          </Link>
        </section>
      </main>
      <footer>
        <Logo />
        <nav aria-label="Information">
          <Link prefetch={false} href="/help">
            Help
          </Link>
          <Link prefetch={false} href="/limits">
            Limits
          </Link>
          <Link prefetch={false} href="/privacy">
            Privacy
          </Link>
          <Link prefetch={false} href="/accessibility">
            Accessibility
          </Link>
        </nav>
      </footer>
    </div>
  );
}
