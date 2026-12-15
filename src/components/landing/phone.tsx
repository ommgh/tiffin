import { Iphone } from "@/components/ui/iphone";
import { cn } from "@/lib/utils";

function StatusIcons() {
  return (
    <span className="flex items-center gap-[5px]" aria-hidden>
      {/* signal */}
      <svg viewBox="0 0 18 12" className="h-[10px] w-auto fill-current">
        <rect x="0" y="8" width="3" height="4" rx="1" />
        <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
        <rect x="10" y="3" width="3" height="9" rx="1" />
        <rect x="15" y="0" width="3" height="12" rx="1" />
      </svg>
      {/* wifi */}
      <svg viewBox="0 0 16 12" className="h-[10px] w-auto fill-current">
        <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.3-1.4A10.3 10.3 0 0 0 8 .3 10.3 10.3 0 0 0 .7 3.2L2 4.6a8.4 8.4 0 0 1 6-2.4Z" />
        <path d="M8 5.9c1.3 0 2.5.5 3.4 1.3l1.3-1.4A6.7 6.7 0 0 0 8 4a6.7 6.7 0 0 0-4.7 1.8l1.3 1.4c.9-.8 2.1-1.3 3.4-1.3Z" />
        <path d="M8 9.4c.5 0 1 .2 1.3.5L8 11.6 6.7 9.9c.3-.3.8-.5 1.3-.5Z" />
      </svg>
      {/* battery */}
      <svg viewBox="0 0 27 13" className="h-[11px] w-auto">
        <rect x="0.5" y="0.5" width="23" height="12" rx="3.6" fill="none" stroke="currentColor" strokeOpacity="0.4" />
        <rect x="2" y="2" width="17" height="9" rx="2.2" fill="currentColor" />
        <path d="M25 4.5v4a2.2 2.2 0 0 0 0-4Z" fill="currentColor" fillOpacity="0.45" />
      </svg>
    </span>
  );
}

/**
 * The Magic UI iPhone mockup with a live screen. Keep its 433:882 proportions:
 * size it with a width only, never a height.
 */
export function Phone({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Iphone className={cn("drop-shadow-[0_30px_40px_rgba(20,21,25,0.22)]", className)}>
      <div className="tf-app-bg flex h-full flex-col text-ink">
        {/* status bar, level with the Dynamic Island */}
        <div className="flex h-[5.9%] flex-none items-end justify-between px-[9%] pb-[0.4%] text-[13px] font-semibold tracking-[-0.01em]">
          <span className="tf-num">9:41</span>
          <StatusIcons />
        </div>
        <div className="relative min-h-0 flex-1">{children}</div>
        {/* home indicator */}
        <div className="flex h-[3.2%] flex-none items-center justify-center">
          <span className="h-[5px] w-[36%] rounded-full bg-ink/80" aria-hidden />
        </div>
      </div>
    </Iphone>
  );
}
