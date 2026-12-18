import Link from "next/link";
import { Activity, Check, Coffee, Dices, Gamepad2, Gift, ScanLine, ShieldCheck, SlidersHorizontal, type LucideIcon } from "lucide-react";

import { BrickStack } from "@/components/brick-stack";
import { BrickButton3D } from "@/components/bricks/brick-button";
import { Brick3D, BrickScene } from "@/components/bricks/brick-scene";
import { ActivityFeed } from "@/components/landing/activity-feed";
import { GlowCard } from "@/components/landing/glow-card";
import { Phone } from "@/components/landing/phone";
import { TableQr } from "@/components/landing/table-qr";
import { Logo, Mark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import RotatingText from "@/components/RotatingText";
import { BlurFade } from "@/components/ui/blur-fade";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Marquee } from "@/components/ui/marquee";
import { NumberTicker } from "@/components/ui/number-ticker";
import { games, type Game } from "@/lib/games";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Where cafes start: make an account, then set up the cafe. */
const signupHref = "/console/signup";
/** The public demo table: check in, play, earn studs. */
const playHref = "/t/CK07";

const brick = {
  blue: "bg-blue shadow-[inset_0_-3px_0_0_var(--brick-blue-deep)]",
  yellow: "bg-yellow shadow-[inset_0_-3px_0_0_var(--brick-yellow-deep)]",
  coral: "bg-coral shadow-[inset_0_-3px_0_0_var(--brick-coral-deep)]",
} as const;
const modeTone = { solo: "blue", duo: "coral", group: "yellow" } as const;
const stud = { blue: "bg-blue", yellow: "bg-yellow", coral: "bg-coral" } as const;

