"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import type { TradeRequest } from "@/lib/tradeStore";
import type { BuiltTx, TradeStep } from "@/hooks/useTrade";
import { cents, fmtUsd, usd } from "@/lib/money";
import { sideLabel } from "@/lib/gameday";
import { TopUpButton } from "@/components/TopUpButton";
import { ShareButton } from "@/components/ShareButton";

export type Balances = { usdc: number; jupusd: number; sol: number };

/** Everything the dialog needs to draw one stage. No hooks, so a dev page can show every stage at once. */
export interface TradeDialogProps {
  req: TradeRequest;
  me: string | null;
  step: TradeStep;
  built: BuiltTx | null;
  fill: string | null;
  signature: string | null;
  /** Wallet approval to fill, when the order has finished. */
  elapsedMs?: number | null;
  error: string | null;
  signed: boolean;
  amount: string;
  balances?: Balances | null;
  onAmount: (v: string) => void;
  onQuote: () => void;
  onRetry: () => void;
  onSign: () => void;
  onClose: () => void;
  /** Rendered in place of the wallet button where the real adapter is unavailable (dev page). */
  walletButton?: React.ReactNode;
}

function Line({ k, v, tone, big }: { k: string; v: string; tone?: "win" | "loss" | "dim"; big?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${big ? "text-base" : "text-sm"}`}>
      <span className="text-dim">{k}</span>
      <span className={`num ${big ? "text-lg font-semibold" : ""} ${tone === "win" ? "text-win" : tone === "loss" ? "text-loss" : tone === "dim" ? "text-mute" : "text-fg"}`}>{v}</span>
    </div>
  );
}

const shortKey = (pk: string) => `${pk.slice(0, 4)}…${pk.slice(-4)}`;

export function tradeTitle(r: TradeRequest) {
  if (r.kind === "buy") return `${r.isYes ? "Back" : "Fade"} ${r.marketTitle}`;
  const { side, what } = sideLabel(r.position);
  return r.kind === "sell" ? `Cash out ${side === "YES" ? "" : "NO · "}${what}` : `Claim · ${what}`;
}

/** Quote → Sign → Sent → Filled. Which one is lit, and whether the flow has stopped early. */
function Rail({ step, kind, fill }: { step: TradeStep; kind: TradeRequest["kind"]; fill: string | null }) {
  const labels = kind === "claim" ? ["Build", "Sign", "Sent", "Paid"] : ["Quote", "Sign", "Sent", "Filled"];
  const idx = step === "building" || step === "review" ? 0 : step === "signing" ? 1 : step === "submitting" || step === "confirming" ? 2 : step === "done" ? 3 : -1;
  const failed = step === "done" && fill === "failed";
  return (
    <ol className="mt-3 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-widest" aria-label="Progress">
      {labels.map((l, i) => {
        const done = idx > i || (idx === 3 && i === 3 && !failed);
        const now = idx === i && !(idx === 3 && !failed);
        return (
          <li key={l} className="flex items-center gap-1">
            <span className={`h-1.5 w-1.5 rounded-full ${done ? "bg-win" : now ? "bg-live live-dot" : "bg-line-strong"}`} />
            <span className={done ? "text-fg" : now ? "text-live" : "text-mute"}>{l}</span>
            {i < 3 ? <span className="mx-1 h-px w-4 bg-line" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function Primary({ children, onClick, type = "button", disabled }: { children: React.ReactNode; onClick?: () => void; type?: "button" | "submit"; disabled?: boolean }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} className="h-12 w-full rounded-xl bg-live text-base font-semibold text-bg disabled:opacity-40">
      {children}
    </button>
  );
}
function Secondary({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-10 w-full rounded-xl text-sm text-dim hover:text-fg">
      {children}
    </button>
  );
}

export function TradeDialog(p: TradeDialogProps) {
  const { req, me, step, built, fill, signature, error, signed, amount, balances, elapsedMs } = p;
  // Opened from another wallet's receipt: this order sits opposite (or beside) theirs on the same game.
  const vs = req.kind === "buy" && req.vs ? req.vs : null;
  const owner = req.kind === "buy" ? me : req.position.ownerPubkey;
  const wrongWallet = req.kind !== "buy" && me !== null && me !== owner;
  const o = built?.order;
  const n = Math.max(5, Number(amount) || 0);
  const short = step === "error" && /USDC|JupUSD/.test(error ?? "");
  const canQuote = req.kind === "buy" && (step === "idle" || (step === "error" && !signed));
  // Jupiter takes the whole deposit from one token, so only the larger balance counts.
  const dollars = balances ? Math.max(balances.usdc, balances.jupusd) : null;
  const what = req.kind === "buy" ? req.marketTitle : sideLabel(req.position).what;

  const solscan = signature ? (
    <a className="underline" href={`https://solscan.io/tx/${signature}`} target="_blank" rel="noreferrer">
      Solscan
    </a>
  ) : null;

  let body: React.ReactNode = null;
  let primary: React.ReactNode = null;
  let secondary: React.ReactNode = <Secondary onClick={p.onClose}>Cancel</Secondary>;

  if (!me) {
    body = <p className="mt-4 text-sm text-dim">Connect the wallet that will sign.</p>;
    primary = p.walletButton ?? <WalletMultiButton />;
  } else if (wrongWallet) {
    body = (
      <p className="mt-4 text-sm text-loss">
        This position belongs to {owner?.slice(0, 4)}…{owner?.slice(-4)}. Connect that wallet to trade it.
      </p>
    );
    secondary = <Secondary onClick={p.onClose}>Close</Secondary>;
  } else if (canQuote) {
    body = (
      <form
        id="quote"
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          p.onQuote();
        }}
      >
        {vs ? (
          <p className="mb-3 rounded-lg border border-line bg-raised px-3 py-2 text-xs text-dim">
            Head to head with <span className="num text-fg">{shortKey(vs)}</span>. Their position is real and on-chain; yours will be too.
          </p>
        ) : null}
        <label className="flex flex-col gap-1 text-xs text-dim">
          Stake · min $5 · {what} at {cents(req.kind === "buy" ? req.priceUsd : null)}
          <input
            type="number"
            min={5}
            step={1}
            value={amount}
            onChange={(e) => p.onAmount(e.target.value)}
            className="num h-12 w-full rounded-xl border border-line bg-raised px-3 text-2xl text-fg focus:border-line-strong focus:outline-none"
          />
        </label>
        {balances && dollars !== null && dollars < n ? (
          <p className="mt-2 text-[11px] text-dim">
            You need {fmtUsd(n - dollars)} more. Jupiter takes the whole stake from one token: you hold {fmtUsd(balances.jupusd)} JupUSD and {fmtUsd(balances.usdc)} USDC.
          </p>
        ) : null}
        {step === "error" ? <p className="mt-3 text-sm text-loss">{error}</p> : null}
      </form>
    );
    const shortNow = short || (dollars !== null && dollars < n);
    primary = shortNow ? (
      <TopUpButton usd={n} label={`Swap SOL for ${fmtUsd(n)} and get the quote`} primary onDone={p.onQuote} />
    ) : (
      <Primary type="submit" disabled={Number(amount) < 5}>
        {`Get quote · ${fmtUsd(n)}`}
      </Primary>
    );
    if (!shortNow) {
      secondary = (
        <div className="flex flex-col gap-1">
          <TopUpButton usd={n} label="Only holding SOL? Swap SOL for USDC" onDone={p.onQuote} />
          <Secondary onClick={p.onClose}>Cancel</Secondary>
        </div>
      );
    }
  } else if (step === "building") {
    body = <p className="mt-4 text-sm text-dim">{req.kind === "claim" ? "Building the claim…" : "Getting a quote from Jupiter…"}</p>;
  } else if (step === "review" && built) {
    const sell = o && !o.isBuy;
    // The stake that leaves the wallet: Jupiter's cost figure excludes its fee.
    const allIn = o ? usd(o.orderCostUsd) + usd(o.estimatedTotalFeeUsd) : 0;
    body = (
      <div className="mt-4 space-y-2 rounded-xl border border-line bg-raised p-3">
        {o && o.isBuy ? (
          <>
            <Line k="You pay" v={fmtUsd(allIn)} big />
            <Line k="Pays if right" v={fmtUsd(usd(o.newPayoutUsd))} tone="win" big />
            <Line k="Contracts" v={Number(o.newContractsDecimal).toLocaleString(undefined, { maximumFractionDigits: 2 })} tone="dim" />
            <Line k="Won't fill above" v={`${cents(o.maxBuyPriceUsd)} a contract`} tone="dim" />
            <Line k="Fee, included" v={fmtUsd(usd(o.estimatedTotalFeeUsd))} tone="dim" />
            {built.paidWith ? <Line k="Paid with" v={built.paidWith} tone="dim" /> : null}
            <p className="pt-1 text-[11px] text-mute">A market order: Jupiter&apos;s keeper fills it after you sign, so the price can move a little.</p>
          </>
        ) : sell ? (
          <>
            <Line k="You get at least" v={fmtUsd(usd(o.minSellPriceUsd) * Number(o.contractsDecimal))} big />
            <Line k="Selling" v={`${Number(o.contractsDecimal).toLocaleString(undefined, { maximumFractionDigits: 2 })} contracts`} tone="dim" />
            <Line k="Floor price per contract" v={cents(o.minSellPriceUsd)} tone="dim" />
            <Line k="Slippage allowed" v={`${(o.maxSlippageBps / 100).toFixed(1)}%`} tone="dim" />
            <Line k="Fees, included" v={fmtUsd(usd(o.estimatedTotalFeeUsd))} tone="dim" />
            <p className="pt-1 text-[11px] text-mute">Proceeds arrive as JupUSD, Jupiter&apos;s dollar. The next pick spends it first.</p>
          </>
        ) : (
          <>
            <Line k="You get" v={fmtUsd(usd(built.position?.payoutAmountUsd ?? (req.kind !== "buy" ? req.position.payoutUsd : 0)))} tone="win" big />
            <p className="pt-1 text-[11px] text-mute">$1 per winning contract, no claim fee. Arrives as JupUSD.</p>
          </>
        )}
      </div>
    );
    const label =
      o && o.isBuy
        ? `Sign · pay ${fmtUsd(allIn)}`
        : sell
          ? `Sign · cash out ${fmtUsd(usd(o.minSellPriceUsd) * Number(o.contractsDecimal))}+`
          : `Sign · claim ${fmtUsd(usd(built.position?.payoutAmountUsd ?? (req.kind !== "buy" ? req.position.payoutUsd : 0)))}`;
    primary = <Primary onClick={p.onSign}>{label}</Primary>;
  } else if (step === "signing") {
    body = (
      <p className="mt-4 text-sm text-dim">
        Approve it in your wallet. <span className="text-mute">To stop, reject it there.</span>
      </p>
    );
    secondary = <Secondary onClick={p.onClose}>Hide</Secondary>;
  } else if (step === "submitting" || step === "confirming") {
    body = (
      <p className="mt-4 text-sm text-dim">
        {step === "submitting" ? "Signed. Sending to Jupiter…" : req.kind === "claim" ? "Sent. Waiting for the payout to land…" : "Sent. Jupiter's keeper is filling it, usually a few seconds."}{" "}
        {solscan}
      </p>
    );
    secondary = <Secondary onClick={p.onClose}>Hide · it keeps going</Secondary>;
  } else if (step === "done") {
    const ok = fill !== "failed";
    const headline = !ok ? "Not filled" : req.kind === "claim" ? "Paid" : req.kind === "sell" ? "Cashed out" : "Filled";
    const detail = !ok
      ? "The keeper could not fill it. Nothing was spent beyond network fees."
      : o && o.isBuy
        ? `${fmtUsd(usd(o.orderCostUsd) + usd(o.estimatedTotalFeeUsd))} on ${what}. Pays ${fmtUsd(usd(o.newPayoutUsd))} if right.${elapsedMs ? ` Filled in ${(elapsedMs / 1000).toFixed(elapsedMs < 10_000 ? 1 : 0)}s.` : ""}`
        : req.kind === "sell"
          ? "Proceeds are in your wallet as JupUSD."
          : "The payout is in your wallet as JupUSD.";
    const canShare = ok && req.kind === "buy" && !!req.eventId && !!me;
    const vsHref = ok && req.kind === "buy" && vs && req.eventId && me ? `/vs/${req.eventId}?a=${vs}&b=${me}` : null;
    // The challenge that goes with the link: the stake actually paid, the game, and a dare.
    const paid = o && o.isBuy ? fmtUsd(usd(o.orderCostUsd) + usd(o.estimatedTotalFeeUsd)) : null;
    const challenge =
      req.kind === "buy"
        ? `I've put ${paid ?? "money"} on ${req.isYes ? what : `${what} not winning`}, ${req.eventTitle}. Reckon I'm wrong? Fade me on Evens:`
        : "";
    body = (
      <div className="mt-4">
        <div className={`display text-4xl font-bold leading-none ${ok ? "text-win" : "text-loss"}`}>{headline}</div>
        <p className="mt-2 text-sm text-dim">
          {detail} {solscan}
        </p>
        {ok && vs ? (
          <p className="mt-2 text-sm text-fg">
            Head to head with <span className="num">{shortKey(vs)}</span>. Two wallets, two positions, one game.
          </p>
        ) : null}
        {canShare ? (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-line bg-raised p-3">
            <div className="text-xs text-dim">
              <span className="font-semibold text-fg">Send it to a mate.</span> The link carries this fill, so they can check it on-chain, then back it or fade it.
            </div>
            <ShareButton
              legs={[{ eventId: req.eventId!, marketId: req.marketId, isYes: req.isYes }]}
              owner={me}
              tx={signature}
              text={challenge}
              label="Share"
            />
          </div>
        ) : null}
      </div>
    );
    primary = vsHref ? (
      <a href={vsHref} className="display flex h-12 w-full items-center justify-center rounded-xl bg-live text-base font-semibold text-bg">
        See it head to head
      </a>
    ) : (
      <Primary onClick={p.onClose}>Done</Primary>
    );
    secondary = vsHref ? <Secondary onClick={p.onClose}>Done</Secondary> : null;
  } else if (step === "error") {
    body = <p className="mt-4 text-sm text-loss">{error}</p>;
    if (signed) {
      secondary = <Secondary onClick={p.onClose}>Close</Secondary>;
    } else {
      primary = <Primary onClick={p.onRetry}>Try again</Primary>;
    }
  }

  const showRail = !!me && !wrongWallet && !canQuote && step !== "idle";

  return (
    <div className="w-full max-w-md rounded-2xl border border-line-strong bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-mute">
        {req.kind === "buy" ? req.eventTitle : req.position.eventMetadata.title}
      </div>
      <h3 className="display text-3xl font-bold leading-none">{tradeTitle(req)}</h3>
      {showRail ? <Rail step={step} kind={req.kind} fill={fill} /> : null}
      {body}
      <div className="mt-5 flex flex-col gap-2">
        {primary}
        {secondary}
      </div>
    </div>
  );
}
