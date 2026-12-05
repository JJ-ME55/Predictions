import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveSlip } from "@/lib/slipResolve";
import { fmtMult, sharePath, slipHeadline, slipMult, type SharedLeg } from "@/lib/share";
import { cleanTitle, leagueMeta } from "@/lib/leagues";
import { Lockup } from "@/components/Mark";
import { fmtUsd } from "@/lib/money";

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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const legs = await resolveSlip(decodeURIComponent(code));
  if (!legs) return { title: "Slip not found — Evens" };
  const title = `${slipHeadline(legs)} · Evens`;
  const description =
    legs.length === 1
      ? `${cleanTitle(legs[0].league, legs[0].eventTitle)} · ${leagueMeta(legs[0].league).name}. Back it or fade it on Solana.`
      : legs.map((l) => l.side).join(" + ") + ". Every leg must win. Take the slip on Solana.";
  return { title, description, openGraph: { title, description, type: "website" }, twitter: { card: "summary_large_image", title, description } };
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

export default async function SharePage({ params }: Props) {
  const { code } = await params;
  const legs = await resolveSlip(decodeURIComponent(code));
  if (!legs) notFound();
  const single = legs.length === 1;
  const m = slipMult(legs);
  const settled = legs.some((l) => l.status !== "open");
  const takeHref = single ? `/?slip=${encodeURIComponent(code)}` : `/chaos?slip=${encodeURIComponent(code)}`;
  const fade = single && legs[0].fade ? legs[0].fade : null;
  const fadeHref = fade ? `/?slip=${encodeURIComponent(sharePath([fade]).slice(3))}` : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-12 pt-5">
      <header className="flex items-center justify-between">
        <Link href="/" className="leading-none">
          <Lockup size={22} />
        </Link>
        <span className="text-[11px] uppercase tracking-widest text-mute">Shared slip</span>
      </header>

      <section className="mt-6 rounded-2xl border border-line-strong bg-card p-5">
        <div className="text-[11px] uppercase tracking-widest text-mute">{single ? "One pick" : `${legs.length} legs · all must win`}</div>
        <h1 className="display mt-1 text-4xl font-bold leading-none">{slipHeadline(legs)}</h1>
        <ul className="mt-3 divide-y divide-line">
          {legs.map((l) => (
            <Leg key={l.marketId} l={l} />
          ))}
        </ul>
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
              <p className="text-center text-[11px] uppercase tracking-widest text-mute">They backed {legs[0].side}. Your call.</p>
              <Link
                href={takeHref}
                className="display flex h-14 items-center justify-center rounded-xl border-2 text-2xl font-bold"
                style={{ background: legs[0].color ?? "var(--live)", borderColor: legs[0].color ?? "var(--live)", color: onColor(legs[0].color) }}
              >
                Back {legs[0].side} too
              </Link>
              <Link
                href={fadeHref}
                className="display flex h-16 flex-col items-center justify-center rounded-xl border-2 leading-none"
                style={{ background: fade.color ?? "var(--raised)", borderColor: fade.color ?? "var(--line-strong)", color: onColor(fade.color) }}
              >
                <span className="text-2xl font-bold">Fade {legs[0].side}</span>
                <span className="mt-1 text-sm font-semibold opacity-80">back {fade.side}</span>
              </Link>
            </>
          ) : (
            <Link href={takeHref} className="display flex h-14 items-center justify-center rounded-xl bg-live text-2xl font-bold text-bg">
              {single ? `Back ${legs[0].side}` : "Take this slip"}
            </Link>
          )}
        </div>
      )}

      <p className="mt-6 text-center text-[11px] leading-relaxed text-mute">
        Prices come from Jupiter&apos;s prediction markets on Solana and you trade from your own wallet, from $5. Not available from the US or South Korea, and not financial advice.
      </p>
    </main>
  );
}
