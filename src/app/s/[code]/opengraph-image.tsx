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


function Mark({ size: s }: { size: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 25 24" fill={FG}>
      <path d="M3 10L6 4h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
      <path d="M1 20l3-6h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
    </svg>
  );
}

function Crest({ l, size: s }: { l: SharedLeg; size: number }) {
  const img = crestUrl(l.league, l.abbr, l.imageUrl);
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={img} width={s} height={s} style={{ objectFit: "contain" }} alt="" />;
  }
  return <div style={{ display: "flex", width: s, height: s, borderRadius: 999, background: "#1a2433" }} />;
}

function Leg({ l }: { l: SharedLeg }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <Crest l={l} size={64} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 54, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase", color: FG }}>{l.side}</div>
        <div style={{ display: "flex", fontSize: 22, color: DIM, marginTop: 6 }}>
          {cleanTitle(l.league, l.eventTitle)} · {leagueMeta(l.league).name}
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
  const block = legs[0].color ?? LIVE;
  const shown = legs.slice(0, 4);
  const price = single ? `${Math.round(legs[0].price * 100)}¢ · ${fmtMult(m)}` : fmtMult(m);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: BG, color: FG, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 880, padding: "48px 0 48px 56px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Mark size={40} />
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 36, fontWeight: 800, letterSpacing: "0.04em" }}>EVENS</div>
            <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.12em", marginLeft: 18 }}>{single ? "BACK IT OR FADE IT" : `${legs.length}-LEG COMBO · ALL MUST WIN`}</div>
          </div>

          {single ? (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 128, fontWeight: 800, lineHeight: 0.9, textTransform: "uppercase" }}>{legs[0].side}</div>
              <div style={{ display: "flex", fontSize: 28, color: DIM, marginTop: 14 }}>
                to win · {cleanTitle(legs[0].league, legs[0].eventTitle)} · {leagueMeta(legs[0].league).name}
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              {shown.map((l) => (
                <Leg key={l.marketId} l={l} />
              ))}
              {legs.length > shown.length ? <div style={{ display: "flex", fontSize: 24, color: DIM }}>+ {legs.length - shown.length} more</div> : null}
            </div>
          )}

          {/* Two labelled columns: the label sits in its own row with air above the figure; the payout is the big one. */}
          <div style={{ display: "flex", gap: 72, alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", paddingBottom: 6 }}>
              <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.14em", marginBottom: 14 }}>{single ? "PRICE" : "COMBINED"}</div>
              <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 72, fontWeight: 800, lineHeight: 1, color: DIM }}>{price}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.14em", marginBottom: 14 }}>$10 PAYS</div>
              <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 116, fontWeight: 800, lineHeight: 1, color: LIVE }}>${(10 * m).toFixed(2)}</div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", background: block, clipPath: "polygon(34% 0, 100% 0, 100% 100%, 0 100%)" }}>
          <div style={{ display: "flex", marginLeft: 70 }}>
            <Crest l={legs[0]} size={single ? 300 : 240} />
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
