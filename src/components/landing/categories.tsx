import Link from "next/link";
import { ArrowUpRight, Bank, CarProfile, FirstAid, HouseLine } from "@phosphor-icons/react/dist/ssr";
import { Tru } from "@/components/brand";
import { CATEGORY_PROMPTS } from "@/lib/landing";

const CATEGORIES = [
  {
    id: "medical",
    icon: FirstAid,
    title: "Medical aid",
    description:
      "Hospital plans, savings options and the gap between them. The scheme rate matters as much as the premium.",
    detail: "Hospital, saver and comprehensive options",
    prompt: CATEGORY_PROMPTS.medical,
  },
  {
    id: "car",
    icon: CarProfile,
    title: "Car and home",
    description:
      "Premium, excess and the fine print that decides a claim. Cheaper is a data point, not a recommendation.",
    detail: "Car, buildings, contents and term life",
    prompt: CATEGORY_PROMPTS.car,
  },
  {
    id: "credit",
    icon: Bank,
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
            <p className="eyebrow text-accent">What we compare</p>
            <h2 className="display-section mt-5 max-w-[660px] text-ink">
              One conversation. Three money questions.
            </h2>
          </div>
          <p className="lede max-w-[440px] md:pb-2">
            Start with the thing that is bothering you. Tru works out which rate tables to open and
            puts the options in a language you can use.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {CATEGORIES.map((category) => {
            const Icon = category.icon;
            return (
              <Link
                key={category.id}
                href={"/quote?q=" + encodeURIComponent(category.prompt)}
                className="group relative flex min-h-[330px] flex-col rounded-[1.6rem] border border-line bg-surface p-6 shadow-[0_1px_0_rgb(255_255_255/0.8)_inset] transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-raised sm:p-7"
              >
                <div className="flex items-start justify-between">
                  <span className="grid size-11 place-items-center rounded-[0.9rem] bg-accent-soft text-accent">
                    <Icon className="size-5" weight="duotone" aria-hidden />
                  </span>
                  <ArrowUpRight
                    aria-hidden
                    className="mt-1 size-4 text-ink-subtle transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                    weight="bold"
                  />
                </div>

                <h3 className="mt-8 text-heading font-semibold text-ink">{category.title}</h3>
                <p className="mt-3 text-body leading-relaxed text-ink-muted">
                  {category.description}
                </p>

                <div className="mt-auto flex items-end justify-between gap-4 border-t border-line pt-4">
                  <div>
                    <p className="font-mono text-[0.64rem] uppercase tracking-[0.1em] text-ink-muted">
                      In the rate tables
                    </p>
                    <p className="mt-1 text-control font-medium text-ink-muted">{category.detail}</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <Link
          href={"/quote?q=" + encodeURIComponent(CATEGORY_PROMPTS.household)}
          className="group relative mt-4 block overflow-hidden rounded-[1.6rem] bg-ink text-[#f7f2e7] transition-transform duration-300 hover:-translate-y-0.5"
        >
          <div className="relative z-10 grid gap-8 p-6 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-[660px]">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-lg bg-white/10 text-[#9db8ff]">
                  <HouseLine className="size-4.5" weight="duotone" aria-hidden />
                </span>
                <p className="font-mono text-[0.64rem] uppercase tracking-[0.12em] text-[#b7b1a3]">
                  The whole household
                </p>
              </div>
              <h3 className="mt-5 text-[1.65rem] font-semibold leading-[1.08] tracking-[-0.035em] sm:text-[2.1rem]">
                Put the whole month on one page.
              </h3>
              <p className="mt-3 max-w-[500px] text-body leading-relaxed text-[#b9b3a5]">
                Medical aid, car cover and a loan, priced together against the same budget. One
                monthly number, with every assumption visible.
              </p>
            </div>

            <div className="flex items-center gap-4 lg:pr-24">
              <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[0.82rem] font-semibold text-ink transition-[transform,background-color] duration-300 group-hover:bg-[#eef3ff]">
                Plan our year
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" weight="bold" aria-hidden />
              </span>
            </div>
          </div>

          <Tru className="pointer-events-none absolute bottom-2 right-5 hidden w-[150px] rotate-[-6deg] lg:block" bob />
        </Link>
      </div>
    </section>
  );
}
