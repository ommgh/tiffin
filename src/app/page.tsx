import { BrickStack } from "@/components/brick-stack";
import { Logo, Mark } from "@/components/logo";
import { games, modeArt } from "@/lib/games";
import { site } from "@/lib/site";

const pilotHref = `mailto:${site.contactEmail}?subject=${encodeURIComponent("Tiffin for my cafe")}`;

function Studs() {
  return (
    <span className="tf-studrow" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <span className="tf-eyebrow">{children}</span>;
}

/* ------------------------------------------------------------------ */

function Nav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-ground/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <a href="#top" className="text-[26px]" aria-label="Tiffin home">
          <Logo />
        </a>
        <div className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
          <a className="hover:text-ink" href="#how">How it works</a>
          <a className="hover:text-ink" href="#games">Games</a>
          <a className="hover:text-ink" href="#rewards">Rewards</a>
          <a className="hover:text-ink" href="#cafes">For cafes</a>
        </div>
        <a href="#cafes" className="tf-btn tf-btn--sm">
          Get Tiffin
        </a>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="top" className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-20 md:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
      <div>
        <Eyebrow>Table games for cafes</Eyebrow>
        <h1 className="type-display mt-6">
          Small games
          <br />
          between bites.
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-7 text-muted">
          Scan the QR on your table and play a quick game alone, against a friend or with the whole
          table. Good runs earn <strong className="font-semibold text-ink">studs</strong> that the
          cafe swaps for real treats.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-4">
          <a href="#cafes" className="tf-btn tf-btn--lg tf-btn--studs">
            <Studs />
            Bring Tiffin to your cafe
          </a>
          <a href="#games" className="tf-btn tf-btn--ghost tf-btn--lg">
            See the games
          </a>
        </div>
        <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <li className="flex items-center gap-2"><Dot tone="blue" />No app to install</li>
          <li className="flex items-center gap-2"><Dot tone="yellow" />Free to play</li>
          <li className="flex items-center gap-2"><Dot tone="coral" />Rounds under 3 minutes</li>
        </ul>
      </div>

      <div className="relative">
        <BrickStack />
        <p className="mt-3 text-center text-xs text-muted">Go on, it&apos;s a real game. Your food isn&apos;t here yet.</p>
      </div>
    </section>
  );
}

function Dot({ tone }: { tone: "blue" | "yellow" | "coral" }) {
  const map = { blue: "bg-blue", yellow: "bg-yellow", coral: "bg-coral" } as const;
  return <span className={`inline-block size-2.5 rounded-[2px] ${map[tone]}`} aria-hidden />;
}

/* ------------------------------------------------------------------ */

const steps = [
  {
    n: "1",
    tone: "blue",
    title: "Scan the table QR",
    body: "Your phone's camera opens Tiffin in the browser. Play as a guest right away and sign up only when you want to keep your studs.",
  },
  {
    n: "2",
    tone: "yellow",
    title: "Play while you wait",
    body: "Rounds last one to three minutes. Go solo, take on the person opposite, or put the whole table in one room with a 4-letter code.",
  },
  {
    n: "3",
    tone: "coral",
    title: "Swap studs for treats",
    body: "Runs, new bests and repeat visits earn studs at that cafe. Spend them on a cookie, a coffee or a side, confirmed by staff with a code.",
  },
] as const;

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 py-20 md:py-28">
        <Eyebrow>How it works</Eyebrow>
        <h2 className="type-h1 mt-5 text-balance max-w-2xl">Scan. Play. Snack.</h2>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="rounded-[var(--radius-md)] bg-ground p-6">
              <span
                className={`relative mt-2 inline-grid size-12 place-items-center rounded-[var(--radius-xs)] text-xl font-bold text-[#141519] tf-num ${
                  s.tone === "blue"
                    ? "bg-blue shadow-[inset_0_-4px_0_0_var(--brick-blue-deep)]"
                    : s.tone === "yellow"
                      ? "bg-yellow shadow-[inset_0_-4px_0_0_var(--brick-yellow-deep)]"
                      : "bg-coral shadow-[inset_0_-4px_0_0_var(--brick-coral-deep)]"
                }`}
              >
                <span
                  aria-hidden
                  className={`absolute -top-1.5 left-1/2 h-2 w-4 -translate-x-1/2 rounded-t-[3px] ${
                    s.tone === "blue" ? "bg-blue" : s.tone === "yellow" ? "bg-yellow" : "bg-coral"
                  }`}
                />
                {s.n}
              </span>
              <h3 className="type-h3 mt-6">{s.title}</h3>
              <p className="mt-2 leading-6 text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

/** Three white bricks stacked on the right of a game tile, offset per game. */
function TileBricks({ seed }: { seed: number }) {
  const widths = [
    [44, 64, 52],
    [60, 40, 72],
    [36, 56, 44],
  ][seed % 3];
  return (
    <span className="absolute right-4 bottom-[6px] flex flex-col items-end gap-[3px]" aria-hidden>
      {widths.map((w, k) => (
        <i
          key={k}
          className="block h-[14px] rounded-[3px] bg-white/35 shadow-[inset_0_-3px_0_0_rgba(0,0,0,0.10)]"
          style={{ width: w, marginRight: k === 1 ? (seed % 2 ? 10 : -6) : 0 }}
        />
      ))}
    </span>
  );
}

