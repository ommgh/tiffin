import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { site } from "@/lib/site";

/*
  The link preview for Open Graph and Twitter: warm paper ground, the headline in Bungee,
  and a stack of three brand bricks. Rendered once at build time.
*/

export const shareSize = { width: 1200, height: 630 };
export const shareAlt = `${site.name}: ${site.tagline} Games and rewards for cafe tables.`;


const INK = "#141519";
const BRICKS = [
  { face: "#ff6b77", deep: "#e04a5a" },
  { face: "#ffd16b", deep: "#e9a93a" },
  { face: "#5b97ff", deep: "#2a62e0" },
];

function Brick({ face, deep, width, studs }: { face: string; deep: string; width: number; studs: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ display: "flex", gap: width / studs - 34, marginBottom: -2 }}>
        {Array.from({ length: studs }, (_, i) => (
          <div
            key={i}
            style={{ width: 34, height: 14, borderRadius: "8px 8px 0 0", background: face, borderBottom: `4px solid ${deep}` }}
          />
        ))}
      </div>
      <div
        style={{
          width,
          height: 92,
          borderRadius: 10,
          background: face,
          borderBottom: `14px solid ${deep}`,
          boxShadow: "0 18px 30px -18px rgba(46,49,66,0.45)",
        }}
      />
    </div>
  );
}

export async function renderShareImage() {
  const [bungee, sgMedium, sgBold] = await Promise.all([
    // literal paths so the build's file tracing ships these with the function
    readFile(join(process.cwd(), "assets/fonts/bungee-latin-400-normal.woff")),
    readFile(join(process.cwd(), "assets/fonts/space-grotesk-latin-500-normal.woff")),
    readFile(join(process.cwd(), "assets/fonts/space-grotesk-latin-700-normal.woff")),
  ]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "radial-gradient(70% 90% at 88% 20%, #fff1cf 0%, #f5f4f1 60%)",
          padding: "64px 72px",
          fontFamily: "Space Grotesk",
          color: INK,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0 8px", marginBottom: -4 }}>
                <div style={{ width: 9, height: 6, borderRadius: "3px 3px 0 0", background: "#5b97ff" }} />
                <div style={{ width: 9, height: 6, borderRadius: "3px 3px 0 0", background: "#5b97ff" }} />
              </div>
              {[BRICKS[2], BRICKS[1], BRICKS[0]].map((b, i) => (
                <div key={i} style={{ width: 44, height: 13, borderRadius: 3, background: b.face, borderBottom: `3px solid ${b.deep}` }} />
              ))}
            </div>
            <div style={{ fontFamily: "Bungee", fontSize: 40, lineHeight: 1 }}>tiffin</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", fontFamily: "Bungee", fontSize: 84, lineHeight: 1 }}>
            <div>Small games</div>
            <div style={{ marginTop: 8 }}>between</div>
            <div
              style={{
                display: "flex",
                marginTop: 14,
                background: "#ffd16b",
                borderBottom: "10px solid #e9a93a",
                borderRadius: 10,
                padding: "10px 22px 2px",
              }}
            >
              bites.
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, fontWeight: 500, color: "#5c5f6b" }}>
            <span>Scan the table QR. Play. Swap studs for treats.</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column-reverse", alignItems: "center", justifyContent: "center", gap: 4, width: 300 }}>
          {BRICKS.map((b, i) => (
            <Brick key={i} face={b.face} deep={b.deep} width={i === 2 ? 190 : 240} studs={i === 2 ? 2 : 3} />
          ))}
        </div>
      </div>
    ),
    {
      ...shareSize,
      fonts: [
        { name: "Bungee", data: bungee, weight: 400, style: "normal" },
        { name: "Space Grotesk", data: sgMedium, weight: 500, style: "normal" },
        { name: "Space Grotesk", data: sgBold, weight: 700, style: "normal" },
      ],
    },
  );
}
