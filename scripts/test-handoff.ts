/*
  Moving a guest to another phone, and deleting an account, end to end: real guest sessions against a
  running dev server, with the database open on the side to set things up and look underneath.
  Run (local database only, same DATABASE_URL and BETTER_AUTH_SECRET as the server):
    pnpm tsx --tsconfig tsconfig.json scripts/test-handoff.ts
*/
import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";

import type { ServerPlayerState } from "../src/lib/play/api-types";
import { HANDOFF_MS, makeHandoff } from "../src/server/core/account";
import { mergeGuest } from "../src/server/core/players";
import { makeDb, schema } from "../src/server/db";

const BASE = process.env.TEST_URL ?? "http://localhost:3000";
const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url) || !/^http:\/\/localhost[:/]/.test(BASE)) throw new Error("Only runs against a local server and database.");
const { db, pool } = makeDb(url);

const HOME = "copper-kettle";
const OTHER = "test-handoff-cafe";
const made: string[] = [];
let failed = 0;
function check(what: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${ok ? "" : `: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
}

/** One browser: a cookie jar and the calls the apps make. */
class Phone {
  jar = new Map<string, string>();
  id = "";
  async send(path: string, body?: unknown) {
    const res = await fetch(BASE + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { origin: BASE, "content-type": "application/json", cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ") },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) {
      const [, k, v] = /^([^=]+)=([^;]*)/.exec(c)!;
      if (!v || /max-age=0/i.test(c)) this.jar.delete(k);
      else this.jar.set(k, v);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, data: (await res.json().catch(() => null)) as any };
  }
  private signedIn(r: { status: number; data: { user: { id: string } } }) {
    if (r.status !== 200) throw new Error(`sign-in failed: ${JSON.stringify(r)}`);
    this.id = r.data.user.id;
    made.push(this.id);
    return this;
  }
  guest = async () => this.signedIn(await this.send("/api/auth/sign-in/anonymous", {}));
  account = async () => this.signedIn(await this.send("/api/auth/sign-up/email", { email: `${randomUUID()}@test.invalid`, password: "test-password", name: "" }));
  state = async () => (await this.send("/api/play/state")).data as ServerPlayerState;
  async scan(code = "CK07") {
    const r = await this.send("/api/play/check-in", { code });
    if (!r.data?.ok) throw new Error(`check-in failed: ${JSON.stringify(r)}`);
    return this;
  }
  /** a finished board game, with its ticket aged past the minimum time */
  async play() {
    const t = (await this.send("/api/play/start", { game: "ludo" })).data as { ticket: string; seed: number };
    await db.update(schema.runTickets).set({ issuedAt: new Date(Date.now() - 60_000) }).where(eq(schema.runTickets.id, t.ticket));
    return (await this.send("/api/play/run", { game: "ludo", score: 1, seed: t.seed, ticks: 0, inputs: [], ticket: t.ticket })).data as { awards: { studs: number }[] };
  }
  handoff = async () => (await this.send("/api/play/handoff", {})).data.token as string;
  claim = (token: unknown) => this.send("/api/play/claim", { token });
}

const guest = () => new Phone().guest();
const count = async (table: string, id: string, col = "player_id") =>
  ((await db.execute(sql`select count(*)::int as n from ${sql.identifier(table)} where ${sql.identifier(col)} = ${id}`)).rows[0] as { n: number }).n;
const exists = async (id: string) => (await count("user", id, "id")) === 1;
const studs = (s: ServerPlayerState, venue = HOME) => s.venues[venue]?.studs ?? 0;
const openVisits = async (id: string) =>
  (await db.execute(sql`select venue_id from visits where player_id = ${id} and expires_at > now()`)).rows.map((r) => r.venue_id);

async function main() {
  await db.execute(sql`delete from venues where id = ${OTHER}`);
  await db.execute(sql`insert into venues (id, name, prefix, earning, demo) select ${OTHER}, 'Test cafe', 'ZZ', earning, true from venues where id = ${HOME}`);

  console.log("\n# claim moves everything once");
  {
    const a = await (await guest()).scan();
    await a.play();
    await a.send("/api/play/name", { name: "Asha" });
    const aVisit = (await a.state()).visit!;
    // the guest's bill for this visit is already on their spend card
    await db.insert(schema.spendEntries).values({ id: `test-${randomUUID()}`, venueId: HOME, playerId: a.id, visitId: aVisit.id, amount: 300, progressAfter: 300 });
    const b = await (await guest()).scan();
    await b.play();
    await b.play();
    const [sa, sb] = [studs(await a.state()), studs(await b.state())];
    check("both guests earned", [sa, sb], [25, 30]);
    const token = await a.handoff();
    const r = await b.claim(token);
    const s = r.data as ServerPlayerState;
    check("claim answers with the new state", [r.status, s.guestId], [200, b.id]);
    check("studs add up", studs(s), sa + sb);
    check("ledger matches the balance", s.ledger.reduce((n, l) => n + l.studs, 0), sa + sb);
    check("visit count and runs add up", [s.venues[HOME].visits, s.runs.length], [2, 3]);
    check("one running visit, earnings folded, bill kept", [await openVisits(b.id), s.visit?.playEarned, s.visit?.billed], [[HOME], 15, true]);
    check("picked name comes along", s.name, "Asha");
    check("old guest and its sessions are gone", [await exists(a.id), await count("session", a.id, "user_id")], [false, 0]);
    const again = await b.claim(token);
    check("second claim refused", [again.status, again.data.error], [409, "These studs have already been moved."]);
    check("and pays nothing", studs(await b.state()), sa + sb);
    // the old browser still holds a cookie for the guest that moved away
    check("old browser is signed out", [(await a.send("/api/play/state")).status, a.jar.size], [401, 0]);
    await a.guest();
    check("and starts fresh", studs(await a.state()), 0);
  }

  console.log("\n# claims at the same time");
  for (let i = 0; i < 5; i++) {
    const src = await (await guest()).scan();
    const [x, y] = await Promise.all([guest(), guest()]);
    const token = await src.handoff();
    const rs = await Promise.all([x.claim(token), y.claim(token), x.claim(token), y.claim(token)]);
    check("one of four pays", rs.map((r) => r.status).sort(), [200, 409, 409, 409]);
    check("studs exist once", studs(await x.state()) + studs(await y.state()), 20);
  }
  {
    const [x, y] = await Promise.all([guest(), guest()]);
    await Promise.all([x.scan(), y.scan()]);
    const [tx, ty] = await Promise.all([x.handoff(), y.handoff()]);
    const rs = await Promise.all([x.claim(ty), y.claim(tx)]);
    check("two guests claiming each other: one wins, no deadlock", rs.map((r) => r.status).sort(), [200, 401]);
    check("with all the studs", studs(await (rs[0].status === 200 ? x : y).state()), 40);
  }

  console.log("\n# caps, codes and other cafes");
  {
    const [a, b] = await Promise.all([guest(), guest()]);
    await a.scan();
    await b.scan();
    await db.update(schema.visits).set({ playEarned: 58 }).where(eq(schema.visits.playerId, a.id));
    check("claim ok", (await b.claim(await a.handoff())).status, 200);
    check("the merged visit is capped at 60", (await b.play()).awards.reduce((n, x) => n + x.studs, 0), 2);
  }
  {
    const [a, b] = await Promise.all([guest(), guest()]);
    const [reward] = await db.select().from(schema.rewards).where(eq(schema.rewards.venueId, HOME)).orderBy(schema.rewards.cost);
    for (const p of [a, b]) {
      await p.scan();
      await db.update(schema.playerVenues).set({ studs: reward.cost }).where(eq(schema.playerVenues.playerId, p.id));
      check("code opened", (await p.send("/api/play/redeem", { venueId: HOME, rewardId: reward.id })).data.ok, true);
    }
    const s = (await b.claim(await a.handoff())).data as ServerPlayerState;
    const open = s.redemptions.filter((r) => r.status === "active");
    check("both open codes come along, studs still held", [open.length, studs(s)], [2, 0]);
    for (const r of open) await b.send("/api/play/cancel", { id: r.id });
    check("cancelling refunds each once", studs(await b.state()), reward.cost * 2);
  }
  {
    const [a, b] = await Promise.all([guest(), guest()]);
    await a.scan("ZZ01");
    await b.scan();
    const s = (await b.claim(await a.handoff())).data as ServerPlayerState;
    check("other cafe: studs move, its visit ends", [studs(s, OTHER), await openVisits(b.id)], [20, [HOME]]);
  }

  console.log("\n# tokens that don't count");
  {
    const [a, b] = await Promise.all([guest(), guest()]);
    await a.scan();
    const token = await a.handoff();
    const [payload, mac] = token.split(".");
    const swapped = Buffer.from(JSON.stringify({ g: b.id, e: Date.now() + 60_000 })).toString("base64url");
    for (const [what, t] of [
      ["changed payload", `${swapped}.${mac}`],
      ["changed signature", `${payload}.${mac[0] === "A" ? "B" : "A"}${mac.slice(1)}`],
      ["no signature", payload],
      ["not a token", "hello"],
      ["not text", { a: 1 }],
      ["missing", undefined],
    ] as const)
      check(what, (await b.claim(t)).status, 400);
    const old = await b.claim(makeHandoff(a.id, new Date(Date.now() - HANDOFF_MS - 1000)));
    check("expired", [old.status, /run out/.test(old.data.error)], [400, true]);
    check("own token", (await a.claim(token)).status, 400);
    check("nothing moved", [studs(await a.state()), studs(await b.state())], [20, 0]);
    check("no session", (await new Phone().claim(token)).status, 401);
    const real = await new Phone().account();
    check("handoff is for guests", (await real.send("/api/play/handoff", {})).status, 400);
    check("a signed-in account can't be claimed", [(await b.claim(makeHandoff(real.id))).status, await exists(real.id)], [400, true]);
    check("a signed-in account can claim", studs((await real.claim(token)).data), 20);
  }

  console.log("\n# signing in on the same browser still merges");
  {
    const a = await (await guest()).scan();
    const guestId = a.id;
    await a.account();
    check("studs moved, guest gone", [studs(await a.state()), await exists(guestId)], [20, false]);
    const [x, y] = await Promise.all([guest(), guest()]);
    await x.scan();
    await mergeGuest(db, x.id, y.id);
    await mergeGuest(db, x.id, y.id);
    check("merging twice adds once", studs(await y.state()), 20);
  }

  console.log("\n# delete account");
  {
    const p = await (await new Phone().account()).scan();
    await p.play();
    const [reward] = await db.select().from(schema.rewards).where(eq(schema.rewards.venueId, HOME)).orderBy(schema.rewards.cost);
    await db.update(schema.playerVenues).set({ studs: reward.cost }).where(eq(schema.playerVenues.playerId, p.id));
    const code = (await p.send("/api/play/redeem", { venueId: HOME, rewardId: reward.id })).data.redemption as { id: string };
    await p.send("/api/play/confirm-demo", { id: code.id });
    const bill = `test-${randomUUID()}`;
    await db.insert(schema.spendEntries).values({ id: bill, venueId: HOME, playerId: p.id, visitId: (await p.state()).visit!.id, amount: 300, progressAfter: 300 });

    await db.insert(schema.venueMembers).values({ userId: p.id, venueId: OTHER, role: "owner" });
    const no = await p.send("/api/play/delete-account", {});
    check("cafe staff refused", [no.status, /runs a cafe/.test(no.data.error), await exists(p.id)], [403, true, true]);
    await db.delete(schema.venueMembers).where(eq(schema.venueMembers.userId, p.id));

    const old = new Map(p.jar);
    const r = await p.send("/api/play/delete-account", {});
    check("deleted and signed out", [r.status, r.data, p.jar.size], [200, { ok: true }, 0]);
    check("user gone", await exists(p.id), false);
    for (const t of ["player_venues", "visits", "runs", "bests", "ledger", "redemptions", "spend_cards", "spend_entries", "prize_claims", "run_tickets"]) check(`no ${t}`, await count(t, p.id), 0);
    for (const t of ["session", "account"]) check(`no ${t}`, await count(t, p.id, "user_id"), 0);
    const [kept] = await db.select().from(schema.redemptions).where(eq(schema.redemptions.id, code.id));
    const [keptBill] = await db.select().from(schema.spendEntries).where(eq(schema.spendEntries.id, bill));
    check("the cafe keeps the treat and the bill, unlinked", [kept?.playerId, kept?.status, keptBill?.playerId, keptBill?.visitId], ["deleted-guest", "used", "deleted-guest", null]);
    p.jar = old;
    check("a leftover cookie is no use", (await p.send("/api/play/state")).status, 401);
    await db.delete(schema.redemptions).where(eq(schema.redemptions.id, code.id));
    await db.delete(schema.spendEntries).where(eq(schema.spendEntries.id, bill));

    const g = await (await guest()).scan();
    check("guests can delete too", [(await g.send("/api/play/delete-account", {})).status, await exists(g.id)], [200, false]);
  }
}

main()
  .catch((e) => {
    failed++;
    console.error(e);
  })
  .finally(async () => {
    for (const id of made) await db.delete(schema.user).where(eq(schema.user.id, id));
    await db.execute(sql`delete from venues where id = ${OTHER}`);
    await pool.end();
    console.log(failed ? `\n${failed} failed` : "\nall good");
    process.exit(failed ? 1 : 0);
  });
