import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { resolveSlip } from "@/lib/slipResolve";
import { fmtMult, slipMult, type SharedLeg } from "@/lib/share";
import { buildReceipt, isSignature, shortKey, type Receipt } from "@/lib/receipt";
import { buildComboReceipt, type ComboReceipt } from "@/lib/comboReceipt";
import { isPubkey } from "@/lib/jup";
import { cleanTitle, leagueMeta } from "@/lib/leagues";
import { cents, fmtUsd, usd } from "@/lib/money";

// The receipt card a share link unfurls to on X and in chat: the pick as a ticket. When the link
// carries a wallet (and a fill signature) the card checks Jupiter's index and the chain, exactly
// as the page does, and says "Backed on-chain" only when the position is really there. Otherwise
// it is a shared pick with today's price. A route handler, not opengraph-image, because the wallet
// and signature travel in the query string.

const BG = "#0f1620";
const FG = "#e8ecf2";
const DIM = "#8a97ab";
const MUTE = "#55637a";
const LIVE = "#ff8c1a";
const WIN = "#3dbe8b";
const CARD = "#141c28";

/** WON or LOST once the market has resolved; null while it is open or merely closed. */
function outcome(l: SharedLeg): "WON" | "LOST" | null {
  if (!l.result) return null;
  const yesWon = /^yes$/i.test(l.result);
  const noWon = /^no$/i.test(l.result);
  if (!yesWon && !noWon) return null;
  return l.isYes === yesWon ? "WON" : "LOST";
}

function Header({ kind, league }: { kind: string; league: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <svg width={40} height={40} viewBox="0 0 25 24" fill={FG}>
          <path d="M3 10L6 4h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
          <path d="M1 20l3-6h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
        </svg>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 36, fontWeight: 800, letterSpacing: "0.04em" }}>EVENS</div>
        <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.12em", marginLeft: 18 }}>{kind}</div>
      </div>
      <div style={{ display: "flex", fontSize: 22, color: DIM }}>{league}</div>
    </div>
  );
}

function Stat({ label, value, color = FG }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.14em", paddingRight: 40 }}>{label}</div>
      <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 60, fontWeight: 800, lineHeight: 1, marginTop: 8, color }}>{value}</div>
    </div>
  );
}

function Single({ l, receipt }: { l: SharedLeg; receipt: Receipt | null }) {
  const verified = receipt?.state === "verified" && receipt.position;
  const p = verified ? receipt!.position! : null;
  const color = l.color ?? LIVE;
  const title = cleanTitle(l.league, l.eventTitle);
  const live = l.isLive && l.status === "open";
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, marginTop: 26 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 52, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: DIM }}>{title}</div>
        {live ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 20, color: LIVE, letterSpacing: "0.14em" }}>
            <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: LIVE }} />
            LIVE
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", flex: 1, gap: 24, marginTop: 22 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, background: CARD, borderRadius: 28, padding: "30px 40px 34px", borderLeft: `14px solid ${color}` }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, color, letterSpacing: "0.14em", textTransform: "uppercase" }}>{l.isYes ? "Back" : "Fade"}</div>
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 118, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase", marginTop: 4, color: FG }}>{l.side}</div>
          </div>
          <div style={{ display: "flex", gap: 56 }}>
            {p ? (
              <>
                <Stat label="STAKE" value={fmtUsd(usd(p.totalCostUsd))} />
                <Stat label="ENTRY" value={cents(p.avgPriceUsd)} />
                {outcome(l) ? <Stat label="RESULT" value={outcome(l)!} color={outcome(l) === "WON" ? WIN : DIM} /> : <Stat label="PAYS IF RIGHT" value={fmtUsd(usd(p.payoutUsd))} color={LIVE} />}
              </>
            ) : outcome(l) ? (
              <Stat label="RESULT" value={outcome(l)!} color={outcome(l) === "WON" ? WIN : DIM} />
            ) : (
              <>
                <Stat label="PRICE NOW" value={`${Math.round(l.price * 100)}¢`} />
                <Stat label="$10 PAYS" value={fmtUsd(10 / (l.price || 1))} color={LIVE} />
              </>
            )}
          </div>
        </div>
        {l.imageUrl ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 250, background: CARD, borderRadius: 28 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={l.imageUrl} width={170} height={170} alt="" style={{ objectFit: "contain" }} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Combo({ legs }: { legs: SharedLeg[] }) {
  const shown = legs.slice(0, 4);
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, marginTop: 26 }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 76, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase" }}>{legs.length}-leg combo</div>
        <Stat label="PAYS" value={fmtMult(slipMult(legs))} color={LIVE} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, background: CARD, borderRadius: 28, marginTop: 22, padding: "10px 40px" }}>
        {shown.map((l, i) => (
          <div key={l.marketId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 0", borderTop: i ? "2px solid #1f2a3a" : "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ display: "flex", width: 10, height: 44, borderRadius: 5, background: l.color ?? LIVE }} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 40, fontWeight: 800, lineHeight: 1, textTransform: "uppercase" }}>
                  {l.isYes ? "Back" : "Fade"} {l.side}
                </div>
                <div style={{ display: "flex", fontSize: 20, color: MUTE, marginTop: 4 }}>{cleanTitle(l.league, l.eventTitle)}</div>
              </div>
            </div>
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 40, fontWeight: 800, color: outcome(l) === "WON" ? WIN : DIM }}>{outcome(l) ?? `${Math.round(l.price * 100)}¢`}</div>
          </div>
        ))}
        {legs.length > shown.length ? <div style={{ display: "flex", fontSize: 22, color: MUTE, padding: "10px 0" }}>+{legs.length - shown.length} more</div> : null}
      </div>
    </div>
  );
}

