"use client";

// The "Your picks" ticket with a fake open position, so the row and its Cash out
// button can be judged without a funded wallet. Dev only.
import { useEffect, useState } from "react";
import { GameCard } from "@/components/GameCard";
import type { GameGroup } from "@/lib/gameday";
import type { Position } from "@/lib/types";

const ME = "Gojg7Yq2kRf4u3bPq9xT2mN8vL5wH1cD6eF0aB9cLsz";

type Over = Omit<Partial<Position>, "marketMetadata"> & { marketMetadata?: Partial<Position["marketMetadata"]> };
function pos(over: Over): Position {
  const base = {
    pubkey: "Pos1",
    ownerPubkey: ME,
    market: "mk",
    marketId: "m1",
    eventId: "e1",
    isYes: true,
    contractsDecimal: "7.86",
    totalCostUsd: "4790000",
    sizeUsd: "4790000",
    valueUsd: "4720000",
    avgPriceUsd: "610000",
    markPriceUsd: "600000",
    sellPriceUsd: "600000",
    pnlUsd: "-70000",
    pnlUsdPercent: -1.5,
    pnlUsdAfterFees: "-270000",
    pnlUsdAfterFeesPercent: -5.4,
    payoutUsd: "7860000",
    claimable: false,
    claimed: false,
    openedAt: 0,
    settlementDate: null,
    eventMetadata: { eventId: "e1", title: "Sharks v Islanders", subtitle: "", isActive: true, beginAt: null, category: "sports", subcategory: "nhl", imageUrl: null, isLive: false, tags: [], closeTime: 0 },
    marketMetadata: {
      marketId: "m1",
      eventId: "e1",
      provider: "kalshi",
      title: "Islanders",
      subtitle: "",
      status: "open",
      result: null,
      closeTime: 0,
      openTime: 0,
      isTeamMarket: true,
      team: { name: "Islanders", color: "#00539B", abbreviation: "nyi" } as never,
      sportsLine: null,
      sportsMarketType: "moneyline",
      periodType: null,
      periodNumber: null,
      marketOptions: [],
    },
  };
  return { ...base, ...over, marketMetadata: { ...base.marketMetadata, ...(over.marketMetadata ?? {}) } } as unknown as Position;
}

const open = pos({});
const won = pos({ pubkey: "Pos2", marketId: "m2", claimable: true, markPriceUsd: "1000000", marketMetadata: { marketId: "m2", result: "yes", status: "closed" } });
const lost = pos({ pubkey: "Pos3", marketId: "m3", isYes: false, markPriceUsd: "0", pnlUsdAfterFees: "-4790000", marketMetadata: { marketId: "m3", result: "yes", status: "closed", title: "Sharks", team: { name: "Sharks", color: "#006D75", abbreviation: "sjs" } as never } });

const upcoming: GameGroup = { eventId: "e1", title: "Sharks v Islanders", subcategory: "nhl", beginAt: Math.floor(Date.now() / 1000) + 16 * 3600, status: "upcoming", score: null, positions: [open], exposure: 4.99, value: 4.72, pnl: -0.27, bestCase: 7.86, claimable: 0 };
const live: GameGroup = { ...upcoming, eventId: "e2", status: "live", score: { score: "2 – 1", period: "P2", elapsed: "12:40" } as never };
const settled: GameGroup = { ...upcoming, eventId: "e3", status: "final", positions: [won, lost], exposure: 0, value: 0, pnl: 0, bestCase: 0, claimable: 7.86 };

export default function PicksStages() {
  // Rendered after mount: the fake data reads the clock, which Next refuses to prerender.
  const [ready, setReady] = useState(false);
  const [only, setOnly] = useState<string | null>(null);
  useEffect(() => {
    // Dev page only: the URL is the external system, read once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOnly(new URLSearchParams(window.location.search).get("only"));
    setReady(true);
  }, []);
  if (!ready) return null;
  // ?only=upcoming|live|settled films one card on its own, no heading.
  const pick = only === "upcoming" ? upcoming : only === "live" ? live : only === "settled" ? settled : null;
  if (pick) {
    return (
      <main className="min-h-screen bg-bg px-4 pt-4 text-fg">
        <GameCard g={pick} />
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-bg p-6 text-fg">
      <h1 className="display text-3xl font-bold">Your picks · open, live, settled</h1>
      <p className="mt-1 text-sm text-dim">Fake data. Buttons open the real dialog.</p>
      <div className="mt-6 grid max-w-6xl gap-6 md:grid-cols-3">
        {[
          ["Upcoming, one open pick", upcoming],
          ["Live, same pick", live],
          ["Settled: one to claim, one lost", settled],
        ].map(([label, g]) => (
          <section key={label as string} className="flex flex-col gap-2">
            <div className="text-[11px] uppercase tracking-widest text-mute">{label as string}</div>
            <GameCard g={g as GameGroup} />
          </section>
        ))}
      </div>
    </main>
  );
}
