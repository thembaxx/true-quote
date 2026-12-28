import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { BrandMark } from "@/components/brand";
import { BlueprintArt } from "@/components/marketing/BlueprintArt";
import { Preview } from "./Preview";
import styles from "./home.module.css";

function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`${styles.brand} ${light ? styles.brandLight : ""}`}>
      <span className={styles.brandTile}>
        <BrandMark className="size-5" />
      </span>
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
        <Logo light />
        <nav className={styles.mainNav} aria-label="Main">
          <a href="#preview">Examples</a>
          <a href="#how">How it works</a>
          <Link prefetch={false} href="/help">
            Help
          </Link>
        </nav>
        <div className={styles.mastActions}>
          <Link prefetch={false} className={styles.open} href="/app">
            Open desk <ArrowUpRight aria-hidden weight="bold" />
          </Link>
        </div>
      </header>

      <main id="main">
        <section className={styles.hero} aria-labelledby="headline">
          <div className={styles.heroArt} aria-hidden="true">
            <BlueprintArt />
          </div>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>
              <span aria-hidden="true" /> South Africa · Medical aid · Cover · Loans
            </p>
            <h1 id="headline">
              Compare quotes.
              <span>See the catch.</span>
            </h1>
            <p className={styles.lede}>
              Every premium, excess and co-payment laid out side by side, so the fine print shows up
              before you choose.
            </p>
            <div className={styles.heroActions}>
              <Link prefetch={false} className={styles.primary} href="/app">
                Start comparing <ArrowRight aria-hidden weight="bold" />
              </Link>
              <a className={styles.ghostCta} href="#how">
                Learn more
              </a>
            </div>
            <div className={styles.assurance}>
              <ShieldCheck aria-hidden size={20} weight="duotone" />
              No sign-up or phone number needed
            </div>
          </div>

          <div className={styles.heroVisual} aria-hidden="true">
            <div className={styles.heroCard}>
              <div className={styles.heroCardTop}>
                <span>
                  <small>Illustrative check</small>
                  <strong>Hospital plan</strong>
                </span>
                <span className={styles.heroArrow}>
                  <ArrowUpRight weight="bold" />
                </span>
              </div>
              <p className={styles.heroCardMeta}>Medical aid · Hospital cover · Example</p>
              <div className={styles.heroCardFigure}>
                <strong>32%</strong>
                <span className={styles.heroDot} />
              </div>
              <svg className={styles.heroArc} viewBox="0 0 140 84" fill="none">
                <path
                  d="M12 82 C18 38 54 10 94 14"
                  stroke="currentColor"
                  strokeWidth="7"
                  strokeLinecap="round"
                  opacity="0.22"
                />
                <path
                  d="M12 82 C16 52 34 30 58 22"
                  stroke="var(--color-honey)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle cx="58" cy="22" r="5" fill="var(--color-honey)" />
              </svg>
            </div>
            <div className={styles.heroStats}>
              <div className={styles.heroStatsRow}>
                <span>3 categories</span>
                <strong>One clear view</strong>
              </div>
              <div className={styles.heroBars}>
                {[34, 52, 41, 66, 58, 78, 48, 30].map((height, index) => (
                  <span key={index} style={{ height: `${height}%` }} />
                ))}
              </div>
              <div className={styles.heroStatsFoot}>
                <span>Monthly cost</span>
                <span>Once-off fees</span>
                <span>Excess</span>
              </div>
            </div>
          </div>
        </section>

        <section
          id="preview"
          className={`${styles.demo} ${styles.section}`}
          aria-labelledby="demo-title"
        >
          <div className={styles.sectionIntro}>
            <p className={styles.kicker}>What to watch for</p>
            <h2 id="demo-title">
              The number is only
              <br />
              half the story.
            </h2>
            <p>
              Pick a category. We’ll show you the condition that can change the cost, and the
              question to ask before you sign.
            </p>
          </div>
          <Preview />
        </section>

        <section
          className={`${styles.guide} ${styles.section}`}
          id="how"
          aria-labelledby="guide-title"
        >
          <div className={styles.guideHead}>
            <div>
              <p className={styles.kicker}>How it works</p>
              <h2 id="guide-title">From question to clear answer.</h2>
            </div>
            <Link href="/limits" prefetch={false} className={styles.textLink}>
              What the comparisons cover <ArrowRight aria-hidden />
            </Link>
          </div>
          <ol className={styles.steps}>
            <li>
              <span className={styles.stepNumber}>01</span>
              <div>
                <h3>Ask in your own words</h3>
                <p>
                  Tell QuoteDesk what you need and what you can spend. Share only the details you’re
                  comfortable with.
                </p>
              </div>
              <span className={styles.stepBar} aria-hidden="true" />
            </li>
            <li>
              <span className={styles.stepNumber}>02</span>
              <div>
                <h3>Check the conditions</h3>
                <p>See where fees, exclusions or co-payments could change what you actually pay.</p>
              </div>
              <span className={`${styles.stepBar} ${styles.stepBarAmber}`} aria-hidden="true" />
            </li>
            <li>
              <span className={styles.stepNumber}>03</span>
              <div>
                <h3>Compare your options</h3>
                <p>
                  Review costs side by side and shortlist the quotes you want to keep. A callback is
                  always optional.
                </p>
              </div>
              <span className={styles.stepBar} aria-hidden="true" />
            </li>
          </ol>
        </section>
      </main>

      <footer className={styles.footer}>
        <Logo />
        <p className={styles.footerNote}>Clear comparisons for South Africa. No sign-up, ever.</p>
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
