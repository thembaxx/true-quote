"use client";

import { useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";

/** Adapted from EasyUI's Animated Tabs (easyui.site), re-themed as a quiet segmented control. */
export interface TabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  content?: ReactNode;
  badge?: string | number;
}

export interface AnimatedTabsProps {
  tabs: TabItem[];
  defaultTab?: string;
  activeTab?: string;
  onChange?: (tabId: string) => void;
  className?: string;
  tabsContainerClassName?: string;
  renderContent?: boolean;
  layoutId?: string;
  ariaLabel?: string;
}

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export function AnimatedTabs({
  tabs,
  defaultTab,
  activeTab: controlledActiveTab,
  onChange,
  className,
  tabsContainerClassName,
  renderContent = true,
  layoutId: customLayoutId,
  ariaLabel,
}: AnimatedTabsProps) {
  const [internalActiveTab, setInternalActiveTab] = useState(defaultTab || tabs[0]?.id || "");
  const activeTab = controlledActiveTab !== undefined ? controlledActiveTab : internalActiveTab;
  const uniqueId = useId();
  const reduce = useReducedMotion();
  const [keyboardModality, setKeyboardModality] = useState(false);
  const indicatorLayoutId = customLayoutId || `active-tab-indicator-${uniqueId}`;

  const handleTabClick = (tabId: string) => {
    if (controlledActiveTab === undefined) setInternalActiveTab(tabId);
    onChange?.(tabId);
  };

  const currentTab = tabs.find((tab) => tab.id === activeTab);

  return (
    <div className={cx("flex flex-col gap-4", className)}>
      <div
        role="group"
        aria-label={ariaLabel}
        onPointerDownCapture={() => setKeyboardModality(false)}
        onKeyDownCapture={(event) => {
          if (event.key === "Enter" || event.key === " ") setKeyboardModality(true);
        }}
        className={cx(
          "inline-flex min-h-11 select-none items-center gap-0.5 self-start rounded-control border border-line bg-line p-0.5",
          tabsContainerClassName,
        )}
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <motion.button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              whileTap={press}
              transition={spring.snappy}
              aria-pressed={active}
              className={cx(
                "relative inline-flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xs px-3.5 text-footnote font-semibold transition-[color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                active
                  ? "text-ink"
                  : "text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink",
              )}
            >
              {active && (
                <motion.span
                  layoutId={indicatorLayoutId}
                  aria-hidden
                  className="absolute inset-0 rounded-xs border border-edge/40 bg-surface-raised shadow-rest"
                  transition={reduce || keyboardModality ? { duration: 0 } : spring.snappy}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {tab.icon}
                {tab.label}
                {tab.badge && (
                  <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-micro text-ink-subtle">
                    {tab.badge}
                  </span>
                )}
              </span>
            </motion.button>
          );
        })}
      </div>

      {renderContent && currentTab?.content && (
        <div className="relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={activeTab}
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -4 }}
              transition={{ duration: reduce ? 0 : duration.short, ease: ease.out }}
              className="text-caption text-ink-muted"
            >
              {currentTab.content}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
