# Evens product film · scene board v3 (approved in principle, nothing recorded yet)

One journey: a fan finds a game, backs a side for real, shares the pick, a second wallet opens
it and takes the other side for real, and both positions sit next to the live score.

Master 1920×1080, 30fps, about 1:50, plus a 9:16 cut for X and TikTok from the same footage.
Phone footage captured at 3× device pixels, in a designed phone frame. Browser footage at
1920 wide. Transitions say where the user is going, 0.5–1.0s. Music: your track, cut to its
beat grid. Sound: crowd atmos at the open, swipe whoosh, ticket pull, notification ping, one
confirmation hit per real fill.

## Recording day

Sunday 6 December. Fixes deploy Saturday, you record Sunday with the fixed build.
Game: Tottenham v Arsenal, 16:30 UK (both takes 16:45–17:05; Wallet A backs Arsenal, Wallet B
fades to Spurs). Backup same day: seven NFL games at 18:00 UK. Hook line for today: "My mate
thinks Arsenal win at Spurs today. I think he's wrong. So now we've both got a fiver on it."
Record both takes
between 15 and 35 minutes into a game, within five minutes of each other, away from the
final whistle. Backup: Monday night NBA/NFL, still a full day before the Tuesday deadline.
Fallback on camera: if take 2 returns NOT FILLED, re-quote and sign again. That is honest
and it shows the cap working.

Before you record: Vercel challenge mode off; share link tested in X's card validator and
sent to yourself on WhatsApp; two fresh wallets funded only for the film (Solscan shows the
address, X links the post to you). If a mate can do take 2 on their own phone, better.

## Who records what

- YOU, phone, two takes, portrait, native resolution, cropped later to the dialog (no
  balances on screen):
  - Take 1 (Wallet A): ticket → side → $5 → Get quote → review → Backpack sign → FILLED →
    tap Share in the FILLED dialog (the link carries the fill) → share sheet. No cut inside
    the sign step.
  - Take 2 (Wallet B): open the shared link → share page shows "Backed on-chain" with
    wallet, stake, entry and View fill → tap Fade → quote and stake → Backpack sign → FILLED →
    tap "See it head to head" → the head-to-head page with both positions and the score.
    Hold on that page for five seconds. That page is the hero shot now, not a composite.
- YOU, X: post the card from Wallet A's share for real.
- YOU, Loom: take A (hook, under 8s) and take B (why, about 20s, used as voiceover).
- ME: desktop board, favourites and Chaos swipe, combo moment, X post capture, Solscan
  captures, side-by-side position shot, transition cards, build card, assembly, 9:16 cut.

## Scenes

| # | Time | Scene | Viewer sees | Sound |
|---|------|-------|-------------|-------|
| 1 | 0:00–0:07 | Hook | Loom A, full frame. Cut on the beat. | Crowd under voice, music in |
| 2 | 0:07–0:17 | Find: web | Browser frame, desktop board. Football → Premier League → scroll → Basketball. Full league names, long fixtures readable. | Clicks |
| 3 | 0:17–0:18 | Transition | Board contracts into a phone viewport; frame fades on. | Whoosh |
| 4 | 0:18–0:27 | Find: phone | Favourites sheet, two leagues on, "Show me games". Board. Tap GO: the ticket expands into the swipe card. One real swipe right; the side lights. No coach shown. | Tap, swipe, soft hit |
| 5 | 0:27–0:31 | Acca | Combo on. Three quick swipes right. The slip bar reads "Combo · 3 · 8.6x". | Three ticks |
| 6 | 0:31–0:49 | Back it (Wallet A, take 1) | Side → $5 → quote → review ("You pay $5.00", "Won't fill above …") → Backpack sign → FILLED → position row. | Music builds; hit on FILLED |
| 7 | 0:49–0:54 | Proof | Solscan, 5s: zoom to status Success, the signature, and the program the instruction hit. Back to the position row. | Low hit |
| 8 | 0:54–1:01 | Share | Tap share. The 1200×630 ticket pulls out of the phone and sits alone on slate. | Ticket pull |
| 9 | 1:01–1:08 | On X (real) | Browser frame: your real post, card preview rendered. | Ping |
| 10 | 1:08–1:14 | Receive (take 2) | Second phone frame. Tap the post → share page: "A backed Manchester United" then two buttons: "Back United too" and "Fade United · back Coventry". | Tap |
| 11 | 1:14–1:28 | Fade it (take 2) | Tap the fade → dialog opens on Coventry → real quote and stake → Backpack sign → FILLED. | Music peak; hit on FILLED |
| 12 | 1:28–1:33 | Proof | Solscan for the second signature, 5s, same three things legible. | Low hit |
| 13 | 1:33–1:40 | Result | Both phones side by side: A backing, B fading, same game, live score and clock between them. Held 5s. Then Cash out → "You get at least" quote on one. | Tick |
| 14 | 1:40–1:50 | The build | Three columns, see below. Music only, no voice. | Music resolves |
| 15 | 1:50–1:54 | End | Mark, playevens.vercel.app, Jupiter Prediction · Solana, "Not available from the US or South Korea". | Out |

Loom B voiceover runs under scenes 10–13 (1:08–1:40). The build card has no voice.

## Captions (four, one sentence each)

- Sc.2: Every game Jupiter prices, soonest first. Pick your leagues once.
- Sc.6: A real order on mainnet. Your wallet signs it. (Add "Jupiter fills it" only if the
  Solscan instruction shows Jupiter's program.)
- Sc.9: Send someone your pick. They can back it or take the other side.
- Sc.13: Same game, opposite sides.

## The build card (facts from the commit log)

- Before the launch: Game Day. A live board of Jupiter sports markets and a buy/cash-out flow,
  written in late November and committed at 14:33 UTC on 1 December. The hackathon launch tweet
  went out at 15:05 UTC that day ("one week to build", closes 8 December).
- Built 1–8 December: Chaos swipe feed, combo slips, the Evens brand, SOL→USDC top-up through
  Jupiter Swap, trade dialog rethink, 18 leagues across six sports with favourites, share
  tickets and back/fade links.
- Live on mainnet now: every item above. Real fills on 4 and 6 December.
Dates checked against the hackathon page and the launch tweet's timestamp.

## Product fixes before capture

1. Share ticket: labels above values with air; payout dominant; wedge never eats text.
2. Share page: "A backed {side}" eyebrow; buttons "Back {side} too" / "Fade {side} · back {other}".
3. Chaos coach: own dimmed state, never over names, prices or time; gone after first swipe.
4. Board tickets: long fixtures stay identifiable; full league names where there is room.
5. Position row: stake, cash-out value, payout and profit visually distinct.
6. One geo line everywhere: "Not available from the US or South Korea".
7. Site copy pass: remove triplets and slogan cadence. Before/after list first.
8. playevens.vercel.app alias (set; needs adding as a project domain in the Vercel dashboard
   so it follows future deploys). Never capture /dev pages.
