import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { Bank } from "@phosphor-icons/react/dist/ssr/Bank";
import { BookmarkSimple } from "@phosphor-icons/react/dist/ssr/BookmarkSimple";
import { ChatCircleText } from "@phosphor-icons/react/dist/ssr/ChatCircleText";
import { FirstAidKit } from "@phosphor-icons/react/dist/ssr/FirstAidKit";
import { Scales } from "@phosphor-icons/react/dist/ssr/Scales";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr/ShieldCheck";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { BrandMark } from "@/components/brand";
import { Preview } from "./Preview";
import styles from "./home.module.css";

function Logo() {
  return (
    <span className={styles.brand}>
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
        <Logo />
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
            <div className={`${styles.featureCard} ${styles.featureCyan}`}>
              <div className={styles.featurePanel}>
                <span className={styles.featureIcon}>
                  <ChatCircleText weight="regular" />
                </span>
                <strong className={styles.featureTitle}>Ask</strong>
                <p>Tell QuoteDesk what you need in your own words.</p>
                <span className={styles.featureMockLine}>Hospital plan for two adults</span>
              </div>
            </div>
            <div className={`${styles.featureCard} ${styles.featureMagenta}`}>
              <div className={styles.featurePanel}>
                <span className={styles.featureIcon}>
                  <WarningCircle weight="regular" />
                </span>
                <strong className={styles.featureTitle}>The catch</strong>
                <p>Co-payments and excesses show up before the price.</p>
                <span className={styles.featureMockLine}>Excess R3,500 – R12,000</span>
              </div>
            </div>
            <div className={`${styles.featureCard} ${styles.featureViolet}`}>
              <div className={styles.featurePanel}>
                <span className={styles.featureIcon}>
                  <Scales weight="regular" />
                </span>
                <strong className={styles.featureTitle}>Compare</strong>
                <p>Premiums and conditions laid out side by side.</p>
                <span className={styles.featureMockBar}>
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            </div>
            <div className={`${styles.featureCard} ${styles.featurePeach}`}>
              <div className={styles.featurePanel}>
                <span className={styles.featureIcon}>
                  <BookmarkSimple weight="regular" />
                </span>
                <strong className={styles.featureTitle}>Shortlist</strong>
                <p>Keep the quotes you want. A callback stays optional.</p>
                <span className={styles.featureMockRow}>
                  <FirstAidKit weight="regular" />
                  <Bank weight="regular" />
                  <span>Saved</span>
                </span>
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
