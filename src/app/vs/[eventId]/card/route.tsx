import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isPubkey, jupGet } from "@/lib/jup";
import { checkTx, isSignature, positionsFor, shortKey, type TxCheck } from "@/lib/receipt";
import { sideLabel } from "@/lib/gameday";
import { cleanTitle, leagueMeta } from "@/lib/leagues";
import { fmtUsd, usd } from "@/lib/money";
import type { Position, PredictionEvent } from "@/lib/types";

// The head-to-head card: two wallets, their real positions on one game. Drawn on demand from
// Jupiter's positions index; a wallet with nothing on the game shows as exactly that.
// A route handler rather than opengraph-image because the wallets travel in the query string.

const BG = "#0f1620";
const FG = "#e8ecf2";
const DIM = "#8a97ab";
const MUTE = "#55637a";
const LIVE = "#ff8c1a";
const CARD = "#141c28";

function Side({ label, owner, positions, resolved, fill, sig }: { label: string; owner: string | null; positions: Position[] | undefined; resolved: boolean; fill: TxCheck | null; sig: string | null }) {
  const open = (positions ?? []).filter((p) => !p.claimed);
  const p = open[0];
  const color = p?.marketMetadata?.team?.color ?? LIVE;
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, background: CARD, borderRadius: 28, padding: "34px 40px", borderTop: `10px solid ${p ? color : "#2a3546"}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, color: MUTE, letterSpacing: "0.14em" }}>
        <span>{label}</span>
        <span style={{ letterSpacing: 0, color: DIM }}>{owner ? shortKey(owner) : "—"}</span>
      </div>
      {p ? (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 22 }}>
            <div style={{ display: "flex", fontSize: 24, color, letterSpacing: "0.14em", textTransform: "uppercase" }}>{sideLabel(p).side === "YES" ? "Back" : "Fade"}</div>
            <div style={{ display: "flex", flexWrap: "wrap", fontFamily: "Big Shoulders", fontSize: 68, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", marginTop: 6, color: FG, maxWidth: 460 }}>
              {sideLabel(p).what}
            </div>
          </div>
          <div style={{ display: "flex", gap: 48 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.14em" }}>STAKE</div>
              <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 56, fontWeight: 800, lineHeight: 1, marginTop: 8 }}>{fmtUsd(usd(p.totalCostUsd))}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.14em" }}>PAYS IF RIGHT</div>
              <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 56, fontWeight: 800, lineHeight: 1, marginTop: 8, color: LIVE }}>{fmtUsd(usd(p.payoutUsd))}</div>
            </div>
          </div>
        </div>
      ) : owner && resolved ? (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 56, fontWeight: 800, lineHeight: 1, color: FG }}>SETTLED</div>
          <div style={{ display: "flex", fontSize: 22, color: DIM, marginTop: 14 }}>Jupiter has closed the position.</div>
          {fill?.state === "ok" && sig ? <div style={{ display: "flex", fontSize: 22, color: DIM, marginTop: 6 }}>{`Fill confirmed on-chain · tx ${shortKey(sig)}`}</div> : null}
        </div>
      ) : (
        <div style={{ display: "flex", flex: 1, alignItems: "center", fontSize: 30, color: DIM }}>{owner ? "No position on this game yet." : "No wallet yet."}</div>
      )}
    </div>
  );
}

export async function GET(req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await ctx.params;
  const q = new URL(req.url).searchParams;
  const a = q.get("a");
  const b = q.get("b");
  const ta = q.get("ta");
  const tb = q.get("tb");
  const wallet = (w: string | null) => (w && isPubkey(w) ? w : null);
  const fill = (w: string | null, sig: string | null) => (wallet(w) && isSignature(sig) ? checkTx(sig, wallet(w)!) : Promise.resolve(null));
  const [ev, pa, pb, fa, fb, font] = await Promise.all([
    jupGet(`/events/${eventId}`, 30_000),
    wallet(a) ? positionsFor(wallet(a)!) : Promise.resolve([] as Position[]),
    wallet(b) ? positionsFor(wallet(b)!) : Promise.resolve([] as Position[]),
    fill(a, ta),
    fill(b, tb),
    readFile(join(process.cwd(), "public/fonts/BigShoulders-800.ttf")),
  ]);
  const fonts = [{ name: "Big Shoulders", data: font, style: "normal" as const, weight: 800 as const }];
  const body = ev.status === 200 ? ((ev.body as { data?: PredictionEvent } & PredictionEvent).data ?? (ev.body as PredictionEvent)) : null;
  const title = body ? cleanTitle(body.subcategory, body.metadata.title) : "Head to head";
  const league = body ? leagueMeta(body.subcategory).name : "";
  const on = (ps: Position[] | undefined) => ps?.filter((p) => p.eventId === eventId);
  const resolved = (body?.markets ?? []).some((m) => !!m.result);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BG, color: FG, fontFamily: "sans-serif", padding: "44px 56px 48px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <svg width={40} height={40} viewBox="0 0 25 24" fill={FG}>
              <path d="M3 10L6 4h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
              <path d="M1 20l3-6h16c1 0 1.8-.3 2.2-.7-.8 2.3-2.6 5.5-6.2 6.7z" />
            </svg>
            <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 36, fontWeight: 800, letterSpacing: "0.04em" }}>EVENS</div>
            <div style={{ display: "flex", fontSize: 20, color: MUTE, letterSpacing: "0.12em", marginLeft: 18 }}>HEAD TO HEAD</div>
          </div>
          <div style={{ display: "flex", fontSize: 22, color: DIM }}>{league}</div>
        </div>
        <div style={{ display: "flex", fontFamily: "Big Shoulders", fontSize: 76, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase", marginTop: 26 }}>{title}</div>
        <div style={{ display: "flex", gap: 24, marginTop: 30, flex: 1 }}>
          <Side label="WALLET A" owner={wallet(a)} positions={on(pa)} resolved={resolved} fill={fa} sig={ta} />
          <Side label="WALLET B" owner={wallet(b)} positions={on(pb)} resolved={resolved} fill={fb} sig={tb} />
        </div>
        <div style={{ display: "flex", fontSize: 20, color: MUTE, marginTop: 22 }}>Real positions on Jupiter&apos;s prediction markets, each filled from its own wallet. Nothing is matched between them.</div>
      </div>
    ),
    { width: 1200, height: 630, fonts, headers: { "cache-control": "public, max-age=30, s-maxage=30" } },
  );
}
