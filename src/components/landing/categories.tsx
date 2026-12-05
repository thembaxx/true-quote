import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Tru } from "@/components/brand";
import { CATEGORY_PROMPTS } from "@/lib/landing";

const CATEGORIES = [
  {
    id: "medical",
    title: "Medical aid",
    description:
      "Hospital plans, savings options and the gap between them. The scheme rate matters as much as the premium.",
    detail: "Hospital, saver and comprehensive options",
    prompt: CATEGORY_PROMPTS.medical,
  },
  {
    id: "car",
    title: "Car and home",
    description:
      "Premium, excess and the fine print that decides a claim. Cheaper is a data point, not a recommendation.",
    detail: "Car, buildings, contents and term life",
    prompt: CATEGORY_PROMPTS.car,
  },
  {
    id: "credit",
    title: "Personal credit",
    description:
      "Instalment, initiation fee and the total you actually repay. The lowest monthly payment is rarely the cheapest loan.",
    detail: "NCA fee caps included",
    prompt: CATEGORY_PROMPTS.credit,
  },
];

export function Categories() {
  return (
    <section id="cover" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="grid items-end gap-6 md:grid-cols-[1fr_0.72fr] md:gap-16">
          <div>
            <h2 className="display-section max-w-[660px] text-ink">
              One conversation. Three money questions.
            </h2>
          </div>
          <p className="lede max-w-[440px] md:pb-2">
            Start with the thing that is bothering you. Tru works out which rate tables to open and
            puts the options in a language you can use.
          </p>
        </div>

        <div className="mt-12 border-y border-line-strong/70">
          {CATEGORIES.map((category) => (
            <Link
              key={category.id}
              href={"/quote?q=" + encodeURIComponent(category.prompt)}
              className="group grid gap-4 border-t border-line py-6 first:border-t-0 md:grid-cols-[0.72fr_1.25fr_0.72fr_auto] md:items-center md:gap-8 md:py-7"
            >
              <div>
                <h3 className="text-[1.35rem] font-semibold tracking-[-0.03em] text-ink">
                  {category.title}
                </h3>
              </div>
              <p className="max-w-[540px] text-body leading-relaxed text-ink-muted">
                {category.description}
              </p>
              <p className="text-control leading-relaxed text-ink-muted md:text-meta">
                {category.detail}
              </p>
              <span className="inline-flex min-h-11 items-center gap-2 text-control font-semibold text-ink md:justify-self-end">
                Compare
                <ArrowUpRight
                  aria-hidden
                  className="size-4 text-ink-subtle transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                  weight="bold"
                />
              </span>
            </Link>
          ))}
        </div>

        <Link
          href={"/quote?q=" + encodeURIComponent(CATEGORY_PROMPTS.household)}
          className="group relative mt-4 block overflow-hidden bg-ink text-[#f7f2e7]"
        >
          <div className="relative z-10 grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-[660px]">
              <h3 className="text-[1.65rem] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[2.1rem]">
                Put the whole month on one page.
              </h3>
              <p className="mt-3 max-w-[500px] text-body leading-relaxed text-[#b9b3a5]">
                Medical aid, car cover and a loan, priced together against the same budget. One
                monthly number, with every assumption visible.
              </p>
            </div>

            <div className="flex items-center gap-4 lg:pr-16">
              <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[0.82rem] font-semibold text-ink transition-colors duration-200 group-hover:bg-[#eef3ff]">
                Price the household
                <ArrowUpRight
                  className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  weight="bold"
                  aria-hidden
                />
              </span>
            </div>
          </div>

          <Tru className="pointer-events-none absolute bottom-2 right-5 hidden w-[150px] rotate-[-6deg] lg:block" bob />
        </Link>
      </div>
    </section>
  );
}
