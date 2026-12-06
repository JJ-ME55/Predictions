# Cavalry motion system, Resolve finish, audio — plan

## Cavalry (2.8, free licence) — `03_CAVALRY/Evens_Motion_System.cv`
Built by script through Cavalry's MCP bridge (`py -3 -I scripts/cavbridge.py` from the motion skill), so every comp rebuilds from scratch. Comp 1920×1080, 30 fps. All timing in `03_CAVALRY/timing.json` and read by the build script. Easing outQuint for entrances, inOutCubic for locks. No linear moves.

| Comp | Frames | Mechanism | Notes |
|---|---|---|---|
| `EVENS_Logo_Reveal` | 0–120 (4 s) | f0–30 two bars enter from left and right, overshoot 4 %, lock at f42 into the mark; f40–66 wordmark rises 24 px behind a static mask; f66–80 orange rule draws left→right under the lockup; hold to f120 | Rest frame = the approved vector, pixel-true |
| `EVENS_Logo_EndCard` | 0–120 | mark + wordmark fade-rise f0–18; "SAME GAME. TWO SIDES." rise f14–32, "TWO SIDES." turns orange at f32; URL and Solana line fade f36–50; hold 3 s | Final frame not black |
| `EVENS_Kinetic_Type` | 0–60 per card | headline group rises 32 px with opacity over 8–12 frames; rule draws 6 frames later; supporting line follows at +8; exit: cut, or 6-frame opacity when a wipe follows | One comp, text driven from timing.json per statement |
| `EVENS_Chapter_Transition` | 0–24 | two orange bars (the equals) sweep in from opposite edges to centre over 10 frames, hold 4, then widen vertically to a full wipe that reveals the next shot over 10 frames | Used at shots 3, 9, 13, 18 only |
| `EVENS_Equals_Split` | 0–48 | left panel slides from −960, right from +960, 14 frames outQuint, lock with 2-frame settle; orange mark scales 0→1 at the seam at f14–22 | Used for "SAME GAME. / OPPOSITE SIDES." and as the reveal into the two-phone shot |
| `EVENS_Proof_Callout` | 0–150 | 3 px orange frame draws around a rectangle (position/size from JSON) over 10 frames, holds, then moves to a second rectangle at f75 | Over the Solscan stills, signature row then signer/program row |
| `EVENS_Lower_Third` | 0–90 | bar grows from 0 height (6 frames), panel wipes right (10 frames), text rises; exit mirrored | Chapter labels: Pick a side, Prove the fill, Send the receipt |

Export: the free licence has no ProRes 4444. Render **PNG sequences with alpha** (`backgroundColor #00000000`, PNG alpha on) to `03_CAVALRY/renders/png_sequences/<comp>/`. Resolve imports each folder as an image sequence at 30 fps.

Verification: render the risky ranges first (bar lock f36–48, split lock f12–18, rule draw) and inspect every frame of each transition before the full passes.

## Blender
Dropped. The equals reveal in 2D holds the rest frame exactly on the approved vector; a dimensional treatment adds nothing the brief asks for and costs a render budget. Folder kept empty on purpose.

## DaVinci Resolve (free) — `05_RESOLVE/Evens_Final_Film.drp`
- Project 1920×1080, 30 fps, Rec.709 Gamma 2.4, audio 48 kHz stereo.
- Timeline `v04_edit`. V1 product plates (the existing composited phone/desktop segments and the stills from `out/film/comp`), V2 Cavalry overlays (PNG sequences), V3 corner bug, A1 voiceover, A2 music, A3 sound design.
- Assembled by console Lua from the shot plan (timings from the same JSON), then adjusted by hand.
- Colour: one node on the product plates only, lift +0.5 % to keep dark UI readable, no sharpening, no denoise. Cards untouched.
- Deliver: H.264 1080p30 20 Mbps review copy (`07_REVIEW/v04_review.mp4`), DNxHR HQX MOV master (`08_DELIVERY/Evens_Final_Master_Mezzanine.mov`; ProRes export is not available on Windows), H.264 master.

## Audio — `06_AUDIO/`
- Music: one licensed track, 118–124 BPM, dark electronic / cinematic breakbeat, instrumental. Candidates come from the YouTube Audio Library or Pixabay Music (licence text saved next to the file). The user picks the track; it is cut to the structure in the brief §4.
- Sound design: the existing event sounds (tap, tick, swipe, hit, ping, whoosh, pull) stay; the "hit" is used only on the two real FILLED frames and the head-to-head reveal; crowd atmos removed per the brief.
- Voiceover: founder recording, cleaned in Fairlight (voice isolation off if it smears), −16 LUFS integrated for the mix, music ducked −9 dB under speech.

## QC before delivery
Frame sheet of every transition; phone-size check of captions (390 px wide); checklist in the brief §12; compare against v3 to prove the product footage is unchanged.
