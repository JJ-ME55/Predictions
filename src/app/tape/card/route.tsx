import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadTape, ago } from "@/lib/tape";
import { leagueMeta } from "@/lib/leagues";
import { shortKey } from "@/lib/receipt";
import { fmtUsd } from "@/lib/money";

// The tape as an unfurl card: the last few real fills on live games at the moment the link was shared.

const BG = "#0f1620";
const FG = "#e8ecf2";
const DIM = "#8a97ab";
const MUTE = "#55637a";
const LIVE = "#ff8c1a";
const CARD = "#141c28";

export async function GET() {
  const [tape, font] = await Promise.all([loadTape(4), readFile(join(process.cwd(), "public/fonts/BigShoulders-800.ttf"))]);
  const fonts = [{ name: "Big Shoulders", data: font, style: "normal" as const, weight: 800 as const }];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG, color: FG, fontFamily: "sans-serif", padding: "44px 56px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <svg width={40} height={40} viewBox="0 0 25 24" fill={FG}>
              <path d="M3 10L6 4h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
              <path d="M1 20l3-6h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
            </svg>
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 36, fontWeight: 800, letterSpacing: "0.04em" }}>EVENS</div>
            <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.12em", marginLeft: 18 }}>THE TAPE</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, color: LIVE, letterSpacing: "0.12em" }}>
            <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: LIVE }} />
            {tape.liveGames} LIVE
          </div>
        </div>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 64, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase", marginTop: 18 }}>Fills on live games</div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, background: CARD, borderRadius: 28, marginTop: 18, padding: "6px 36px" }}>
          {tape.rows.length === 0 ? (
            <div style={{ display: "flex", flex: 1, alignItems: "center", fontSize: 28, color: DIM }}>{tape.unavailable ? "Jupiter's feed is unavailable right now." : "Quiet for a few minutes."}</div>
          ) : (
            tape.rows.map((r, i) => (
              <div key={r.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 0", borderTop: i ? "2px solid #1f2a3a" : "none" }}>
                <div style={{ display: "flex", flexDirection: "column", maxWidth: 820 }}>
                  <div style={{ display: "flex", fontSize: 30, lineHeight: 1.1 }}>
                    <span style={{ color: DIM }}>{shortKey(r.owner)}</span>
                    <span style={{ marginLeft: 10 }}>backed</span>
                    <span style={{ marginLeft: 10, fontWeight: 700 }}>{r.pick}</span>
                    <span style={{ marginLeft: 10, color: DIM }}>at {Math.round(r.price * 100)}¢</span>
                  </div>
                  <div style={{ display: "flex", fontSize: 20, color: MUTE, marginTop: 4 }}>{`${leagueMeta(r.league).name} · ${r.game}`}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 40, fontWeight: 800, lineHeight: 1 }}>{fmtUsd(r.amountUsd)}</div>
                  <div style={{ display: "flex", fontSize: 18, color: MUTE, marginTop: 4 }}>{ago(r.at, tape.now)} ago</div>
                </div>
              </div>
            ))
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 20, color: MUTE, marginTop: 18 }}>
          <span>Real orders from Jupiter&apos;s public trades feed, filled on-chain.</span>
          <span>playevens.vercel.app/tape</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts, headers: { "cache-control": "public, max-age=15, s-maxage=15" } },
  );
}
