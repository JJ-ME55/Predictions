import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { resolveSlip } from "@/lib/slipResolve";
import { fmtMult, slipMult, type SharedLeg } from "@/lib/share";
import { cleanTitle, leagueMeta } from "@/lib/leagues";
import { crestUrl } from "@/lib/chaos";

// The share card: team colours, the legs, the price and what $10 pays. Drawn on demand.
export const alt = "A slip on Evens";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0f1620";
const FG = "#e8ecf2";
const DIM = "#8a97ab";
const MUTE = "#55637a";
const LIVE = "#ff8c1a";

/** "#1d3fc9" -> "rgba(29,63,201,a)". The renderer does not take 8-digit hex. */
function tint(hex: string | null, a: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return `rgba(255,140,26,${a})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function Mark({ size: s }: { size: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 25 24" fill={FG}>
      <path d="M3 10L6 4h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
      <path d="M1 20l3-6h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
    </svg>
  );
}

function Leg({ l, big }: { l: SharedLeg; big: boolean }) {
  const img = crestUrl(l.league, l.abbr, l.imageUrl);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: big ? 28 : 18 }}>
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} width={big ? 150 : 72} height={big ? 150 : 72} style={{ objectFit: "contain", borderRadius: 999, background: "#1a2433" }} alt="" />
      ) : (
        <div style={{ display: "flex", width: big ? 150 : 72, height: big ? 150 : 72, borderRadius: 999, background: l.color ?? "#1a2433" }} />
      )}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: big ? 104 : 54, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase", color: FG }}>
          {l.side}
        </div>
        <div style={{ display: "flex", fontSize: big ? 30 : 22, color: DIM, marginTop: big ? 12 : 6 }}>
          {l.isYes ? "to win" : "not to win"} · {cleanTitle(l.league, l.eventTitle)} · {leagueMeta(l.league).name}
        </div>
      </div>
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [legs, font] = await Promise.all([resolveSlip(decodeURIComponent(code)), readFile(join(process.cwd(), "public/fonts/BigShoulders-800.ttf"))]);
  const fonts = [{ name: "Big Shoulders", data: font, style: "normal" as const, weight: 800 as const }];

  if (!legs) {
    return new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: BG, color: FG, fontSize: 48 }}>Slip not found</div>,
      { ...size, fonts },
    );
  }

  const single = legs.length === 1;
  const m = slipMult(legs);
  const accent = tint(legs[0].color, 0.16);
  const shown = legs.slice(0, 4);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 56,
          backgroundColor: BG,
          backgroundImage: `linear-gradient(105deg, rgba(0,0,0,0) 62%, ${accent} 62%)`,
          color: FG,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Mark size={44} />
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 40, fontWeight: 800, letterSpacing: "0.04em" }}>EVENS</div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: MUTE, letterSpacing: "0.12em" }}>{single ? "BACK IT OR FADE IT" : `${legs.length}-LEG COMBO · ALL MUST WIN`}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: single ? 0 : 22 }}>
          {shown.map((l) => (
            <Leg key={l.marketId} l={l} big={single} />
          ))}
          {legs.length > shown.length ? <div style={{ display: "flex", fontSize: 26, color: DIM }}>+ {legs.length - shown.length} more</div> : null}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 22, color: MUTE, letterSpacing: "0.12em" }}>{single ? "PRICE" : "COMBINED"}</div>
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 72, fontWeight: 800, lineHeight: 1 }}>
              {single ? `${Math.round(legs[0].price * 100)}¢ · ${fmtMult(m)}` : fmtMult(m)}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ display: "flex", fontSize: 22, color: MUTE, letterSpacing: "0.12em" }}>$10 PAYS</div>
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 72, fontWeight: 800, lineHeight: 1, color: LIVE }}>${(10 * m).toFixed(2)}</div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
