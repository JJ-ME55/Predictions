# Affinity brand asset kit — checklist and artboards

Document: `02_AFFINITY/Evens_Brand_Assets.afdesign`, RGB/8, sRGB, pixels, 72 dpi. Built by script through the Affinity MCP once the draft direction (`09_DRAFTS/contact-sheet.png`) is confirmed, then checked by eye.

Fonts are now installed per-user (Big Shoulders ExtraBold, Schibsted Grotesk, IBM Plex Mono Medium), so Affinity, Cavalry and Resolve all see them. Logo lettering is converted to curves on export; everything else stays live text in the source.

Palette: bg `#0F1620`, text `#E8ECF2`, orange `#F28A32`, secondary `#8995A5`, elevated `#253142`. Orange only on the rule, the symbol variant, one highlighted word, and micro-labels.

Type scale (1920×1080 cards): display 300 / 260 / 190 / 150 px Big Shoulders 800, line-height 0.86; supporting 34 px Schibsted 400; micro 22 px Plex, tracking 0.32 em, uppercase. Margins 160 px left and right. Grid: 8 px.

| # | Artboard | Size | Content | Export |
|---|---|---|---|---|
| 1 | Logo_Primary_Dark | 2400×1200 | Mark + wordmark on `#0F1620` | `EVENS_Logo_Primary_Dark.png` @2x |
| 2 | Logo_White_Alpha | 2400×1200 | Same, transparent | `EVENS_Logo_White.svg` (outlined), `EVENS_Logo_White@4x.png` |
| 3 | Symbol_Orange | 1024×1024 | Equals mark only, orange | `EVENS_Equals_Orange.svg`, `@4x.png` |
| 4 | Lockup | 2400×1200 | Mark + wordmark + micro line "Back it · Fade it · On-chain" | `EVENS_Lockup.svg`, `.png` |
| 5 | CARD_Opening | 1920×1080 | Lockup top-left, "REAL SPORTS MARKETS. ONE BOARD.", rule, micro footer | `CARD_Opening_1920x1080.png` |
| 6 | CARD_OneGame | 1920×1080 | "ONE GAME." chapter 01 | `CARD_OneGame_1920x1080.png` |
| 7 | CARD_TwoSides | 1920×1080 | "TWO ⫽ SIDES." split with elevated right half, orange mark as divider | `CARD_TwoSides_1920x1080.png` + layered for the split |
| 8 | CARD_OnChain | 1920×1080 | "ON-CHAIN." + supporting line | png |
| 9 | CARD_BackYourPick | 1920×1080 | two-line headline + supporting | png |
| 10 | CARD_FadeYourMate | 1920×1080 | two-line + supporting | png |
| 11 | CARD_SameGameOppositeSides | 1920×1080 | two headlines, orange mark leads line two | png |
| 12 | CARD_BuiltThisWeek | 1920×1080 | headline, rule, three columns (before / built 1–8 Dec in orange / live on mainnet) | png, plus each column as a layer for the reveal |
| 13 | CARD_Closing | 1920×1080 | centred lockup, "SAME GAME. TWO SIDES." (orange on the second), URL, Solana + geo line | png |
| 14 | Corner_Bug | 400×120 | mark + wordmark at 36 px, white, transparent | `EVENS_CornerBug@2x.png` |
| 15 | Lower_Third | 1920×1080 (component on transparent) | 8 px orange bar, elevated panel at 85 %, micro chapter label, 34 px line; plus the proof callout frame (3 px orange, 4 px radius) | `LT_Base.png` (alpha), `Proof_Frame.svg` |

Export rules: SVG from the vector artboards for Cavalry (check gradients: there are none by design); PNG fallbacks for every SVG; full cards at exactly 1920×1080. File names as in the table. The `.afdesign` stays editable; nothing is rasterised in the source.

Draft reference: every artboard above exists as a quick HTML draft in `09_DRAFTS/png/` for sign-off. The Affinity build reproduces the approved ones as vectors.
