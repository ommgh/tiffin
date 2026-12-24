import { connection } from "next/server";

import { APP_ID } from "@/lib/site";

/** Lets iPhones open table links (/t/...) in the app. APPLE_TEAM_ID: the 10-character team id. */
export async function GET() {
  // read the settings when asked, not at build time
  await connection();
  const team = process.env.APPLE_TEAM_ID?.trim();
  if (!team) return Response.json({ error: "Not set up yet." }, { status: 404 });
  return Response.json({ applinks: { details: [{ appIDs: [`${team}.${APP_ID}`], components: [{ "/": "/t/*" }] }] } });
}
