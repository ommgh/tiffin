"use client";

import { useRef } from "react";
import { useInView } from "motion/react";

import { AnimatedList } from "@/components/ui/animated-list";

type Item = { tone: "blue" | "yellow" | "coral"; title: string; meta: string; gain?: string };

const items: Item[] = [
  { tone: "blue", title: "New best in Brick Stack", meta: "Table 4 · just now", gain: "+15" },
  { tone: "coral", title: "Tap Tug win against Kabir", meta: "Table 2 · 1 min ago", gain: "+10" },
  { tone: "yellow", title: "Streak kept: 5 weeks", meta: "Weekly visit", gain: "+20" },
  { tone: "yellow", title: "Free cold coffee unlocked", meta: "120 studs · show code 4821" },
  { tone: "blue", title: "Daily Brick solved in 4 moves", meta: "Table 7 · 3 min ago", gain: "+8" },
];

const toneClass = {
  blue: "bg-blue shadow-[inset_0_-3px_0_0_var(--brick-blue-deep)]",
  yellow: "bg-yellow shadow-[inset_0_-3px_0_0_var(--brick-yellow-deep)]",
  coral: "bg-coral shadow-[inset_0_-3px_0_0_var(--brick-coral-deep)]",
};

function Row({ tone, title, meta, gain }: Item) {
  return (
    <div className="flex w-full items-center gap-3 rounded-[10px] bg-surface px-3.5 py-3 ring-1 ring-line shadow-[0_8px_24px_-16px_rgba(46,49,66,0.35)]">
      <span className={`size-9 flex-none rounded-[6px] ${toneClass[tone]}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">{title}</p>
        <p className="truncate text-[13px] text-muted-foreground">{meta}</p>
      </div>
      {gain ? (
        <span className="tf-studs flex-none">
          <i className="tf-stud" aria-hidden />
          {gain}
        </span>
      ) : (
        <span className="type-label flex-none text-positive">Ready</span>
      )}
    </div>
  );
}

/** Magic UI AnimatedList: activity at a cafe arriving one by one. */
export function ActivityFeed() {
  const ref = useRef<HTMLDivElement>(null);
  // Start only once the feed is on screen, so visitors see it fill up.
  const inView = useInView(ref, { once: true, margin: "-120px" });
  return (
    <div ref={ref} className="h-full">
      {inView && (
        <AnimatedList delay={1400} className="gap-3">
          {items.map((it) => (
            <Row key={it.title} {...it} />
          ))}
        </AnimatedList>
      )}
    </div>
  );
}
