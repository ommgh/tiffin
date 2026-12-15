import { cn } from "@/lib/utils";

/** A plain phone shell. The screen is whatever you put inside. */
export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "relative rounded-[46px] bg-[#141519] p-[10px] shadow-[0_40px_80px_-30px_rgba(20,21,25,0.45),0_0_0_1px_rgba(255,255,255,0.06)_inset]",
        className,
      )}
    >
      <div className="relative h-full overflow-hidden rounded-[36px] bg-surface">
        <div className="absolute top-2.5 left-1/2 z-20 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#141519]" aria-hidden />
        <div className="h-full pt-9">{children}</div>
      </div>
    </div>
  );
}