function Games() {
  return (
    <section id="games" className="scroll-mt-20 mx-auto max-w-6xl px-5 py-20 md:py-28">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <Eyebrow>Games</Eyebrow>
          <h2 className="type-h1 mt-5 text-balance max-w-2xl">Nine games to start. All one-thumb, all quick.</h2>
        </div>
        <div className="flex gap-2">
          <span className="tf-chip tf-chip--solo">Solo</span>
          <span className="tf-chip tf-chip--duo">Duo</span>
          <span className="tf-chip tf-chip--group">Group</span>
        </div>
      </div>

      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {games.map((g, i) => (
          <li key={g.name} className="tf-tile">
            <div className={`tf-tile__art tf-tile__art--${modeArt[g.mode]}`}>
              <span className="tf-tile__studs" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <TileBricks seed={i} />
            </div>
            <div className="grid gap-2 p-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="type-h3">{g.name}</h3>
                <span className={`tf-chip tf-chip--${g.mode}`}>{g.mode}</span>
              </div>
              <p className="leading-6 text-muted">{g.blurb}</p>
              <p className="text-sm text-muted">{g.players}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid items-center gap-6 rounded-[var(--radius-md)] bg-tint-yellow p-6 md:grid-cols-[1fr_auto] md:p-8">
        <div>
          <span className="tf-chip tf-chip--group">Table Cup</span>
          <h3 className="type-h2 mt-3">Everyone plays the same three games. Top total takes the cup.</h3>
          <p className="mt-2 text-muted">Join with the room code on the host&apos;s screen. No accounts needed to play along.</p>
        </div>
        <div className="tf-code" aria-label="Room code BUNS">
          <span>B</span>
          <span>U</span>
          <span>N</span>
          <span>S</span>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const board = [
  { rank: 1, name: "Meera", score: "1,284" },
  { rank: 2, name: "Kabir", score: "1,102" },
  { rank: 3, name: "You", score: "968", you: true },
  { rank: 4, name: "Arjun", score: "911" },
];

function Rewards() {
  return (
    <section id="rewards" className="scroll-mt-20 border-y border-line bg-surface">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 md:py-28 lg:grid-cols-2">
        <div>
          <Eyebrow>Rewards</Eyebrow>
          <h2 className="type-h1 mt-5 text-balance">Come back, stack up.</h2>
          <p className="mt-5 max-w-md text-lg leading-7 text-muted">
            Everyone earns something, not just the person at the top of the board.
          </p>
          <ul className="mt-8 grid gap-4">
            {[
              ["Studs for every run", "More for a new best. Studs are earned at one cafe and spent there."],
              ["Weekly streaks", "Visit once a week to grow your stack. Two freezes cover a busy week."],
              ["Regular, Local, Legend", "Tiers at 3, 10 and 25 visits unlock bigger treats."],
            ].map(([t, b]) => (
              <li key={t} className="flex gap-4">
                <span className="tf-stud mt-1.5" aria-hidden />
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-muted">{b}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-muted">Studs can&apos;t be bought, sold or cashed out. Play is always free.</p>
        </div>

        <div className="relative grid gap-5 sm:grid-cols-2">
          <div className="tf-card grid gap-3 p-5 sm:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">Free cold coffee</p>
              <span className="tf-studs">
                <i className="tf-stud" aria-hidden />
                <span className="tf-num">120</span>
              </span>
            </div>
            <div className="tf-progress" aria-hidden>
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} className={i < 7 ? "is-on" : ""} />
              ))}
            </div>
            <p className="text-sm text-muted">36 studs to go. About two more visits.</p>
          </div>

          <div className="tf-card flex items-end gap-5 p-5">
            <div className="flex w-16 flex-col-reverse gap-1" aria-hidden>
              <i className="tf-streak__tier is-on" />
              <i className="tf-streak__tier is-on" />
              <i className="tf-streak__tier is-on" />
              <i className="tf-streak__tier is-frozen" />
              <i className="tf-streak__tier is-on" />
              <i className="tf-streak__tier" />
            </div>
            <div>
              <p className="tf-num text-[28px] leading-8 font-semibold tracking-[-0.02em]">5 weeks</p>
              <p className="text-sm text-muted">1 freeze used</p>
            </div>
          </div>

          <div className="tf-card p-2">
            <p className="type-label px-3 pt-2 pb-1 text-muted">Tonight · Brick Stack</p>
            {board.map((r) => (
              <div key={r.rank} className={`tf-board__row ${r.you ? "is-you" : ""}`}>
                <span className={r.rank === 1 ? "tf-board__rank tf-board__rank--1" : "tf-board__rank"}>{r.rank}</span>
                <span className="font-semibold">{r.name}</span>
                <span className="tf-num font-semibold">{r.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function ForCafes() {
  return (
    <section id="cafes" className="scroll-mt-20 mx-auto max-w-6xl px-5 py-20 md:py-28">
      <div className="grid gap-14 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <Eyebrow>For cafes and restaurants</Eyebrow>
          <h2 className="type-h1 mt-5 text-balance">Ten minutes to set up. No hardware.</h2>
          <p className="mt-5 max-w-md text-lg leading-7 text-muted">
            Give guests something better to do than wait, and a reason to come back next week.
          </p>
          <ol className="mt-10 grid gap-6">
            {[
              ["Sign up your venue", "Add your name, hours and how many tables you have."],
              ["Pick your rewards", "Choose the treats, what each costs in studs and a daily cap, so rewards never run away from you."],
              ["Print the table cards", "Download a QR card for every table. Guests scan and play."],
            ].map(([t, b], i) => (
              <li key={t} className="flex gap-4">
                <span className="tf-num inline-grid size-8 flex-none place-items-center rounded-[var(--radius-xs)] bg-sunken text-sm font-semibold">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold">{t}</p>
                  <p className="text-muted">{b}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="grid content-start gap-5 sm:grid-cols-2">
          {[
            ["You set the rules", "Which games are on, studs per run, rewards and limits. Change them any time."],
            ["Staff confirm in a second", "A guest shows a 4-digit code. Staff check it and hand over the treat."],
            ["See what's working", "Visits, plays, regulars and rewards redeemed, week by week."],
            ["Fair play built in", "Scores are checked on our servers, and studs are capped per visit."],
          ].map(([t, b], i) => (
            <div key={t} className="tf-card p-5">
              <Dot tone={(["blue", "yellow", "coral", "blue"] as const)[i]} />
              <p className="type-h3 mt-4">{t}</p>
              <p className="mt-2 leading-6 text-muted">{b}</p>
            </div>
          ))}
          <div className="flex flex-col justify-between gap-5 rounded-[var(--radius-md)] bg-tint-blue p-6 sm:col-span-2 sm:flex-row sm:items-center">
            <div>
              <p className="type-h3">The pilot opens in early 2027.</p>
              <p className="mt-1 text-muted">We&apos;re starting with a handful of cafes. Want a spot?</p>
            </div>
            <a href={pilotHref} className="tf-btn tf-btn--studs flex-none">
              <Studs />
              Join the pilot
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

/** A dome of studs, after the globe in the reference brand's closing section. */
function StudDome() {
  const cols = 31;
  const rows = 11;
  const gap = 28;
  const r = 9;
  const w = cols * gap;
  const h = rows * gap;
  const cx = w / 2;
  const dots: { x: number; y: number; fill: string }[] = [];
  const palette = ["var(--brick-blue)", "var(--brick-yellow)", "var(--brick-coral)"];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * gap + gap / 2;
      const y = row * gap + gap / 2;
      const dx = (x - cx) / (w / 2);
      const dy = (h - y) / h;
      if (dx * dx + dy * dy > 1) continue;
      const k = (Math.imul(row * 97 + col * 31 + 7, 2654435761) >>> 0) % 19;
      const fill = k < 3 ? palette[k] : "var(--surface-sunken)";
      dots.push({ x, y, fill });
    }
  }
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mx-auto block w-full max-w-3xl" aria-hidden>
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={r} fill={d.fill} />
      ))}
    </svg>
  );
}

function ClosingCta() {
  return (
    <section className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-5 pt-20 text-center md:pt-28">
        <Eyebrow>Your table is waiting</Eyebrow>
        <h2 className="type-display mx-auto mt-6 max-w-4xl text-balance">Turn the wait into the best bit.</h2>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-7 text-muted">
          Free for guests, always. Setting up your cafe takes ten minutes.
        </p>
        <div className="mt-10 flex justify-center">
          <a href={pilotHref} className="tf-btn tf-btn--lg tf-btn--studs">
            <Studs />
            Bring Tiffin to your cafe
          </a>
        </div>
        <div className="mt-16">
          <StudDome />
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-ground">
      <div className="tf-rail" aria-hidden />
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between">
        <div className="grid gap-3">
          <span className="text-[28px]">
            <Logo />
          </span>
          <p className="max-w-xs text-sm text-muted">{site.tagline} Games and rewards for cafe and restaurant tables.</p>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm">
          <a className="text-muted hover:text-ink" href="#how">How it works</a>
          <a className="text-muted hover:text-ink" href="#cafes">For cafes</a>
          <a className="text-muted hover:text-ink" href="#games">Games</a>
          <a className="text-muted hover:text-ink" href={pilotHref}>Contact</a>
          <a className="text-muted hover:text-ink" href="#rewards">Rewards</a>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-6 text-xs text-muted">
        <span className="flex items-center gap-2">
          <Mark className="size-4" />© 2026 Tiffin
        </span>
        <span>Free to play. Studs have no cash value.</span>
      </div>
    </footer>
  );
}

export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <Games />
        <Rewards />
        <ForCafes />
        <ClosingCta />
      </main>
      <Footer />
    </>
  );
}
