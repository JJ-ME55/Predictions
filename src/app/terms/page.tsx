import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms — Game Day" };

export default function Terms() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 text-sm leading-relaxed text-dim sm:px-6">
      <Link href="/" className="text-xs text-mute hover:text-fg">
        ← Back to the board
      </Link>
      <h1 className="display mt-4 text-3xl font-bold text-fg">Terms</h1>
      <p className="mt-2 text-xs text-mute">Last updated 1 December 2026</p>

      <h2 className="display mt-8 text-lg font-semibold text-fg">What Game Day is</h2>
      <p className="mt-2">
        Game Day is an interface. It reads prediction-market positions and scores from Jupiter&apos;s Prediction API and
        shows them grouped by game. It does not hold funds, keys, or positions, and it does not run a market.
      </p>

      <h2 className="display mt-8 text-lg font-semibold text-fg">Trading</h2>
      <p className="mt-2">
        Buy, sell and claim actions build a transaction through Jupiter and hand it to your wallet. Nothing happens unless
        you sign it. Orders are market orders filled by Jupiter&apos;s keeper; the price shown in the quote can move before the
        fill, within the slippage Jupiter allows. Fees are Jupiter&apos;s and the underlying venue&apos;s. Game Day charges no
        fee today.
      </p>

      <h2 className="display mt-8 text-lg font-semibold text-fg">Eligibility</h2>
      <p className="mt-2">
        Jupiter&apos;s Prediction API is not available from the United States or South Korea, and prediction markets may be
        restricted where you live. You are responsible for checking that you can lawfully use them.
      </p>

      <h2 className="display mt-8 text-lg font-semibold text-fg">No advice, no guarantees</h2>
      <p className="mt-2">
        Nothing on Game Day is financial advice. Scores, prices, profit and loss, best and worst case figures come from
        third-party data and can be late, wrong, or missing. Use them as a convenience, not as the record. Game Day is
        provided as is, without warranty.
      </p>

      <h2 className="display mt-8 text-lg font-semibold text-fg">Privacy</h2>
      <p className="mt-2">
        Game Day stores the wallet address you are viewing in your browser only. It uses Vercel Analytics for anonymous
        page-view counts. No accounts, no cookies for tracking, no sale of data.
      </p>
    </main>
  );
}
