import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveSlip } from "@/lib/slipResolve";
import { fmtMult, sharePath, slipHeadline, slipMult, type SharedLeg } from "@/lib/share";
import { buildReceipt, isSignature, shortKey, type Receipt } from "@/lib/receipt";
import { buildComboReceipt, type ComboReceipt } from "@/lib/comboReceipt";
import { isPubkey } from "@/lib/jup";
import { cleanTitle, leagueMeta } from "@/lib/leagues";
import { Lockup } from "@/components/Mark";
import { TakeLink } from "@/components/TakeLink";
import { Refresh } from "@/components/Refresh";
import { cents, fmtUsd, usd } from "@/lib/money";

/** Black or off-white text, whichever reads on a team colour. */
function onColor(hex: string | null): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return "#0f1620";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.45 ? "#0f1620" : "#e8ecf2";
}

// Every open resolves the slip from Jupiter for today's price: a blocking route, never prerendered.
export const instant = false;

type Props = PageProps<"/s/[code]">;

function first(v: string | string[] | undefined): string | null {
  return Array.isArray(v) ? v[0] ?? null : v ?? null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { code } = await params;
  const q = await searchParams;
  const legs = await resolveSlip(decodeURIComponent(code));
  if (!legs) return { title: "Slip not found — Evens" };
  const title = `${slipHeadline(legs)} · Evens`;
  const who = first(q.w);
  const tx = first(q.tx);
  // "Backed on-chain" only once Jupiter's index confirms it, same as the page body and the card.
  const order = first(q.o);
  const receipt = legs.length === 1 && who && isPubkey(who) ? await buildReceipt(who, legs[0], isSignature(tx) ? tx : null, legs[0].status === "resolved") : null;
  const combo = legs.length > 1 && who && isPubkey(who) ? await buildComboReceipt(who, legs, tx, order) : null;
  const backed = receipt?.state === "verified" ? `Backed on-chain by ${shortKey(receipt.owner)}. ` : receipt?.state === "settled" ? `Settled. Filled on-chain by ${shortKey(receipt.owner)}. ` : who && isPubkey(who) ? `Shared by ${shortKey(who)}. ` : "";
  const funded = combo?.state === "verified" ? `Backed on-chain by ${shortKey(combo.owner)}. ` : combo?.state === "funded" ? `Combo funded on-chain by ${shortKey(combo.owner)}. ` : who && isPubkey(who) ? `Shared by ${shortKey(who)}. ` : "";
  const description =
    legs.length === 1
      ? `${cleanTitle(legs[0].league, legs[0].eventTitle)} · ${leagueMeta(legs[0].league).name}. ${backed}Back it or fade it on Solana.`
      : legs.map((l) => l.side).join(" + ") + `. Every leg must win. ${funded}Take the slip on Solana.`;
  // The card draws the same receipt check as the page, so the unfurl never claims more than the page does.
  const cq = new URLSearchParams();
  if (who) cq.set("w", who);
  if (tx) cq.set("tx", tx);
  if (order) cq.set("o", order);
  const card = `/s/${code}/card${cq.size ? `?${cq}` : ""}`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: [{ url: card, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

function Leg({ l }: { l: SharedLeg }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="num shrink-0 rounded-md border bg-bg px-2 py-1 text-[11px] font-bold text-fg" style={{ borderColor: l.color ?? "var(--line-strong)" }}>
        {l.abbr ?? l.side}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm text-fg">
          {l.side} {l.isYes ? "to win" : "not to win"}
        </div>
        <div className="truncate text-[11px] text-mute">
          {leagueMeta(l.league).name} · {cleanTitle(l.league, l.eventTitle)}
          {l.isLive ? <span className="ml-1 text-live">live</span> : null}
        </div>
      </div>
      <span className="num shrink-0 text-sm text-dim">
        {Math.round(l.price * 100)}¢ <span className="text-mute">{fmtMult(1 / l.price)}</span>
      </span>
    </li>
  );
}

/** The sharer's position as Jupiter and the chain report it. Never a badge from a signature alone. */
function ReceiptBlock({ r }: { r: Receipt }) {
  const who = shortKey(r.owner);
  if (r.state === "unavailable") {
    return <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">Fill details for {who} are temporarily unavailable.</p>;
  }
  if (r.state === "settled") {
    // The market has resolved and Jupiter has closed the position, so the index cannot vouch for it
    // any more. What remains is the fill: confirmed on-chain, signed by this wallet.
    return (
      <div className="mt-3 rounded-xl border border-line-strong bg-raised p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-semibold text-fg">Settled</div>
          <a className="text-xs text-dim underline" href={`https://solscan.io/tx/${r.tx!.signature}`} target="_blank" rel="noreferrer">
            View fill
          </a>
        </div>
        <p className="mt-2 text-[11px] text-mute">{who} signed the fill, confirmed on Solana. Jupiter has closed the position now the market has resolved.</p>
      </div>
    );
  }
  if (r.state === "no-position") {
    // A transaction this wallet signed minutes ago is on-chain (or landing), but Jupiter's index
    // has no position yet: say exactly that, with no badge, and keep checking. Older transactions
    // get no benefit of the doubt.
    if (r.tx?.recent && (r.tx.state === "ok" || r.tx.state === "pending")) {
      return (
        <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">
          <span className="live-dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-live align-middle" />
          {r.tx.state === "ok" ? `${who} signed a transaction that is confirmed on-chain. Jupiter has not indexed a position on this market yet.` : `${who} signed a transaction that is still landing on-chain.`}{" "}
          <a className="underline" href={`https://solscan.io/tx/${r.tx.signature}`} target="_blank" rel="noreferrer">
            View fill
          </a>
        </p>
      );
    }
    return <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">No position found for {who} on this market.</p>;
  }
  const p = r.position!;
  const tx = r.tx;
  const fillLink =
    tx?.state === "ok" ? (
      <a className="underline" href={`https://solscan.io/tx/${tx.signature}`} target="_blank" rel="noreferrer">
        View fill
      </a>
    ) : (
      <a className="underline" href={`https://solscan.io/account/${p.pubkey}`} target="_blank" rel="noreferrer">
        View position
      </a>
    );
  const txNote =
    tx?.state === "pending" ? "The linked transaction is not on-chain yet." : tx?.state === "failed" ? "The linked transaction failed; the position comes from a different fill." : tx?.state === "other-signer" ? "The linked transaction was not signed by this wallet." : tx?.state === "unavailable" ? "Could not read the transaction right now." : null;
  return (
    <div className="mt-3 rounded-xl border border-win/40 bg-raised p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-win">
          <span className="h-1.5 w-1.5 rounded-full bg-win" />
          Backed on-chain
        </div>
        <span className="text-xs text-dim">{fillLink}</span>
      </div>
      <dl className="num mt-2 grid grid-cols-3 gap-3 text-[11px]">
        <div>
          <dt className="text-[9px] uppercase tracking-wider text-mute">Wallet</dt>
          <dd className="text-fg">{who}</dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-wider text-mute">Stake</dt>
          <dd className="text-fg">{fmtUsd(usd(p.totalCostUsd))}</dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-wider text-mute">Entry</dt>
          <dd className="text-fg">{cents(p.avgPriceUsd)}</dd>
        </div>
      </dl>
      {txNote ? <p className="mt-2 text-[11px] text-mute">{txNote}</p> : null}
    </div>
  );
}

/** The sharer's combo as the chain and Jupiter's order record report it. Never a badge from a signature alone. */
function ComboReceiptBlock({ r }: { r: ComboReceipt }) {
  const who = shortKey(r.owner);
  const fill = r.tx ? (
    <a className="text-xs text-dim underline" href={`https://solscan.io/tx/${r.tx.signature}`} target="_blank" rel="noreferrer">
      View funding
    </a>
  ) : null;
  if (r.state === "unavailable") {
    return <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">Funding details for {who} are temporarily unavailable.</p>;
  }
  if (r.state === "verified") {
    return (
      <div className="mt-3 rounded-xl border border-win/40 bg-raised p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-win">
            <span className="h-1.5 w-1.5 rounded-full bg-win" />
            Backed on-chain
          </div>
          {fill}
        </div>
        <p className="mt-2 text-[11px] text-mute">{who} signed the USDC funding for this combo, confirmed on Solana. Jupiter&apos;s order record lists exactly these legs.</p>
      </div>
    );
  }
  if (r.state === "funded") {
    return (
      <div className="mt-3 rounded-xl border border-line-strong bg-raised p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-semibold text-fg">Combo funded on-chain</div>
          {fill}
        </div>
        <p className="mt-2 text-[11px] text-mute">
          {who} signed the USDC funding for a Jupiter combo, confirmed on Solana. Jupiter&apos;s order record does not list the legs, so the legs above are as {who} shared them.
        </p>
      </div>
    );
  }
  if (r.tx?.recent && (r.tx.state === "ok" || r.tx.state === "pending")) {
    return (
      <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">
        <span className="live-dot mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-live align-middle" />
        {r.tx.state === "ok" ? `${who} signed a transaction that is confirmed on-chain, but it is not a Jupiter combo funding for these legs.` : `${who} signed a transaction that is still landing on-chain.`} {fill}
      </p>
    );
  }
  return <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-dim">No combo found for {who} on these legs.</p>;
}

export default async function SharePage({ params, searchParams }: Props) {
  const { code } = await params;
  const q = await searchParams;
  const legs = await resolveSlip(decodeURIComponent(code));
  if (!legs) notFound();
  const single = legs.length === 1;
  const m = slipMult(legs);
  const settled = legs.some((l) => l.status !== "open");
  const who = first(q.w);
  const sig = first(q.tx);
  const order = first(q.o);
  const receipt = single && who ? await buildReceipt(who, legs[0], isSignature(sig) ? sig : null, legs[0].status === "resolved") : null;
  const combo = !single && who && isPubkey(who) ? await buildComboReceipt(who, legs, sig, order) : null;
  const verified = receipt?.state === "verified";
  const vsOwner = verified ? receipt!.owner : null;
  const vs = vsOwner ? `&vs=${vsOwner}` : "";
  const takeCode = decodeURIComponent(code);
  const takeHref = single ? `/?slip=${encodeURIComponent(takeCode)}${vs}` : `/chaos?slip=${encodeURIComponent(takeCode)}`;
  const fade = single && legs[0].fade ? legs[0].fade : null;
  const fadeCode = fade ? sharePath([fade]).slice(3) : null;
  const fadeHref = fadeCode ? `/?slip=${encodeURIComponent(fadeCode)}${vs}` : null;
  const sharer = verified ? shortKey(receipt!.owner) : "They";
  // Waiting on the chain or the index: re-check every few seconds until the receipt settles.
  const settling =
    (!!receipt && !verified && (receipt.state === "unavailable" || (!!receipt.tx?.recent && receipt.tx.state !== "failed" && receipt.tx.state !== "other-signer"))) ||
    (!!combo && combo.state !== "verified" && combo.state !== "funded" && (combo.state === "unavailable" || (!!combo.tx?.recent && combo.tx.state === "pending")));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-12 pt-5">
      {settling ? <Refresh everyMs={5_000} /> : null}
      <header className="flex items-center justify-between">
        <Link href="/" className="leading-none">
          <Lockup size={22} />
        </Link>
        <span className="text-[11px] uppercase tracking-widest text-mute">{verified || combo?.state === "verified" ? "Receipt" : combo?.state === "funded" ? "Funded combo" : "Shared slip"}</span>
      </header>

      <section className="mt-6 rounded-2xl border border-line-strong bg-card p-5">
        <div className="text-[11px] uppercase tracking-widest text-mute">{single ? "One pick" : `${legs.length} legs · all must win`}</div>
        <h1 className="display mt-1 text-4xl font-bold leading-none">{slipHeadline(legs)}</h1>
        <ul className="mt-3 divide-y divide-line">
          {legs.map((l) => (
            <Leg key={l.marketId} l={l} />
          ))}
        </ul>
        {receipt ? <ReceiptBlock r={receipt} /> : null}
        {combo ? <ComboReceiptBlock r={combo} /> : null}
        <div className="num mt-3 flex items-end justify-between border-t border-line pt-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-mute">$10 pays</div>
            <div className="text-3xl font-semibold text-fg">{fmtUsd(10 * m)}</div>
          </div>
          <div className="text-right text-xs text-dim">{fmtMult(m)} · prices move until it fills</div>
        </div>
      </section>

      {settled ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-3 text-center text-sm text-dim">This slip has a leg that is no longer open.</p>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          {single && fade && fadeHref ? (
            <>
              <p className="text-center text-[11px] uppercase tracking-widest text-mute">
                {sharer} backed {legs[0].side}. Your call.
              </p>
              <TakeLink
                href={takeHref}
                code={takeCode}
                vs={vsOwner}
                className="display flex h-14 items-center justify-center rounded-xl border-2 text-2xl font-bold"
                style={{ background: legs[0].color ?? "var(--live)", borderColor: legs[0].color ?? "var(--live)", color: onColor(legs[0].color) }}
              >
                Back {legs[0].side} too
              </TakeLink>
              <TakeLink
                href={fadeHref}
                code={fadeCode!}
                vs={vsOwner}
                className="display flex h-16 flex-col items-center justify-center rounded-xl border-2 leading-none"
                style={{ background: fade.color ?? "var(--raised)", borderColor: fade.color ?? "var(--line-strong)", color: onColor(fade.color) }}
              >
                <span className="text-2xl font-bold">Fade {legs[0].side}</span>
                <span className="mt-1 text-sm font-semibold opacity-80">back {fade.side}</span>
              </TakeLink>
              {verified ? <p className="text-center text-[11px] text-mute">Your order is a separate position on the same market, filled by Jupiter from your own wallet.</p> : null}
            </>
          ) : (
            <TakeLink href={takeHref} code={takeCode} vs={vsOwner} className="display flex h-14 items-center justify-center rounded-xl bg-live text-2xl font-bold text-bg">
              {single ? `Back ${legs[0].side}` : "Take this slip"}
            </TakeLink>
          )}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] leading-relaxed text-mute">
        Prices come from Jupiter&apos;s prediction markets on Solana and you trade from your own wallet, from $5. Not available from the US or South Korea, and not financial advice.
      </p>
    </main>
  );
}
