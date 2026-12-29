/**
 * Bento Grid component for QuoteDesk
 * 
 * Layout: one large main card + three smaller feature cards
 * Uses hairline borders instead of shadows per the design spec
 * Cards stagger in on appearance
 */
"use client";

import { cn } from "@/lib/utils";

interface BentoCardProps {
  /** Large "main" card - typically the recommended/primary option */
  isMain?: boolean;
  /** Card title */
  title: string;
  /** Card description/subtitle */
  subtitle: string;
  /** Optional action button label */
  action?: string;
  /** On-click handler */
  onAction?: () => void;
  /** Badge text (e.g. "Recommended", "Popular") */
  badge?: string;
}

export function BentoGrid({
  cards,
}: {
  /** Array of card configs; first element becomes the main large card */
  cards: Array<{
    title: string;
    subtitle: string;
    isMain?: boolean;
    action?: string;
    onAction?: () => void;
    badge?: string;
  }>;
}) {
  const mainCard = cards.find((c) => c.isMain) || cards[0];
  const secondaryCards = cards.filter((c) => !c.isMain);

  return (
    <div className="container mx-auto py-12">
      <div className="grid gap-6 md:gap-8 lg:gap-12">
        {/* Main large card */}
        {mainCard && (
          <div
            key="main"
            className`
              bg-white
              rounded-lg
              border hairline
              overflow-hidden
              shadow-small
              transition-all
              duration-200
              hover:shadow-medium
              group
            `
          >
            <div className="p-6">
              {mainCard.badge && (
                <span
                  className`
                    inline-flex
                    items-center
                    rounded-full
                    bg-brand-100
                    text-brand-800
                    text-xs
                    font-medium
                    px-2.5
                    py-0.5
                    margin-bottom: -1px
                  `
                >
                  {mainCard.badge}
                </span>
              )}
              <h3 className="text-lg font-medium text-ink mt-4">{mainCard.title}</h3>
              <p className="text-sm text-ink-mute mt-2 line-clamp-3">
                {mainCard.subtitle}
              </p>
              {mainCard.action && mainCard.onAction && (
                <button
                  onClick={mainCard.onAction}
                  className`
                    mt-4
                    w-full
                    rounded-md
                    bg-brand-600
                    text-white
                    px-4
                    py-2
                    font-medium
                    transition-colors
                    hover:bg-brand-500
                  `
                >
                  {mainCard.action}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Secondary smaller cards - staggered */}
        {secondaryCards.map((card, index) => (
          <div
            key={card.title}
            className`
              bg-white
              rounded-lg
              border hairline
              overflow-hidden
              shadow-none
              transform
              transition-transform
              ease-out
              duration-200
              hover:shadow-medium
              hover:transform-[10px]
              stagger-enter
              stagger-leave
            `
          >
            <div className="p-6">
              {card.badge && (
                <span
                  className`
                    inline-flex
                    items-center
                    rounded-full
                    bg-brand-100
                    text-brand-800
                    text-xs
                    font-medium
                    px-2.5
                    py-0.5
                    margin-bottom: -1px
                  `
                >
                  {card.badge}
                </span>
              )}
              <h3 className="text-base font-medium text-ink mt-4">{card.title}</h3>
              <p className="text-sm text-ink-mute mt-2 line-clamp-3">
                {card.subtitle}
              </p>
              {card.action && card.onAction && (
                <button
                  onClick={card.onAction}
                  className`
                    mt-4
                    w-full
                    rounded-md
                    bg-brand-600
                    text-white
                    px-4
                    py-2
                    font-medium
                    transition-colors
                    hover:bg-brand-500
                  `
                >
                  {card.action}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Stagger animation */}
      <style>{`
        .stagger-enter > * {
          animation: staggerIn 200ms var(--ease-editorial) forwards;
          animation-delay: calc(var(--stagger-index, 0) * 50ms);
        }
      `}</style>
    </div>
  );
}

/**
 * Usage example:
 * 
 * <BentoGrid
 *   cards={[
 *     { title: "Comprehensive Cover", subtitle: "Full medical coverage for you and your family", isMain: true, badge: "Recommended", action: "Get Quote" },
 *     { title: "Hospital Plan A", subtitle: "Entry-level hospital coverage", action: "Compare" },
 *     { title: "Hospital Plan B", subtitle: "Mid-tier hospital coverage with dental", action: "Compare" },
 *     { title: "Hospital Plan C", subtitle: "Premium plan with maternity", action: "Compare" },
 *   ]}
 * />
 */