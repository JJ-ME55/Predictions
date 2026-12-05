// What is next after the hackathon build. Honest roadmap, not features pretending to exist.
const ITEMS: { title: string; body: string }[] = [
  { title: "Share a slip", body: "A card for your pick or combo, with a link that opens the same slip for whoever taps it." },
  { title: "Follow bettors", body: "Positions are public on-chain. Follow a wallet and see its picks as they land." },
  { title: "Leaderboard", body: "Ranked by settled P&L over a day, a week, a season. Every number provable on Solana." },
  { title: "More markets per game", body: "Spreads, totals and player props where Jupiter prices them, in the same ticket." },
];

export function ComingSoon() {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="display text-2xl font-bold leading-none">Coming soon</h2>
        <span className="text-xs text-mute">after the hackathon</span>
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {ITEMS.map((it) => (
          <li key={it.title} className="rounded-xl border border-dashed border-line px-4 py-3">
            <div className="text-sm font-semibold text-fg">{it.title}</div>
            <p className="mt-0.5 text-xs leading-relaxed text-dim">{it.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
