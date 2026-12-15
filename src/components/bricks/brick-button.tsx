import { cn } from "@/lib/utils";

import { BrickScene } from "./brick-scene";
import type { Tone } from "./geometry";

/**
 * A big call-to-action drawn as a 3D brick, with its label imprinted on the front face
 * (the same affine-matrix trick the reference's Brick Studio uses). It lifts on hover and presses on click.
 */
export function BrickButton3D({
  href,
  label,
  tone = "action",
  studs = 7,
  className,
}: {
  href: string;
  label: string;
  tone?: Tone;
  studs?: number;
  className?: string;
}) {
  return (
    <a href={href} className={cn("tf-brick-btn group relative inline-block", className)} aria-label={label}>
      <BrickScene
        bricks={[{ w: studs, d: 2, tone, imprint: label }]}
        camera={{ yaw: -14, pitch: 30, scale: 40 }}
        imprintSize={50}
        pad={6}
        className="h-auto w-full"
      />
    </a>
  );
}
