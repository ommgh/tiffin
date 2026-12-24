import { connection } from "next/server";

import { APP_ID } from "@/lib/site";

/** Lets Android open table links (/t/...) in the app. ANDROID_CERT_SHA256: the signing certs' fingerprints, comma separated. */
export async function GET() {
  // read the settings when asked, not at build time
  await connection();
  const certs = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!certs.length) return Response.json({ error: "Not set up yet." }, { status: 404 });
  return Response.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: APP_ID, sha256_cert_fingerprints: certs },
    },
  ]);
}