function Footer({ receipt, combo, settled }: { receipt: Receipt | null; combo: ComboReceipt | null; settled: boolean }) {
  const verified = receipt?.state === "verified" || combo?.state === "verified";
  const owner = receipt?.owner ?? combo?.owner ?? "";
  const sig = receipt?.tx?.state === "ok" ? receipt.tx.signature : combo?.tx?.state === "ok" ? combo.tx.signature : null;
  if (combo?.state === "funded") {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22 }}>
        <div style={{ display: "flex", fontSize: 24, color: FG, fontWeight: 700 }}>Combo funded on-chain by {shortKey(owner)}</div>
        <div style={{ display: "flex", fontSize: 20, color: MUTE }}>{sig ? `tx ${shortKey(sig)} · Solana mainnet` : "Jupiter Prediction · Solana"}</div>
      </div>
    );
  }
  if (verified) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 24, color: WIN, fontWeight: 700 }}>
          <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: WIN }} />
          Backed on-chain by {shortKey(owner)}
        </div>
        <div style={{ display: "flex", fontSize: 20, color: MUTE }}>{sig ? `tx ${shortKey(sig)} · Solana mainnet` : "Position on Jupiter Prediction · Solana"}</div>
      </div>
    );
  }
  if (receipt?.state === "settled") {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22 }}>
        <div style={{ display: "flex", fontSize: 24, color: FG, fontWeight: 700 }}>Filled on-chain by {shortKey(receipt.owner)} · settled</div>
        <div style={{ display: "flex", fontSize: 20, color: MUTE }}>{`tx ${shortKey(receipt.tx!.signature)} · Solana mainnet`}</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22, fontSize: 20, color: MUTE }}>
      <span>{settled ? "This game is no longer open." : "Back it or fade it from your own wallet, from $5."}</span>
      <span>Jupiter Prediction · Solana</span>
    </div>
  );
}

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const w = q.get("w");
  const tx = q.get("tx");
  const order = q.get("o");
  const [legs, font] = await Promise.all([resolveSlip(decodeURIComponent(code)), readFile(join(process.cwd(), "public/fonts/BigShoulders-800.ttf"))]);
  const fonts = [{ name: "Big Shoulders", data: font, style: "normal" as const, weight: 800 as const }];
  if (!legs) return new Response("Not found", { status: 404 });
  const single = legs.length === 1;
  const receipt = single && w && isPubkey(w) ? await buildReceipt(w, legs[0], isSignature(tx) ? tx : null, legs[0].status === "resolved") : null;
  const combo = !single && w && isPubkey(w) ? await buildComboReceipt(w, legs, tx, order) : null;
  const verified = receipt?.state === "verified" || combo?.state === "verified";
  const settled = legs.some((l) => l.status !== "open");
  const league = single ? leagueMeta(legs[0].league).name : "";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG, color: FG, fontFamily: "sans-serif", padding: "44px 56px 44px" }}>
        <Header kind={verified ? "RECEIPT" : receipt?.state === "settled" ? "SETTLED" : combo?.state === "funded" ? "FUNDED COMBO" : single ? "SHARED PICK" : "SHARED SLIP"} league={league} />
        {single ? <Single l={legs[0]} receipt={receipt} /> : <Combo legs={legs} />}
        <Footer receipt={receipt} combo={combo} settled={settled} />
      </div>
    ),
    { width: 1200, height: 630, fonts, headers: { "cache-control": "public, max-age=30, s-maxage=30" } },
  );
}
