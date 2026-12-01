# Solana Requests for Startups: stress test (1 Dec 2026)

Source: https://solana.com/request-for-startups (agent brief at /request-for-startups.md).
The page carries no date. It is an "open call", 11 requests, each voiced by a named person with a video.
Carrot: the Solana Builder Program (grants, GTM, hiring, credits) and "the build challenge is coming next".
The brief tells agents to prefer the smallest composable build and NOT to write an onchain program
when a client integration or backend service does the job. That favours a one-person team.

Scoring lens: can one builder + Claude ship a demo-grade wedge in 2 to 4 weeks, what blocks it
(licensing, custody, regulation, capital), who already owns the space, and would it impress
Builder Program reviewers.

## Verdict table

| # | Request | Voiced by | Solo-buildable | Blockers | Incumbents | Verdict |
|---|---------|-----------|----------------|----------|------------|---------|
| 11 | Game-day mode for prediction markets | Kyle Samani | Yes, frontend + API aggregation | Sports data licensing, user jurisdiction | Closer (live micro-markets), Phantom Predictions, Agg Market/ProphetX, DFlow/Kalshi | **BUILD FIRST** |
| 10 | Startup fundraising discovery | Adam Bergeman (Star.fun) | Yes, offchain index + AI | None hard; data quality | Legends.fun (founder verification only), no one combines GitHub + founder + token | **BUILD (alt)** |
| 8 | AI financial advisor in wallet | Rishin Sharma | Yes, but crowded | Signing/custody UX | Milo, Nansen agent, Solflare AI, Trust Wallet Agent Kit | Maybe, needs sharp wedge |
| 6 | Attention tokens for distribution | Farhaj Mayan (Forma) | Yes, Token-2022 + treasury + creator market | Legal structure of token, attribution | Pump.fun creator fees, creator-coin meta | Maybe, novel, legal risk |
| 2 | AI inference marketplace | Jacob Creech | Gateway yes, verification no | Model-identity verification is unsolved (TEE attestation) | AiMo, DGrid, Intelligence Cubed, Pay.sh | Only as verification/reputation layer |
| 4 | Security for agentic age | Robert Chen (OtterSec) | Tool yes, business hard | Enterprise sales, trust | Range, Blockaid, Hypernative, BlockSec, STRIDE programme | Niche wedge only |
| 9 | Future of stablecoins | Nemil Dalal (YC) | Agent-payment tooling yes; neobank no | Licensing, compliance | Pay.sh, Crossmint, Meow, x402 ecosystem | Avoid unless pure dev tooling |
| 3 | Entertainment finance | Pedro Miranda | Partial | Tokenized stocks blocked for US/UK users, brokerage | Leap (Solana Labs), Ondo, Lava Card | Avoid |
| 1 | Onchain housing futures | Matty Taylor | No | Licensed index data, derivatives regulation, liquidity | Parcl (V4 on Parcl Chain, Polymarket uses its indices) | Avoid |
| 5 | Exotic collectibles | Vibhu Norby | No | Physical custody, vaulting, insurance, redemption | Collector Crypt, Courtyard, Beezie (Brink's), Watch.fun, BAXUS | Avoid |
| 7 | Perps and onchain trading | Toly | No | Capital, liquidity, oracles, liquidation risk | Drift, Jupiter Perps, Hyperliquid | Avoid |

## Why the top two

### 11. Game-day mode (recommended)
- The brief literally says "a polished experience built on top of trading and resolution infrastructure".
  That is a product and design job, not a protocol job.
- Infra already exists on Solana: DFlow tokenizes Kalshi Yes/No positions as SPL tokens, Agg Market
  puts ProphetX's CFTC-regulated sports catalogue on Solana, Polymarket is readable. Positions are
  onchain token balances, so "show all my open positions across games live" is wallet-read + score feed.
- Nobody owns the "fan with many open positions" workflow. Closer builds its own micro-markets,
  Phantom shows positions inside one wallet, neither does cross-venue game-day aggregation.
- Risks: live sports data licence (start with free score APIs, licence later), eligibility and
  jurisdiction (UK user, so read-only aggregation first, trading via the venues' own flows).
- Two-week wedge: connect wallet, read DFlow/Kalshi position tokens, match to live fixtures,
  one screen with exposure, status, resolution countdown. Then "related markets" discovery.
- Kyle Samani is chairman of Forward Industries, the largest SOL treasury company. High visibility.

### 10. Startup fundraising discovery (alternative)
- Pure offchain research index: founder history, shipped products, GitHub activity, token data,
  with every claim linked to a source. Exactly the sort of pipeline the old SAPPR ops-bot was.
- Star.fun is the issuance venue and its founder voiced the request, so building the research
  layer on Star.fun tokens aligns with a willing partner.
- Gap confirmed: Legends.fun does founder verification but is token-free; narrative detectors
  watch GitHub but not founders. No one combines all three.
- Risk: a research tool that looks like investment advice. Keep it "evidence, not scores".

## Things that would kill the weak picks
- Housing: Parcl already has licensed indices and years of liquidity work; a new entrant needs
  data licences and is a derivatives venue in the eyes of regulators.
- Collectibles: the moat is the vault and insurance, not the token. One person cannot run custody.
- Perps venue: capital and liquidity. The honest wedge for a small team is a trading UI or
  infra component, which collapses into "better onchain trading" generic.
- Stablecoin neobank: licences. The only solo-sized piece is agent-payment dev tooling, and
  Pay.sh plus Crossmint already cover it.

## Next steps
1. Pick 11 or 10. Default is 11.
2. Scaffold in this folder: Next.js + @solana/react-hooks, DFlow position reader, live score feed.
3. Apply to the Builder Program once there is a working demo (form linked from the RFS page).
4. Watch for the "build challenge" the page says is coming, likely via Colosseum.

## Findings while building (1 Dec 2026)

- **DFlow/Kalshi is not a viable base any more.** The dev metadata host no longer resolves, production
  returns 403 without a key, and DFlow's docs index and skills repo have dropped every prediction-market
  page (a July 2026 commit even labels a skill "Kalshi-free"). The QuickNode guide is stale.
- **Agg Market** has a real REST API with live scores, but positions are per-user sessions behind an
  app registration, not readable by wallet address.
- **Jupiter Prediction API** is the right base: keyless reads, positions by wallet pubkey with event and
  market metadata attached, a sports category with live and upcoming filters, its own live-score
  endpoint, and a public trades feed. Positions are Jupiter PDAs, not SPL tokens. US and KR IPs blocked.
- Built the read-only game-day board on it; see README.md.
