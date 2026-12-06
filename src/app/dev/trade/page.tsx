"use client";

// Every stage of the trade dialog on one page, with fake data, so the copy and
// button hierarchy can be judged side by side. Dev only: not linked from the app.
import { useEffect, useState } from "react";
import { TradeDialog, type TradeDialogProps } from "@/components/TradeDialog";
import type { TradeRequest } from "@/lib/tradeStore";
import type { BuiltTx } from "@/hooks/useTrade";
import type { Position } from "@/lib/types";

const ME = "Gojg7Yq2kRf4u3bPq9xT2mN8vL5wH1cD6eF0aB9cLsz";

const buyReq: TradeRequest = {
  kind: "buy",
  marketId: "m1",
  eventTitle: "Sharks vs. Islanders",
  marketTitle: "Islanders",
  isYes: true,
  priceUsd: 610000,
  eventId: "e1",
};
const fadeReq: TradeRequest = { ...buyReq, marketTitle: "Sharks", vs: "7GHbQ4T1XgbLmYqk2a8T9JcYw6Wk4rhjmkUe4ANeQyDR" };

const position = {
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
  payoutUsd: "7860000",
  claimable: false,
  claimed: false,
  openedAt: 0,
  settlementDate: null,
  eventMetadata: { eventId: "e1", title: "Sharks vs. Islanders", subtitle: "", isActive: true, beginAt: null, category: "sports", subcategory: "nhl", imageUrl: null, isLive: false, tags: [], closeTime: 0 },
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
    team: { name: "Islanders", abbr: "NYI" } as never,
    sportsLine: null,
    sportsMarketType: "moneyline",
    periodType: null,
    periodNumber: null,
    marketOptions: [],
  },
} as unknown as Position;

const sellReq: TradeRequest = { kind: "sell", position };
const claimReq: TradeRequest = { kind: "claim", position: { ...position, claimable: true } };

const buyBuilt: BuiltTx = {
  transaction: "x",
  txMeta: { blockhash: "", lastValidBlockHeight: 0 },
  paidWith: "JupUSD",
  order: {
    orderPubkey: "o",
    isBuy: true,
    isYes: true,
    contractsDecimal: "0",
    newContractsDecimal: "7.86",
    maxBuyPriceUsd: "640000",
    minSellPriceUsd: null,
    orderCostUsd: "4790000",
    payoutUsd: "0",
    newPayoutUsd: "7860000",
    estimatedTotalFeeUsd: "210000",
    maxSlippageBps: 300,
  },
};
const sellBuilt: BuiltTx = {
  ...buyBuilt,
  order: { ...buyBuilt.order!, isBuy: false, contractsDecimal: "7.86", minSellPriceUsd: "582000", maxSlippageBps: 300 },
};
const claimBuilt: BuiltTx = { transaction: "x", txMeta: { blockhash: "", lastValidBlockHeight: 0 }, position: { payoutAmountUsd: "7860000" } };

type Stage = { label: string; props: Partial<TradeDialogProps> & { req: TradeRequest } };

const base = { me: ME, step: "idle" as const, built: null, fill: null, signature: null, error: null, signed: false, amount: "5", balances: { usdc: 1.0, jupusd: 4.6, sol: 0.04 } };

