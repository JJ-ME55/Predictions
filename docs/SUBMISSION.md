# Hackathon submission: Evens

Solana Foundation "Perps and Prediction Markets" hackathon, 1 to 8 December 2026.
Submit at https://hackathons.solana.com/hackathons/perps-and-prediction-markets/submit before Tue 8 Dec, 4:00pm ET.
Submissions can be edited until the deadline.

## Project name

Evens

## One line

Pick a side on any live game in one swipe. Prediction markets for people watching the match, not the order book.

## Links

- Live app: https://playevens.vercel.app (gameday-sigma.vercel.app is the same deployment)
- Chaos mode (the swipe feed): https://playevens.vercel.app/chaos
- Head to head, the two real positions from the film: https://playevens.vercel.app/vs/POLY-1473808?a=C7PoJnGbyo3BzjipYvp8m9PgycwVUKyJk96cCLSkSdWS&b=6KjnfNTWvjQrtH9mmWPhU1Y1J8ToV3pVxEZDqHvJWJMG&ta=C7CeBpgRTcmYGHWvimBjDB1M2kReFiCnYJTzDtKaExQimCsLUut1vsJ7WgqSyYa5MxRGrfyfzju3hjvJ9ksQEvV&tb=5cnTSFWoDq55ysjamVpoh8PgB3mUWqspeckSKTZYNd6kPiGHmnThMEUH3QntJ7AMMjT2Gvi2cQFwr7gTZkeKYMiQ
- Source: https://github.com/JJ-ME55/Predictions
- Demo video (2:08): https://youtu.be/9YhEZl6AccI
- X: https://x.com/play_evens

## Description

Prediction markets have the liquidity but not the fan. A sports fan with money on tonight's game wants three things from their phone: am I winning, what does it pay, and what else is on. Every prediction-market app answers those with a market name, a probability and a form.

Evens is the fan's layer on top of Jupiter Prediction markets on Solana (which aggregate Polymarket and Kalshi onchain).

**Chaos mode** is a full-screen swipe feed of every live game across 18 leagues in six sports (football, American football, basketball, ice hockey, fighting, tennis), ordered by what ends first. Each card is a ticket: the two teams, the score, a plain sentence ("You're picking that COV or IPS will win, live, 1H 12"), and what $5 pays on each side. Swipe right or left to back a side, up to skip, tap for the draw. Each swipe is a real Jupiter market order, built server-side, signed in the user's wallet (Phantom, Solflare, Backpack) and filled by Jupiter's keeper, with the fill tracked on the card. Stake is set once ($5, $10, $25), there is a session cap, and real trading has to be armed with a hold. Without a wallet the same feed runs against a demo ledger so anyone can try it.

**The board** shows every sports position a wallet holds next to the live score, grouped by game, with unrealised PnL in dollars, cash-out and claim from the card, and the other games on now in the leagues you follow. You can watch any wallet, or pick a fan who just traded a live game.

**Receipts and head to head.** Every fill produces a share link carrying the wallet and the transaction signature. The share page checks both against Jupiter's positions index and the chain before it says "Backed on-chain", and offers the recipient Back (same side) or Fade (the opposing side) from their own wallet. Two wallets on one game get a head-to-head page with both positions, Jupiter's live marks and the score. The film shows this end to end with two real wallets on Tottenham v Arsenal, 6 December: C7Po…SdWS backed Arsenal (tx C7CeBpgR…ksQEvV) and 6Kjn…WJMG took the other side from the shared link (tx 5cnTSFWo…KYMiQ), both on mainnet.

Everything that moves money is signed in the user's wallet. The server only builds and relays transactions. A wallet holding SOL but no USDC can top up through Jupiter Swap from the stake sheet.

## Why Solana

Jupiter's Prediction API gives one keyless read for positions, scores, markets and prices, and returns unsigned transactions for orders, so a one-person team can ship a consumer trading front-end in a week without running infrastructure. Fills land in seconds, which is what a swipe-per-bet interface needs; nothing about this would work on a chain where a fill takes a minute.

## Built during the hackathon

All of it. The repository's first commit is 1 December 2026, the day the hackathon opened. In order:

1. The board: positions grouped by game with live scores, totals, buy/sell/claim through unsigned Jupiter transactions signed in wallet-adapter, deployed to Vercel.
2. Chaos mode: the swipe feed, demo ledger, real-order queue with fill tracking, stake and session cap, hold-to-arm.
3. Ticket card design with team crests, league logos and a plain-English sentence; natural kickoff times in the viewer's own zone.
4. League picker and ending-first ordering; home page opens on live games with prices before any wallet is connected.
5. Combo slip: swipes in combo mode build legs, priced and placed as one Jupiter combo order.
6. Brand: the product became Evens on 2 December, with a slate and floodlight-orange system, scoreboard type, an equals-sign mark drawn in Affinity, team crests and colour washes on every card, and both light and dark modes.
7. League catalogue: 18 leagues across six sports with favourites, a first-visit picker, and ending-first ordering across all of them.
8. SOL to USDC top-up through Jupiter Swap, so a fresh wallet can place its first $5 without leaving the app.
9. Share receipts (6 December): share links carry wallet and signature; the share page verifies the position against Jupiter's index and the transaction against the chain before showing "Backed on-chain", with pending, failed and wrong-signer states named.
10. Back or Fade from a shared pick, and the head-to-head page for two wallets on one game, with Jupiter's live marks and the score.
11. Share and head-to-head links unfurl as ticket cards on X, drawn from the same on-chain checks; settled games show the result and the fill transaction.
12. The product film: two real mainnet fills on Tottenham v Arsenal, recorded 6 December, with the Solscan proofs on screen.

Open-source components: Next.js, TanStack Query, Solana wallet-adapter. League and team logos are from the leagues and from Polymarket's market images.

## Team

Solo.

## Built with

Next.js 16, React 19, TypeScript, Tailwind v4, TanStack Query, @solana/wallet-adapter, @solana/web3.js, Jupiter Prediction API, Vercel (functions pinned to London, since Jupiter blocks US IPs).

## Known limits

- Jupiter's Prediction API is not available from the United States or South Korea; the app proxies through a London function but the API's own geoblock still applies to the wallet-signing path.
- Orders are keeper-filled market orders; price can move between the card and the fill.
- Minimum order is $5, set by Jupiter.