function Studs() {
  return (
    <span className="tf-studrow" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

type Tone = keyof typeof brick;

/** A section label: a tiny two-stud brick with an icon on it, then the words. */
function Eyebrow({ children, icon: Icon, tone }: { children: React.ReactNode; icon: LucideIcon; tone: Tone }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-surface/70 py-1 pr-3 pl-1.5 text-[13px] font-medium text-muted-foreground ring-1 ring-line backdrop-blur">
      <span className={cn("relative mt-[3px] grid size-[22px] place-items-center rounded-[4px] text-[#141519]", brick[tone])} aria-hidden>
        <span className={cn("absolute -top-[3px] left-[4px] h-[4px] w-[5px] rounded-t-[2px]", stud[tone])} />
        <span className={cn("absolute -top-[3px] right-[4px] h-[4px] w-[5px] rounded-t-[2px]", stud[tone])} />
        <Icon className="relative -mt-[2px] size-[13px]" strokeWidth={2.6} />
      </span>
      {children}
    </span>
  );
}

function SectionHead({
  eyebrow,
  icon,
  tone,
  title,
  body,
  center,
}: {
  eyebrow: string;
  icon: LucideIcon;
  tone: Tone;
  title: React.ReactNode;
  body?: React.ReactNode;
  center?: boolean;
}) {
  return (
    <BlurFade inView className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <Eyebrow icon={icon} tone={tone}>
        {eyebrow}
      </Eyebrow>
      <h2 className="type-h1 mt-5 text-balance">{title}</h2>
      {body && <p className="mt-4 text-lg leading-7 text-pretty text-muted-foreground">{body}</p>}
    </BlurFade>
  );
}

/* ------------------------------------------------------------------ */

function Nav() {
  return (
    <header className="sticky top-3 z-40 px-3">
      {/* one spacing rule: 12px between the bar's edge and anything in it, on every side */}
      <nav className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-6 rounded-[14px] bg-surface/75 px-3 shadow-[0_10px_30px_-18px_rgba(46,49,66,0.35)] ring-1 ring-line/80 backdrop-blur-xl">
        <a href="#top" className="flex h-10 items-center pl-0.5 text-[22px]" aria-label="Tiffin home">
          <Logo />
        </a>
        <div className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
          <a className="transition-colors hover:text-ink" href="#how">How it works</a>
          <a className="transition-colors hover:text-ink" href="#games">Games</a>
          <a className="transition-colors hover:text-ink" href="#rewards">Rewards</a>
          <a className="transition-colors hover:text-ink" href="#cafes">For cafes</a>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href={signupHref} className="tf-btn tf-btn--sm h-10">
            Get Tiffin
          </Link>
        </div>
      </nav>
    </header>
  );
}

/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section id="top" className="relative scroll-mt-24">
      <DotPattern
        width={22}
        height={22}
        cr={1.1}
        className="text-ink/[0.13] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,black_30%,transparent_75%)]"
      />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pt-16 pb-10 md:pt-24 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
        <div>
          <BlurFade delay={0.05}>
            <Eyebrow icon={Dices} tone="yellow">
              Table games for cafes and restaurants
            </Eyebrow>
          </BlurFade>
          <BlurFade delay={0.12}>
            <h1 className="type-display mt-7">
              Small games
              <span className="mt-1 flex flex-wrap items-baseline gap-x-[0.22em]">
                between
                <RotatingText
                  texts={["bites.", "sips.", "orders.", "courses."]}
                  highlight
                  highlightColor="#ffd16b"
                  effect="blur"
                  rotationInterval={2600}
                  transition={{ type: "tween", duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  staggerDuration={0.02}
                  mainClassName="!rounded-[0.12em] shadow-[var(--lip-yellow)] !pb-[0.16em]"
                />
              </span>
            </h1>
          </BlurFade>
          <BlurFade delay={0.2}>
            <p className="mt-7 max-w-[32rem] text-lg leading-7 text-pretty text-muted-foreground">
              Scan the QR on your table and play a quick game alone, against a friend or with the whole
              table. Good runs earn <span className="font-semibold text-ink">studs</span> that the cafe swaps
              for real treats.
            </p>
          </BlurFade>
          <BlurFade delay={0.28}>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href={signupHref} className="tf-btn tf-btn--lg tf-btn--studs">
                <Studs />
                Bring Tiffin to your cafe
              </Link>
              <a href="#games" className="tf-btn tf-btn--ghost tf-btn--lg">
                See the games
              </a>
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {["No app to install", "Free to play", "Rounds under 3 minutes"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="size-4 text-positive" strokeWidth={2} aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </BlurFade>
        </div>

        <BlurFade delay={0.25} className="relative mx-auto flex w-full max-w-[340px] justify-center">
          <div
            className="absolute -inset-x-16 -inset-y-10 -z-10 rounded-full bg-[radial-gradient(closest-side,var(--tint-blue),transparent)] opacity-90"
            aria-hidden
          />
          <div className="tf-bob pointer-events-none absolute -bottom-10 -left-28 -z-10 hidden w-64 sm:block [--tilt:-2deg]" aria-hidden>
            <BrickScene
              camera={{ yaw: 28 }}
              bricks={[
                { w: 4, d: 2, tone: "coral" },
                { w: 2, d: 2, tone: "yellow", y: 1.2, x: -1 },
              ]}
            />
          </div>
          <div className="tf-bob pointer-events-none absolute -top-6 -right-20 -z-10 hidden w-40 [animation-delay:-2.5s] sm:block [--tilt:6deg]" aria-hidden>
            <Brick3D tone="blue" w={3} d={2} yaw={-36} />
          </div>
          <div className="tf-bob pointer-events-none absolute top-1/2 -right-28 -z-10 hidden w-20 [animation-delay:-4s] lg:block [--tilt:-8deg]" aria-hidden>
            <Brick3D tone="ice" w={2} d={1} yaw={20} />
          </div>
          <Phone className="w-[264px] sm:w-[316px]">
            <BrickStack />
          </Phone>
          <div className="tf-float absolute top-40 -left-6 hidden rounded-[12px] bg-surface/90 px-3.5 py-2.5 shadow-[0_14px_34px_-16px_rgba(46,49,66,0.45)] ring-1 ring-line backdrop-blur sm:block lg:-left-20">
            <p className="text-[13px] text-muted-foreground">New best</p>
            <p className="flex items-center gap-1.5 text-[15px] font-semibold">
              <i className="tf-stud" aria-hidden /> +15 studs
            </p>
          </div>
          <div className="tf-float tf-float--late absolute -right-12 bottom-24 hidden rounded-[12px] bg-surface/90 p-3 shadow-[0_14px_34px_-16px_rgba(46,49,66,0.45)] ring-1 ring-line backdrop-blur sm:block lg:-right-28">
            <p className="mb-2 text-[13px] text-muted-foreground">Join table</p>
            <div className="flex gap-1.5 font-mono text-lg font-semibold">
              {"BUNS".split("").map((c) => (
                <span key={c} className="grid h-9 w-8 place-items-center rounded-[5px] bg-sunken shadow-[inset_0_-2px_0_0_var(--line)]">
                  {c}
                </span>
              ))}
            </div>
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function GameStrip() {
  return (
    <div className="relative mx-auto max-w-6xl px-5 pt-6 pb-4">
      <p className="text-center text-[13px] font-medium text-muted-foreground">On the menu at launch</p>
      <Marquee className="tf-fade-x mt-3 [--duration:38s] [--gap:0.75rem]" pauseOnHover>
        {games.map((g) => (
          <Link
            key={g.name}
            href={`/play/${g.id}`}
            className="inline-flex items-center gap-2 rounded-full bg-surface/70 py-1.5 pr-3.5 pl-2 text-sm font-medium ring-1 ring-line transition-colors hover:bg-surface"
          >
            <Brick3D tone={modeTone[g.mode]} w={1} d={1} scale={14} className="h-[18px] w-auto" />
            {g.name}
          </Link>
        ))}
      </Marquee>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const steps = [
  {
    n: "01",
    title: "Scan the table QR",
    body: "The phone camera opens Tiffin in the browser. Play as a guest, and sign up only to keep your studs.",
    art: (
      <div className="relative flex items-center gap-4 rounded-[10px] bg-surface p-4 shadow-[0_10px_30px_-18px_rgba(46,49,66,0.4)] ring-1 ring-line">
        <TableQr value={site.demoTableUrl} size={92} />
        <div>
          <Mark className="size-6" />
          <p className="mt-2 text-sm font-semibold">Table 7</p>
          <p className="text-[13px] text-muted-foreground">Scan to play</p>
        </div>
      </div>
    ),
  },
  {
    n: "02",
    title: "Play while you wait",
    body: "Rounds last one to three minutes. Go solo, take on the person opposite, or put the whole table in one room.",
    art: (
      <div className="grid w-full max-w-[240px] gap-2">
        {(
          [
            ["Solo", "blue", "Beat your best"],
            ["Duo", "coral", "One phone, two thumbs"],
            ["Table", "yellow", "Everyone joins BUNS"],
          ] as const
        ).map(([m, t, s]) => (
          <div key={m} className="flex items-center gap-3 rounded-[8px] bg-surface px-3 py-2 ring-1 ring-line">
            <Brick3D tone={t} w={2} d={2} scale={12} className="h-7 w-auto flex-none" />
            <span className="text-sm font-semibold">{m}</span>
            <span className="ml-auto truncate text-[12px] text-muted-foreground">{s}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    n: "03",
    title: "Swap studs for treats",
    body: "Runs, new bests and repeat visits earn studs at that cafe. Staff confirm the treat with a 4-digit code.",
    art: (
      <div className="text-center">
        <div className="flex justify-center gap-2 font-mono text-2xl font-semibold">
          {"4821".split("").map((c) => (
            <span key={c} className="grid h-[52px] w-[44px] place-items-center rounded-[5px] bg-surface shadow-[inset_0_-3px_0_0_var(--line)] ring-1 ring-line">
              {c}
            </span>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-muted-foreground">Free cold coffee · show to staff</p>
      </div>
    ),
  },
];

function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-24 mx-auto max-w-6xl px-5 pt-28 pb-10 md:pt-36">
      <SectionHead
        eyebrow="How it works"
        icon={ScanLine}
        tone="blue"
        title="Scan. Play. Snack."
        body="Nothing to download and nothing to sign before the first game. The whole thing fits inside the wait for a coffee."
      />
      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {steps.map((s, i) => (
          <BlurFade key={s.n} inView delay={0.06 * i}>
            <GlowCard className="h-full" inner="flex flex-col">
              <div className="grid h-48 place-items-center bg-[linear-gradient(180deg,var(--ground),transparent)] px-6">
                {s.art}
              </div>
              <div className="px-6 pt-2 pb-6">
                <span className="font-mono text-xs text-muted-foreground">{s.n}</span>
                <h3 className="type-h3 mt-1.5">{s.title}</h3>
                <p className="mt-2 leading-6 text-muted-foreground">{s.body}</p>
              </div>
            </GlowCard>
          </BlurFade>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function GameCard({ g }: { g: Game }) {
  return (
    <Link
      href={`/play/${g.id}`}
      aria-label={`Play ${g.name}`}
      className="block w-[300px] rounded-[12px] bg-surface p-5 shadow-[0_10px_30px_-20px_rgba(46,49,66,0.35)] ring-1 ring-line transition-transform duration-200 hover:-translate-y-1"
    >
      <div className="flex items-center justify-between">
<Brick3D tone={modeTone[g.mode]} w={2} d={2} scale={18} yaw={g.mode === "duo" ? 24 : -24} className="h-12 w-auto" />
        <span className={`tf-chip tf-chip--${g.mode}`}>{g.mode}</span>
      </div>
      <h3 className="type-h3 mt-5">{g.name}</h3>
      <p className="mt-1.5 text-[15px] leading-6 text-muted-foreground">{g.blurb}</p>
      <p className="mt-4 text-[13px] font-medium text-muted-foreground">{g.players}</p>
    </Link>
  );
}

function Games() {
  const half = Math.ceil(games.length / 2);
  return (
    <section id="games" className="relative scroll-mt-24 pt-28 pb-10 md:pt-36">
      <div className="mx-auto max-w-6xl px-5">
        <SectionHead
          eyebrow="Games"
        icon={Gamepad2}
        tone="coral"
          title="Ten games on the menu. All one-thumb, all quick."
          body="Short score-chasers for one, head-to-heads for two, and party games for the whole table."
        />
      </div>
      <BlurFade inView className="mt-12 grid gap-1">
        <Marquee pauseOnHover className="tf-fade-x py-3 [--duration:60s] [--gap:1.25rem]">
          {games.slice(0, half).map((g) => (
            <GameCard key={g.name} g={g} />
          ))}
        </Marquee>
        <Marquee reverse pauseOnHover className="tf-fade-x py-3 [--duration:60s] [--gap:1.25rem]">
          {games.slice(half).map((g) => (
            <GameCard key={g.name} g={g} />
          ))}
        </Marquee>
      </BlurFade>
      <div className="mx-auto mt-10 max-w-6xl px-5">
        <BlurFade inView>
          <div className="flex flex-col items-start justify-between gap-6 rounded-[14px] bg-[linear-gradient(110deg,var(--tint-yellow),transparent_75%)] p-6 ring-1 ring-line md:flex-row md:items-center md:p-8">
            <div className="max-w-xl">
              <span className="tf-chip tf-chip--group">Table Cup</span>
              <h3 className="type-h2 mt-3 text-balance">Everyone plays the same three games. Top total takes the cup.</h3>
              <p className="mt-2 text-muted-foreground">Join with the code on the host&apos;s screen. No accounts needed to play along.</p>
            </div>
            <div className="tf-code" aria-label="Room code BUNS">
              {"BUNS".split("").map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

const board = [
  { rank: 1, name: "Meera", score: 1284 },
  { rank: 2, name: "Kabir", score: 1102 },
  { rank: 3, name: "You", score: 968, you: true },
];

function Rewards() {
  return (
    <section id="rewards" className="relative scroll-mt-24 mx-auto max-w-6xl px-5 pt-28 pb-10 md:pt-36">
      <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-[1fr_1.05fr] [&>*]:min-w-0">
        <div>
          <SectionHead
            eyebrow="Rewards"
        icon={Gift}
        tone="yellow"
            title="Come back, stack up."
            body="Everyone earns something on every run, not just whoever tops the board."
          />
          <BlurFade inView delay={0.08}>
            <dl className="mt-10 grid gap-6">
              {(
                [
                  ["Studs for every run", "More for a new best. Studs are earned at one cafe and spent there.", "yellow"],
                  ["Weekly streaks", "Visit once a week to grow your stack. Two freezes cover a busy week.", "coral"],
                  ["Regular, Local, Legend", "Tiers at 3, 10 and 25 visits unlock bigger treats.", "blue"],
                ] as const
              ).map(([t, b, tone]) => (
                <div key={t} className="flex gap-4">
                  <Brick3D tone={tone} w={1} d={1} scale={17} className="mt-0.5 h-6 w-auto flex-none" />
                  <div>
                    <dt className="font-semibold">{t}</dt>
                    <dd className="mt-0.5 text-muted-foreground">{b}</dd>
                  </div>
                </div>
              ))}
            </dl>
            <p className="mt-10 text-sm text-muted-foreground">Studs can&apos;t be bought, sold or cashed out. Play is always free.</p>
          </BlurFade>
        </div>

        <BlurFade inView delay={0.1} className="relative sm:pb-12 lg:pb-0">
          <GlowCard inner="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Tonight at your cafe</p>
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-positive">
                <span className="size-1.5 animate-pulse rounded-full bg-positive" aria-hidden />
                Live
              </span>
            </div>
            <div className="relative mt-4 h-[372px] overflow-hidden">
              <ActivityFeed />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-surface to-transparent" />
            </div>
          </GlowCard>
          <div className="relative mt-4 w-full rounded-[12px] bg-surface/95 p-2 shadow-[0_20px_40px_-20px_rgba(46,49,66,0.5)] ring-1 ring-line backdrop-blur sm:absolute sm:bottom-0 sm:-left-10 sm:mt-0 sm:w-[250px] lg:-bottom-10">
            <p className="type-label px-3 pt-1.5 pb-1 text-muted-foreground">Sky Stack · today</p>
            {board.map((r) => (
              <div key={r.rank} className={cn("tf-board__row", r.you && "is-you")}>
                <span className={r.rank === 1 ? "tf-board__rank tf-board__rank--1" : "tf-board__rank"}>{r.rank}</span>
                <span className="font-semibold">{r.name}</span>
                <NumberTicker value={r.score} className="font-semibold tracking-normal text-ink dark:text-ink" />
              </div>
            ))}
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Toggle({ on }: { on: boolean }) {
  return (
    <span className={cn("relative h-5 w-9 flex-none rounded-full", on ? "bg-action" : "bg-sunken ring-1 ring-line")} aria-hidden>
      <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow-sm", on ? "left-[18px]" : "left-0.5")} />
    </span>
  );
}

function ForCafes() {
  const week = [42, 58, 51, 66, 88, 97, 74];
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  return (
    <section id="cafes" className="relative scroll-mt-24 mx-auto max-w-6xl px-5 pt-36 pb-10 md:pt-44">
      <SectionHead
        eyebrow="For cafes and restaurants"
        icon={Coffee}
        tone="blue"
        title="Ten minutes to set up. No hardware."
        body="Sign up, pick your treats and print a QR card for each table. Guests do the rest, and come back next week."
      />

      <div className="mt-14 grid gap-5 lg:grid-cols-3">
        <BlurFade inView className="lg:col-span-2">
          <GlowCard className="h-full" inner="grid gap-8 p-6 md:grid-cols-[1fr_1.1fr] md:p-8">
            <div>
              <SlidersHorizontal className="size-5 text-blue-deep" strokeWidth={1.75} aria-hidden />
              <h3 className="type-h3 mt-4">You set the rules</h3>
              <p className="mt-2 leading-6 text-muted-foreground">
                Which games are on, studs per run, the treats on offer and a daily cap, so rewards never run away from
                you. Change any of it, any time.
              </p>
            </div>
            <div className="grid content-start gap-2 rounded-[10px] bg-ground/60 p-3 ring-1 ring-line">
              {(
                [
                  ["Sky Stack", true],
                  ["Ludo", true],
                  ["Snakes & Ladders", false],
                ] as const
              ).map(([label, on]) => (
                <div key={label} className="flex items-center justify-between rounded-[7px] bg-surface px-3 py-2.5 text-sm ring-1 ring-line">
                  <span className="font-medium">{label}</span>
                  <Toggle on={on} />
                </div>
              ))}
              <div className="mt-1 grid grid-cols-2 gap-2">
                <div className="rounded-[7px] bg-surface px-3 py-2.5 ring-1 ring-line">
                  <p className="text-[12px] text-muted-foreground">Free cold coffee</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                    <i className="tf-stud" aria-hidden /> 120
                  </p>
                </div>
                <div className="rounded-[7px] bg-surface px-3 py-2.5 ring-1 ring-line">
                  <p className="text-[12px] text-muted-foreground">Daily cap</p>
                  <p className="tf-num mt-0.5 text-sm font-semibold">40 treats</p>
                </div>
              </div>
            </div>
          </GlowCard>
        </BlurFade>

        <BlurFade inView delay={0.06}>
          <GlowCard className="h-full" inner="flex flex-col p-6 md:p-8">
            <ShieldCheck className="size-5 text-coral-deep" strokeWidth={1.75} aria-hidden />
            <h3 className="type-h3 mt-4">Staff confirm in a second</h3>
            <p className="mt-2 leading-6 text-muted-foreground">A guest shows a 4-digit code. Staff check it and hand over the treat.</p>
            <div className="mt-auto flex items-center gap-3 pt-6">
              <div className="flex gap-1.5 font-mono text-lg font-semibold">
                {"4821".split("").map((c) => (
                  <span key={c} className="grid h-10 w-8 place-items-center rounded-[5px] bg-sunken shadow-[inset_0_-2px_0_0_var(--line)]">
                    {c}
                  </span>
                ))}
              </div>
              <span className="tf-btn tf-btn--sm ml-auto">Confirm</span>
            </div>
          </GlowCard>
        </BlurFade>

        <BlurFade inView delay={0.04}>
          <GlowCard className="h-full" inner="flex flex-col p-6 md:p-8">
            <Activity className="size-5 text-yellow-deep" strokeWidth={1.75} aria-hidden />
            <h3 className="type-h3 mt-4">See what&apos;s working</h3>
            <p className="mt-2 leading-6 text-muted-foreground">Visits, plays, regulars and treats redeemed, week by week.</p>
            <div className="mt-auto pt-6">
              <div className="flex items-end justify-between gap-1.5" aria-hidden>
                {week.map((v, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className={cn("w-full rounded-[4px]", i === 5 ? brick.blue : "bg-sunken")} style={{ height: `${v * 0.8}px` }} />
                    <span className="text-[11px] text-muted-foreground">{days[i]}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[12px] text-muted-foreground">Visits in an example week</p>
            </div>
          </GlowCard>
        </BlurFade>

        <BlurFade inView delay={0.08}>
          <GlowCard className="h-full" inner="flex flex-col p-6 md:p-8">
            <Check className="size-5 text-positive" strokeWidth={1.75} aria-hidden />
            <h3 className="type-h3 mt-4">Fair play built in</h3>
            <p className="mt-2 leading-6 text-muted-foreground">
              Scores are checked on our servers and studs are capped per visit, so nobody games their way to free coffee.
            </p>
            <div className="mt-auto grid gap-1.5 pt-6 font-mono text-[12px]">
              {(
                [
                  ["Run replayed", "ok"],
                  ["Seed matches", "ok"],
                  ["Visit cap", "35 / 40"],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between rounded-[6px] bg-sunken/70 px-3 py-1.5">
                  <span className="text-muted-foreground">{k}</span>
                  <span className={v === "ok" ? "text-positive" : "text-ink"}>{v}</span>
                </div>
              ))}
            </div>
          </GlowCard>
        </BlurFade>

        <BlurFade inView delay={0.12}>
          <div className="relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-[14px] bg-action p-6 text-white md:p-8">
            <div
              className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)]"
              aria-hidden
            />
            <div className="relative">
              <p className="text-sm font-medium text-white/75">Pilot · early 2027</p>
              <h3 className="mt-2 text-[22px] leading-7 font-semibold tracking-[-0.02em] text-balance">
                We&apos;re starting with a handful of cafes. Want a spot?
              </h3>
            </div>
            <Link href={signupHref} className="tf-btn tf-btn--yellow relative self-start">
              Join the pilot
            </Link>
          </div>
        </BlurFade>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function ClosingCta() {
  return (
    <section className="relative mx-auto max-w-5xl px-5 pt-24 pb-16 md:pt-28">
      <BlurFade inView>
        <div className="relative overflow-hidden rounded-[20px] bg-surface/70 px-6 py-10 text-center ring-1 ring-line md:py-12">
          <DotPattern
            width={20}
            height={20}
            cr={1}
            className="text-ink/[0.12] [mask-image:radial-gradient(ellipse_60%_70%_at_50%_50%,black,transparent_80%)]"
          />
          <div
            className="pointer-events-none absolute -bottom-40 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--tint-coral),transparent)]"
            aria-hidden
          />
          <div className="relative">
            <BrickScene
              className="mx-auto h-16 w-auto"
              camera={{ scale: 22 }}
              bricks={[
                { w: 4, d: 2, tone: "coral" },
                { w: 4, d: 2, tone: "yellow", y: 1.2 },
                { w: 4, d: 2, tone: "blue", y: 2.4 },
              ]}
            />
            <h2 className="type-h1 mx-auto mt-5 max-w-2xl text-balance">Turn the wait into the best bit.</h2>
            <p className="mx-auto mt-3 max-w-md text-base leading-6 text-muted-foreground">
              Free for guests, always. Setting up your cafe takes ten minutes.
            </p>
            <div className="mt-6 flex flex-col items-center gap-3">
              <BrickButton3D href={signupHref} label="Bring Tiffin to your cafe" className="w-[min(100%,360px)]" />
              <Link href={playHref} className="text-sm font-medium text-muted-foreground underline-offset-4 hover:text-ink hover:underline">
                or play a round first
              </Link>
            </div>
          </div>
        </div>
      </BlurFade>
    </section>
  );
}

function Footer() {
  return (
    <footer className="relative mx-auto w-full max-w-6xl px-5 pb-10">
      <div className="h-px bg-[linear-gradient(90deg,transparent,var(--line),transparent)]" aria-hidden />
      <div className="flex flex-col gap-8 py-10 md:flex-row md:items-start md:justify-between">
        <div className="grid gap-3">
          <span className="text-[24px]">
            <Logo />
          </span>
          <p className="max-w-xs text-sm text-muted-foreground">{site.tagline} Games and rewards for cafe and restaurant tables.</p>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm">
          <a className="text-muted-foreground hover:text-ink" href="#how">How it works</a>
          <a className="text-muted-foreground hover:text-ink" href="#cafes">For cafes</a>
          <a className="text-muted-foreground hover:text-ink" href="#games">Games</a>
          <Link className="text-muted-foreground hover:text-ink" href={playHref}>Play now</Link>
          <Link className="text-muted-foreground hover:text-ink" href={signupHref}>Cafe sign-up</Link>
          <Link className="text-muted-foreground hover:text-ink" href="/console/login">Cafe console</Link>
          <a className="text-muted-foreground hover:text-ink" href="#rewards">Rewards</a>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
        <span>© 2026 Tiffin</span>
        <span>Free to play. Studs have no cash value.</span>
      </div>
    </footer>
  );
}

/** Soft colour fields that sit across section boundaries, so the page reads as one surface. */
function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute -top-40 -right-40 h-[620px] w-[620px] rounded-full bg-[radial-gradient(closest-side,var(--tint-yellow),transparent)] opacity-80" />
      <div className="absolute top-[1500px] -left-60 h-[760px] w-[760px] rounded-full bg-[radial-gradient(closest-side,var(--tint-blue),transparent)] opacity-70" />
      <div className="absolute top-[2700px] -right-72 h-[760px] w-[760px] rounded-full bg-[radial-gradient(closest-side,var(--tint-coral),transparent)] opacity-60" />
      <div className="absolute top-[3900px] -left-56 h-[700px] w-[700px] rounded-full bg-[radial-gradient(closest-side,var(--tint-yellow),transparent)] opacity-70" />
    </div>
  );
}

export default function Home() {
  return (
    <div className="relative isolate flex-1 overflow-x-clip">
      <Backdrop />
      <Nav />
      <main>
        <Hero />
        <GameStrip />
        <HowItWorks />
        <Games />
        <Rewards />
        <ForCafes />
        <ClosingCta />
      </main>
      <Footer />
    </div>
  );
}
