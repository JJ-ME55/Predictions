# Pass 1 — Audit of cut v3 (6 Dec 2026, 21:30 UK)

Source inspected: `01_SOURCE/evens-cut-v3.mp4`, 1920×1080, 30 fps, 2:09.3, stereo AAC. Frames decoded and checked at every section boundary and around both fills. The 910×512 file referred to in the brief is a review copy; the master and every source are already 1080p-grade, so no recapture is needed for resolution.

## Facts that differ from the brief

| Brief says | Actual |
|---|---|
| Phantom signing footage | Backpack is the wallet. Take 2 has the Backpack "Confirm Transaction" sheet (2.0 s). Take 1 was auto-approved by Backpack, so no sheet exists. Nothing is fabricated. |
| Wallet A takes the first side, Wallet B opposes | Wallet B (C7Po…SdWS) backed Arsenal at 17:01:38 UTC. Wallet A (6Kjn…WJMG) faded to Spurs at 17:18:41 UTC. The cut labels by address. |
| playevens.xyz | The live domain is playevens.vercel.app. |
| 910×512 source | Master 1920×1080. Take 1 original 1320×2868. Take 2 copy 588×1280 (the phone original is larger; worth re-uploading). |

## Trade continuity (verified against chain)

| Step | Event | Market | Side | Wallet | Evidence |
|---|---|---|---|---|---|
| Pick, fill (take 1) | Tottenham v Arsenal, POLY-1473808 | POLY-7424901 | Arsenal to win | B C7Po…SdWS | tx C7CeBpgR…ksQEvV, Success, signer B, program Jupiter Prediction Market, 5 JupUSD |
| Share receipt | same | same | same | B | `/s/POLY-1473808:POLY-7424901?w=B&tx=…` shown on WhatsApp in take 1 |
| Recipient fade (take 2) | same | POLY-7424899 | Tottenham to win | A 6Kjn…WJMG | tx 5cnTSFWo…KYMiQ, Success, signer A, swap USDC→JupUSD + position opened in one signature |
| Head to head | same | both | opposite teams | A and B | `/vs/POLY-1473808?a=B&b=A` captured at 1-0 HT |

The old "Nottingham Forest" ticket insert is gone (v3). The market has since settled 1-1; Jupiter closed both positions, so the head-to-head page cannot be recaptured. The half-time capture is the hero shot.

## Fade semantics (P0 item 4)

The market is three-way (Tottenham / Draw / Arsenal). "Fade" in the product is explicit: the button reads **Fade Arsenal · Back Tottenham Hotspur**, and the head-to-head page reads "Opposite teams to win". The film keeps "fade" on screen because that is the product's label with the opposing team named under it. The voiceover says "take the other side" and does not claim a binary opposite. No "matched bet" language anywhere.

## Claims on the build card (P0 item 8)

| Claim | Check |
|---|---|
| Chaos: one game per card, swipe to back | Live, shown in the cut |
| Combo slips settled in one signature | Jupiter `/combos/orders` builds one transaction for all legs; shown in the combo scene |
| 18 leagues, six sports | `src/lib/leagues.ts`: 9+2+2+1+2+2 leagues across football, American football, basketball, ice hockey, fighting, tennis |
| SOL → USDC top-up through Jupiter Swap | Wallet A's own transaction shows the Jupiter Aggregator v6 route inside the fill |
| Receipts, back or fade links, head to head | All live and used in the takes |
| Real fills 4 and 6 December | 4 Dec fills in `/api/fill` log; 6 Dec the two above |

## P0 status

1. LOOM TAKE A placeholder: **open**. Replaced in the plan by the Cavalry logo reveal + opening statement; the founder hook goes on as voiceover if recorded.
2. Continuity: **done**.
3. Wallet attribution: **done**.
4. Fade semantics: **resolved as above**.
5. Signing shown: **done for take 2**; take 1 stays honest (no sheet).
6. Exact transaction proof: **done**, both detail pages, 5 s each; the signature row will get the proof callout frame.
7. Role labels: **done** (by address).
8. Claims: **verified**.

## P1 / P2 to be built in this pass

Equals-bar chapter transitions, five statement cards, larger UI framing on desktop shots, hero hold on head-to-head, polished build card, proper end card, corner bug on selected sections, proof callout on the signature rows. Blender is **dropped**: a 2D equals-bar reveal carries the mark better than a dimensional treatment at this budget, which the brief allows.

## Missing source

- Founder voiceover (take A hook, take B proposition). Not recorded yet.
- A licensed music track (118–124 BPM, dark electronic). Not chosen yet; the user picks and the licence file goes in `06_AUDIO/licences/`.
- Take 2 at the phone's native resolution (current copy is 588×1280; fine for the 426×922 slot but softer than take 1).
