# Evens

Jupiter's sports prediction markets laid out like a fixture list. Back a side from $5 in your own
wallet, send the pick to a mate as a receipt they can check on-chain, and let them take the other
side. Both positions then sit next to the live score.

Live: https://playevens.vercel.app (gameday-sigma.vercel.app is the same deployment; functions pinned to London, since Jupiter blocks US IPs; see `vercel.json`).

Built for the Solana *Perps and Prediction Markets* hackathon (1–8 December 2026). What was there
before and what was built during the week is listed under [Hackathon work](#hackathon-work).
Film: https://youtu.be/9YhEZl6AccI. X: https://x.com/play_evens.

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

## Jupiter integration and transaction flow

Everything that moves money is a Solana transaction built by Jupiter, signed in the user's wallet
and relayed by this app. The server never sees a key and never holds funds.

### Single orders

1. `POST /api/trade/order` checks the wallet's USDC and JupUSD balances on an RPC (`src/lib/balances.ts`),
   picks the mint that covers the stake, and calls Jupiter `POST /orders` with `ownerPubkey`,
   `marketId`, `isYes`, `isBuy: true`, `depositAmount` (micro-dollars) and `depositMint`. The
   response carries the quote (cost, contracts, max price, payout, fees) and one unsigned
   versioned transaction.
2. The browser deserialises it, checks `requiredSigners` contains the connected wallet, and signs
   with wallet-adapter `signTransaction` (`src/hooks/useTrade.ts`).
3. `POST /api/trade/execute` relays the signed bytes and the build's `execution.context` to
   Jupiter `POST /execute`, which returns the signature.
4. The browser polls `GET /api/trade/status?order=` (Jupiter `GET /orders/status/{orderPubkey}`,
   cached 1.5 s) until `filled` or `failed`. It is a keeper-filled market order: the price can move
   between the quote and the fill, and a fill can fail, in which case nothing beyond network fees
   was spent. The dialog says both.

Sells (`DELETE /positions/{pubkey}`) and claims (`POST /positions/{pubkey}/claim`) follow the same
build → sign → execute path; claims have no order account to poll.

### Combos (multi-leg orders)

Combos use `POST /combos/orders`, `POST /combos/execute` and `GET /combos?ownerPubkey=`
(`src/app/api/combo/*`, `src/hooks/useCombo.ts`). As of 6 December 2026 these are not in Jupiter's
public reference, which lists 27 prediction endpoints and no combo endpoint; they were found from
Jupiter's own app and behave like the single-order ones. `POST /combos/orders` takes `ownerPubkey`,
`depositMint` (USDC), `depositAmount` and `legs: [{ marketId, side: "yes" | "no" }]` (2 to 10
distinct markets), and returns a quote (payout if every leg wins, expiry) plus one unsigned USDC
funding transaction. Signing and relaying is one transaction; the legs are a single combo
position on Jupiter's side, not separate fills, and `GET /combos` returns it with its payout.
Because the endpoints are undocumented, their shape is treated as unstable: every response field
the app reads is optional-chained and a missing one degrades to "quote unavailable", never to a
wrong number.

### Share receipts

A share link is `/s/<eventId>:<marketId>[.n]?w=<wallet>&tx=<signature>`: the slip, the wallet
that holds it and the fill signature the browser got back from `/execute`. The share page
(`src/lib/receipt.ts`) runs two independent checks before it shows **Backed on-chain**:

- Jupiter `GET /positions?ownerPubkey=` holds a position for that wallet on that market and side.
  Stake and entry price are read from that position, never from the link.
- `getTransaction` on an RPC returns the signature as confirmed, with no error, and with that
  wallet among the signers.

Two real receipts from the film, Tottenham v Arsenal on 6 December 2026 (event `POLY-1473808`):

- Wallet `C7PoJnGbyo3BzjipYvp8m9PgycwVUKyJk96cCLSkSdWS` backed Arsenal, $5, one signature:
  [`C7CeBpgRTcmYGHWvimBjDB1M2kReFiCnYJTzDtKaExQimCsLUut1vsJ7WgqSyYa5MxRGrfyfzju3hjvJ9ksQEvV`](https://solscan.io/tx/C7CeBpgRTcmYGHWvimBjDB1M2kReFiCnYJTzDtKaExQimCsLUut1vsJ7WgqSyYa5MxRGrfyfzju3hjvJ9ksQEvV),
  position account `CqArc8erzHhBcg5yCgYWS4cNLkZbwvQuZyqky8G6RrW2`.
- Wallet `6KjnfNTWvjQrtH9mmWPhU1Y1J8ToV3pVxEZDqHvJWJMG` opened the shared link and took the other side,
  USDC swap and position in one signature:
  [`5cnTSFWoDq55ysjamVpoh8PgB3mUWqspeckSKTZYNd6kPiGHmnThMEUH3QntJ7AMMjT2Gvi2cQFwr7gTZkeKYMiQ`](https://solscan.io/tx/5cnTSFWoDq55ysjamVpoh8PgB3mUWqspeckSKTZYNd6kPiGHmnThMEUH3QntJ7AMMjT2Gvi2cQFwr7gTZkeKYMiQ),
  position account `FJstT2ZpgiFyKd6bff1VDeLrHb2s9jJLjPYxFrd27hY7`.
- The game resolved 1-1 on 6 December. Resolved positions leave Jupiter's index and their accounts
  close on-chain, so both pages now show **Settled** with the fill transaction instead of the badge:
  the index can no longer vouch for the position, only the signed fill remains. Share and head-to-head
  links unfurl as a card (`/s/<code>/card`, `/vs/<eventId>/card`) drawn from the same checks.
- Head to head: [/vs/POLY-1473808?a=C7Po…&b=6Kjn…](https://playevens.vercel.app/vs/POLY-1473808?a=C7PoJnGbyo3BzjipYvp8m9PgycwVUKyJk96cCLSkSdWS&b=6KjnfNTWvjQrtH9mmWPhU1Y1J8ToV3pVxEZDqHvJWJMG&ta=C7CeBpgRTcmYGHWvimBjDB1M2kReFiCnYJTzDtKaExQimCsLUut1vsJ7WgqSyYa5MxRGrfyfzju3hjvJ9ksQEvV&tb=5cnTSFWoDq55ysjamVpoh8PgB3mUWqspeckSKTZYNd6kPiGHmnThMEUH3QntJ7AMMjT2Gvi2cQFwr7gTZkeKYMiQ).

A signature alone never produces the badge. Pending, failed, other-signer and unavailable
states are each named on the page. If the transaction cannot be read, the page still links the
position account on Solscan, which is Jupiter's PDA for it.

#### Combo receipts

A shared combo carries the same wallet and signature plus Jupiter's order id:
`/s/<leg>,<leg>…?w=<wallet>&tx=<funding signature>&o=<order id>`. A combo is one order on
Jupiter's side funded by a single USDC transfer the wallet signs (memo `jup:combo-funding:v1:…`),
and `GET /combos?ownerPubkey=` lists combo positions by id only, so `src/lib/comboReceipt.ts`
checks the funding transaction (confirmed, succeeded, signed by the wallet, carrying the combo
memo) and the order record at `GET /combos/orders/<id>` (exists, not awaiting funding or failed,
owned by the wallet where the record says). **Backed on-chain** needs the order record to list
exactly the shared legs; when it does not list legs the page says **Combo funded on-chain** and
that the legs are as shared. The leg-level check is written against the record's shape as far as
it is documented and has not yet been exercised on a funded order.

### The tape

`/tape` is every real fill on a live sports game from Jupiter's public `GET /trades` feed, newest
first (`src/lib/tape.ts`). Each row links to the wallet's board (`/?w=`) and to a receipt for the
pick; when two different wallets have filled on the same game the rows link to the head-to-head
page for that pair, the newest fill against the newest fill on the other side. The feed ignores
wallet filters and only holds the last hundred trades, so there is no per-wallet history or record.
Long-tail leagues (ITF, ATP doubles, Setka Cup, the Indian Super League and so on) are named in
`src/lib/leagues.ts` without joining the fixture list. `/tape/card` is the unfurl image.

Jupiter's positions index can trail the chain by a few seconds after a fill. When the linked
transaction is confirmed, signed by that wallet and under fifteen minutes old, but the index has
no matching position yet, the page says exactly that, shows no badge, and re-checks every five
seconds. An older transaction with no position reads as "No position found".

Each order also posts one line to `/api/fill` (kind, outcome, milliseconds from wallet approval
to fill, cost, signature) which goes to the server log. No wallet address, no database; it is
how the fill times quoted here were measured.

### Head to head

`/vs/<eventId>?a=<wallet>&b=<wallet>` reads both wallets' positions on that event from the same
positions index, with Jupiter's own `valueUsd`, `pnlUsd` and `payoutUsd` per position, and the
live score from `GET /events/scores`. The relationship line ("Opposite sides of the same
market", "Opposite teams to win", "Same side") is only printed when the market ids and sides make
it certain. The two positions are separate orders on Jupiter's book; nothing is matched between
the wallets, and the page says so. While one named wallet has nothing indexed on the game the
page re-checks every five seconds. `/vs/<eventId>/card?a=&b=` draws the card image for the link,
from the same index.

### Rate limits and caching

The keyless tier is 0.5 requests per second (1 with a free key). `src/lib/jup.ts` serialises
outgoing calls with a 150 ms gap, caches by URL with a per-call TTL, dedupes in-flight requests
and keeps a last-good copy for ten minutes so a 429 degrades to slightly old data. Write calls
(`jupSend`) are never cached.

### Known limitations

- Fills are not guaranteed; a NOT FILLED is a real outcome and is shown as one.
- The share link carries the signature as a claim; the proof is the two checks above.
- Jupiter's trade records carry no signature, so a receipt shared from the positions board links
  the position account rather than the fill transaction.
- The public RPC is used by default for `getTransaction`; set `SOLANA_RPC` for anything busier.
- Jupiter blocks US and South Korean IPs, so the app is unavailable there.
- Wallet scanners flag the Vercel domains: Solflare hard-blocks every transaction with "Scam site
  detected" (Blowfish verdict, false-positive appeal filed 6 December 2026), Backpack warns at
  connect and lets you proceed. The transactions are Jupiter's own order bytes, unchanged. The
  recording was made with Backpack.

A real mainnet fill and its receipt: _added after the recording on 6 December_.

## Hackathon work

The first commit landed 1 December 2026 at 14:33 UTC, half an hour before the hackathon's
launch post, as "Game Day": a read-only board of a wallet's positions next to the score, with
buy, sell and claim through Jupiter. Everything after is hackathon work:

- Chaos swipe feed (one game per card, swipe to back a side) and the combo builder on Jupiter's
  combo endpoints.
- Share links, the share page with Back / Fade for the recipient, and the share card image.
- Share receipts verified against Jupiter's index and the chain; the head-to-head page.
- Favourites, league filters, the fixture-list board, brand, copy and the product film:
  https://youtu.be/9YhEZl6AccI (2:08).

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
- `src/hooks/useCombo.ts`, `src/app/api/combo/*` – combo quote, execute and listing
- `src/lib/share.ts`, `src/lib/slipResolve.ts`, `src/lib/receipt.ts` – share codes, slip resolution, receipt verification
- `src/app/s/[code]` – share page and card image; `src/app/vs/[eventId]` – head to head
- `src/app/api/trade/*` – order, close, claim, execute, status proxies (no caching, input-validated)
- `src/components/*` – Board, WalletBar, Totals, GameCard, RelatedStrip
- `docs/RFS-STRESS-TEST.md` – why this request, and what was ruled out

## Next

1. Push alerts when a held game goes live or a position flips.
2. League-aware layout (quarters/halves/sets) and a TV-style full-screen mode.
3. Buy from the "More in …" strip, not only from held games.
4. Apply to the Solana Builder Program with the demo.
