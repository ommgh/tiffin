import { GlowingEffect } from "@/components/ui/glowing-effect";
import { cn } from "@/lib/utils";

/** A surface card with the Aceternity glowing border that follows the pointer, in brick colours. */
export function GlowCard({ children, className, inner }: { children: React.ReactNode; className?: string; inner?: string }) {
  return (
    <div className={cn("relative rounded-[14px] p-[3px]", className)}>
      <GlowingEffect spread={36} glow={false} disabled={false} proximity={72} inactiveZone={0.05} borderWidth={2} />
      <div
        className={cn(
          "relative h-full overflow-hidden rounded-[12px] bg-surface shadow-[0_1px_0_0_var(--line),0_12px_32px_-18px_rgba(46,49,66,0.28)] ring-1 ring-line",
          inner,
        )}
      >
        {children}
      </div>
    </div>
  );
}
