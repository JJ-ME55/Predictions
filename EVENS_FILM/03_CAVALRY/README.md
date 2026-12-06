# Motion comps — status (6 Dec 2026, 21:40 UK)

Cavalry 2.8 on this machine is signed out: its console reports `Canva auth offline grace period expired` and its MCP server answers `403` to the bridge, so no scene can be built or rendered by script until someone signs in to Canva inside Cavalry (Welcome window → Sign in with Canva). That sign-in is the user's own account and was not attempted.

So the comps in `00_BRIEF/04_CAVALRY_RESOLVE_PLAN.md` were built with the same timings and mechanisms in `scripts/film/motion.html` and rendered frame by frame by Playwright (`scripts/film/motion.mjs`, 30 fps, PNG with alpha for overlays) into `renders/png_sequences/<comp>/`. Rest frames are the approved cards from `09_DRAFTS/cards.html` (the Affinity artboards reproduce the same geometry).

| Comp | Frames | Rendered as |
|---|---|---|
| logo_reveal | 120 | full frame (two bars enter from opposite sides, 4 % overshoot, lock f42; wordmark rises behind a mask f40–66; no rule, the Opening card carries the family's only rule) |
| end_card | 120 | full frame |
| opening, one_game, two_sides (equals split), on_chain, back_your_pick, fade_your_mate, same_game, built | 135 / 45 / 48 / 60 / 75 / 75 / 90 / 210 | full frame |
| chapter | 24 | alpha (bars sweep f0–10, hold, cover f14–18, part f18–24; the cut sits at f16) |
| proof_b, proof_a | 150 | alpha (frame draws over 10 f, moves to the second row at f75) |
| lt_pick, lt_prove, lt_send | 90 | alpha |

When Cavalry is signed in, `cavbridge.py` + `templates/cavalry_kit.js` can rebuild the same comps from these timings; nothing in the edit depends on which renderer produced the frames.
