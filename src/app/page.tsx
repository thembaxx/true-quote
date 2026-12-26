import Link from "next/link";
import { ArrowDown } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { BrandMark } from "@/components/brand";
import { Preview } from "./Preview";
import styles from "./home.module.css";

export default function Home() {
  return (
    <div className={styles.home}>
      <a className="sr-only focus:not-sr-only" href="#main">
        Skip to content
      </a>
      <section className={styles.hero}>
        <header>
          <span className={styles.brand}>
            <BrandMark />
            QuoteDesk
          </span>
          <Link prefetch={false} className={styles.glass} href="/app">
            Open app <ArrowUpRight aria-hidden weight="bold" />
          </Link>
        </header>
        <main id="main">
          <h1>
            Compare quotes.
            <br />
            See the catch.
          </h1>
          <p>
            Medical aid, insurance and loans in South Africa.
            <br />
            No sign-up or phone number needed.
          </p>
          <div className={styles.actions}>
            <Link prefetch={false} className={styles.primary} href="/app">
              Start comparing <ArrowRight aria-hidden weight="bold" />
            </Link>
            <a className={styles.glass} href="#preview">
              How it works <ArrowDown aria-hidden weight="bold" />
            </a>
          </div>
        </main>
      </section>
      <section id="preview" className={styles.demo} aria-labelledby="demo-title">
        <h2 id="demo-title">What do you want to compare?</h2>
        <p>Choose a question to see what to look for.</p>
        <Preview />
      </section>
      <footer>
        <span className={styles.brand}>
          <BrandMark />
          QuoteDesk
        </span>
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
