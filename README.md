# Game Day

One live board for every sports prediction-market position a wallet holds on Solana, next to the score.

Live: https://gameday-sigma.vercel.app (functions pinned to London, since Jupiter blocks US IPs; see `vercel.json`).

Built against Solana's [Requests for Startups](https://solana.com/request-for-startups) request
"Game-day mode for prediction markets" (Kyle Samani): *show open positions across games in one
readable live view, connect discovery to the games a fan follows, keep exposure easy to understand.*

## What it does

- Connect a wallet (Phantom, Solflare, Backpack via Wallet Standard) or paste any address, or pick a
  "fan in a live game" (wallets that just traded a live match).
- Groups the wallet's open positions by game. Live games first, then upcoming by kickoff, then
  resolving and final.
- Each card: league, live status and period, score, every held side with contracts, entry → mark,
  unrealised PnL, at-risk and payout. "More on this game" lists the other open markets on that event.
- Totals bar: games, live now, at risk, mark value, unrealised, if-all-win, claimable.
- "More in …" strip: live and upcoming games in the leagues the wallet already follows, round-robin
  across leagues so one busy league does not crowd out the rest.
- Non-sports positions are tucked into a collapsed list.

### Trading

- **Buy** from any chip under "More on this game": pick YES or NO, enter USDC (min $5), review the
  quote (cost, contracts, max price, payout, fees), sign in your wallet, submit.
- **Sell** a held position in one click (sells every contract; the quote shows the floor price and
  the slippage Jupiter allows, 25% by default).
- **Claim** settled positions when the card shows a claim button.

Flow: `POST /orders` or `DELETE /positions/{id}` or `POST /positions/{id}/claim` returns an unsigned
versioned transaction → wallet-adapter `signTransaction` → `POST /execute` with the order's
`execution.context` → poll `GET /orders/status/{orderPubkey}` until `filled` or `failed`. The connected
wallet must be the position owner; `requiredSigners` is checked before signing. Orders are keeper-filled
market orders, so the price can move between quote and fill.

Everything that moves money is signed in the user's wallet. The server routes only build and relay.

## Data

Everything comes from the [Jupiter Prediction API](https://developers.jup.ag/docs/prediction) (beta),
which aggregates Polymarket and Kalshi markets onchain on Solana:

| Need | Endpoint |
| --- | --- |
| Wallet positions | `GET /positions?ownerPubkey=` (positions carry event and market metadata) |
| Live scores | `GET /events/scores?eventIds=` |
| Discovery | `GET /events?category=sports&subcategory=nfl&filter=live\|upcoming` |
| Other markets on a game | `GET /events/{id}?includeMarkets=true` |
| Fans in live games | `GET /trades` filtered to live sports events |

The Next.js route handlers in `src/app/api/*` proxy these with a small in-memory TTL cache, because
the keyless tier is 0.5 requests per second (a free key from the Jupiter portal lifts it to 1 rps).
Polling is client-side with TanStack Query: positions every 30 s, scores every 15 s.

Caveats: the API blocks US and South Korea IPs. Positions are Jupiter program accounts (PDAs), not
SPL tokens, so this reads Jupiter's index rather than token balances.

## Run

```bash
npm install
cp .env.example .env.local   # optional: JUP_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # pure grouping logic
```

## Layout

- `src/lib/gameday.ts` – pure grouping, status and totals logic (tested in `gameday.test.ts`)
- `src/lib/jup.ts` – server-only Jupiter client with TTL cache
- `src/hooks/useGameday.ts` – queries and derived board
- `src/hooks/useTrade.ts` – build → sign → execute → poll state machine
- `src/app/api/trade/*` – order, close, claim, execute, status proxies (no caching, input-validated)
- `src/components/*` – Board, WalletBar, Totals, GameCard, RelatedStrip
- `docs/RFS-STRESS-TEST.md` – why this request, and what was ruled out

## Next

1. Push alerts when a held game goes live or a position flips.
2. League-aware layout (quarters/halves/sets) and a TV-style full-screen mode.
3. Buy from the "More in …" strip, not only from held games.
4. Apply to the Solana Builder Program with the demo.
