import "server-only";

import { expo } from "@better-auth/expo";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { anonymous } from "better-auth/plugins";

import { getDb, schema } from "./db";
import { mergeGuest } from "./core/players";
import { googleEnabled } from "./flags";

/*
  Sign-in for everyone, with Better Auth on our own Postgres (no paid auth service).
  - Guests: an anonymous account made on their first visit, so studs are kept on the server from the
    first scan. Nothing personal is collected.
  - Cafe staff: email and password at /console/login.
  - Google for guests switches on when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. Phone OTP
    needs an SMS provider and is not wired yet.
  When a guest signs in for real, their guest studs move to that account (mergeGuest).
*/

function origins(): string[] {
  const out = new Set<string>();
  for (const v of [process.env.BETTER_AUTH_URL, process.env.NEXT_PUBLIC_SITE_URL]) if (v) out.add(v.replace(/\/$/, ""));
  for (const v of [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL])
    if (v) out.add(`https://${v}`);
  out.add("http://localhost:3000");
  // the mobile app (mobile/) signs in from its own URL scheme
  out.add("tiffin://");
  return [...out];
}

function make() {
  const db = getDb();
  if (!db) throw new Error("DATABASE_URL is not set");
  return betterAuth({
    appName: "Tiffin",
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    trustedOrigins: origins(),
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, autoSignIn: true },
    socialProviders: googleEnabled
      ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } }
      : undefined,
    session: {
      expiresIn: 60 * 60 * 24 * 180,
      updateAge: 60 * 60 * 24 * 7,
      // a signed cookie answers most session checks without a database read
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    advanced: { database: { generateId: () => crypto.randomUUID() } },
    plugins: [
      anonymous({
        emailDomainName: "guest.tiffin.invalid",
        generateName: () => "",
        onLinkAccount: async ({ anonymousUser, newUser }) => {
          await mergeGuest(db, anonymousUser.user.id, newUser.user.id);
        },
      }),
      expo(),
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof make>;
const g = globalThis as unknown as { __tiffinAuth?: Auth };

/** Better Auth, made on first use so builds without a database still work. */
export function getAuth(): Auth {
  if (!g.__tiffinAuth) g.__tiffinAuth = make();
  return g.__tiffinAuth;
}

/** The signed-in account for a request, or null. */
export async function getSession(headers: Headers) {
  return getAuth().api.getSession({ headers });
}
