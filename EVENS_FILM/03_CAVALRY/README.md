# Motion comps — status (6 Dec 2026, 23:00 UK)

All fifteen comps are built and rendered in Cavalry 2.8 by `scripts/film/cavalry_build.py` (MCP bridge `cavbridge.py` + `templates/cavalry_kit.js` from the premium-motion-production skill). Each run writes `_run.js`, builds the scene, saves it to `scenes/<comp>.cv`, renders PNGs to `renders/raw/<comp>/` and renumbers them into `renders/png_sequences/<comp>/%04d.png` (30 fps; alpha sequences forced to RGBA by `scripts/film/rgba.py`; full-frame comps encoded to `out/film/seg/<comp>.mp4`). Rest frames match the approved cards in `09_DRAFTS/cards.html` and the Affinity artboards.

| Comp | Frames | Rendered as |
|---|---|---|
| logo_reveal | 120 | full frame (two bars enter from opposite sides, 4 % overshoot, lock f42; wordmark rises f40–66) |
| end_card | 120 | full frame |
| opening, one_game, two_sides (equals split), on_chain, back_your_pick, fade_your_mate, same_game, built | 135 / 45 / 48 / 60 / 75 / 75 / 90 / 210 | full frame |
| chapter | 24 | alpha (bars sweep f0–10, hold, grow to cover f14–18, part f18–24; the cut sits at f18) |
| proof_b, proof_a | 150 | alpha (frame draws over 10 f, moves to the second row at f75) |
| lt_pick, lt_prove, lt_send | 90 | alpha (bar, panel hugs the label, text rises, exits f70–90) |

Cavalry notes learned on the way: text `verticalAlignment` 3 = baseline so position is baseline-left; strokes only render once a `strokeMaterial` node is connected to `stroke`; `skew.x` is a shear factor (tan), not degrees; alpha renders need comp background `#00000000`.

Fallback: `scripts/film/motion.html` + `motion.mjs` render the same comps with Playwright when Cavalry is unavailable (signed out of Canva, for instance). Nothing in the edit depends on which renderer produced the frames.