const STAGES: Stage[] = [
  { label: "Buy · no wallet", props: { req: buyReq, me: null } },
  { label: "Buy · enter amount", props: { req: buyReq, balances: { usdc: 1.0, jupusd: 12.4, sol: 0.04 } } },
  { label: "Buy · building", props: { req: buyReq, step: "building" } },
  { label: "Buy · review", props: { req: buyReq, step: "review", built: buyBuilt } },
  { label: "Buy · signing", props: { req: buyReq, step: "signing", built: buyBuilt } },
  { label: "Buy · confirming", props: { req: buyReq, step: "confirming", built: buyBuilt, signed: true, signature: "5xyz" } },
  { label: "Buy · not filled", props: { req: buyReq, step: "done", built: buyBuilt, signed: true, signature: "5xyz", fill: "failed" } },
  { label: "Buy · done", props: { req: buyReq, step: "done", built: buyBuilt, signed: true, signature: "5xyz", fill: "filled", elapsedMs: 4200 } },
  { label: "Fade from a shared pick · enter amount", props: { req: fadeReq, balances: { usdc: 15, jupusd: 0, sol: 0.04 } } },
  { label: "Fade from a shared pick · done", props: { req: fadeReq, step: "done", built: buyBuilt, signed: true, signature: "5xyz", fill: "filled", elapsedMs: 6400 } },
  { label: "Buy · short of funds", props: { req: buyReq, step: "error", balances: { usdc: 1.0, jupusd: 0.02, sol: 0.04 }, error: "This wallet holds $1.02 in USDC and JupUSD. A $5.00 pick needs at least that much in one of them." } },
  { label: "Buy · wallet rejected", props: { req: buyReq, step: "error", error: "Rejected in wallet. If the wallet said \"Scam site detected\", that is its scanner, not this order: nothing was signed. Try the other wallet (Phantom or Solflare) while we appeal the flag." } },
  { label: "Buy · signed, not confirmed", props: { req: buyReq, step: "error", signed: true, error: "Execution failed You already signed this order; check your wallet history or Solscan before trying again." } },
  { label: "Sell · building", props: { req: sellReq, step: "building" } },
  { label: "Sell · review", props: { req: sellReq, step: "review", built: sellBuilt } },
  { label: "Sell · confirming", props: { req: sellReq, step: "confirming", built: sellBuilt, signed: true, signature: "5xyz" } },
  { label: "Sell · done", props: { req: sellReq, step: "done", built: sellBuilt, signed: true, signature: "5xyz", fill: "filled" } },
  { label: "Claim · review", props: { req: claimReq, step: "review", built: claimBuilt } },
  { label: "Claim · done", props: { req: claimReq, step: "done", built: claimBuilt, signed: true, signature: "5xyz", fill: "filled" } },
  { label: "Sell · wrong wallet", props: { req: sellReq, me: "Other111111111111111111111111111111111111111" } },
];

export default function TradeStages() {
  const [amount, setAmount] = useState("5");
  // ?stage=<label> films one stage full-frame, as the real modal shows it.
  const [only, setOnly] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- dev page: the URL is read once after mount
  useEffect(() => setOnly(new URLSearchParams(window.location.search).get("stage")), []);
  const one = only ? STAGES.find((s) => s.label === only) : null;
  if (one) {
    return (
      <main className="min-h-screen bg-bg text-fg">
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <TradeDialog
            {...base}
            {...one.props}
            amount={amount}
            onAmount={setAmount}
            onQuote={() => {}}
            onRetry={() => {}}
            onSign={() => {}}
            onClose={() => {}}
            walletButton={<span className="rounded-lg bg-live px-3 py-2 text-sm font-semibold text-bg">Select wallet</span>}
          />
        </div>
      </main>
    );
  }
  return (
    <main className="min-h-screen bg-bg p-6 text-fg">
      <h1 className="display text-3xl font-bold">Trade dialog · every stage</h1>
      <p className="mt-1 text-sm text-dim">Fake data. Buttons do nothing.</p>
      <div className="mt-6 grid gap-8 md:grid-cols-2 xl:grid-cols-3">
        {STAGES.map((s) => (
          <section key={s.label} className="flex flex-col gap-2">
            <div className="text-[11px] uppercase tracking-widest text-mute">{s.label}</div>
            <TradeDialog
              {...base}
              {...s.props}
              amount={amount}
              onAmount={setAmount}
              onQuote={() => {}}
              onRetry={() => {}}
              onSign={() => {}}
              onClose={() => {}}
              walletButton={<span className="rounded-lg bg-live px-3 py-2 text-sm font-semibold text-bg">Select wallet</span>}
            />
          </section>
        ))}
      </div>
    </main>
  );
}
