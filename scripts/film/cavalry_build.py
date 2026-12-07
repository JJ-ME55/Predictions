# Builds and renders the Evens motion comps in Cavalry through the MCP bridge (cavbridge.py on 127.0.0.1:6790).
#   py -3 -I scripts/film/cavalry_build.py [comp ...]        (default: every comp)
# Same timings and geometry as scripts/film/motion.html; rest frames are the approved cards (baselines from the Affinity kit).
# Output: EVENS_FILM/03_CAVALRY/renders/png_sequences/<comp>/%04d.png (alpha where the comp is an overlay) and scenes/<comp>.cv.
import glob
import os
import shutil
import subprocess
import sys

ROOT = os.path.abspath(os.path.join("EVENS_FILM", "03_CAVALRY")).replace("\\", "/")
KIT = os.path.expanduser("~/.claude/skills/premium-motion-production/templates/cavalry_kit.js")
CAV = os.path.expanduser("~/.claude/skills/premium-motion-production/scripts/cav.py")
SEQ = os.path.join("EVENS_FILM", "03_CAVALRY", "renders", "png_sequences")

PRELUDE = r'''
const ioc = u => { u = clamp(u, 0, 1); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const seg = (f, a, b) => clamp((f - a) / (b - a), 0, 1);
const X = x => x - 960, Y = y => 540 - y;              // HTML top-left px -> Cavalry centre-origin, +Y up
const FG = "#E8ECF2", OR = "#F28A32", DIM = "#8995A5", EL = "#253142", BG = "#0F1620";
const BS = ["Big Shoulders", "ExtraBold"], SG = ["Schibsted Grotesk", "Medium"], PM = ["IBM Plex Mono", "Medium"];
function setup(frames, transparent) {
    api.newScene(); const comp = api.getActiveComp();
    api.set(comp, { resolution: [1920, 1080], fps: 30, startFrame: 0, endFrame: frames - 1, playbackStart: 0, playbackEnd: frames - 1, backgroundColor: transparent ? "#00000000" : BG });
    return comp;
}
// the equals mark: two editable bars, each path centred on the s x s*24/25 box so scale/pivot work from the centre
function barPath(which, s) {
    const k = s / 25, P = (px, py) => [(px - 12.5) * k, (12 - py) * k];
    const pts = which === 1 ? [[3,10],[6,4],[22,4],[23,4,23.8,3.7,24.2,3.3],[23.4,5.6,21.6,8.8,18,10]] : [[1,20],[4,14],[20,14],[21,14,21.8,13.7,22.2,13.3],[21.4,15.6,19.6,18.8,16,20]];
    const p = new cavalry.Path(); let first = true;
    for (const sg of pts) { if (sg.length === 2) { const [a, b] = P(sg[0], sg[1]); if (first) { p.moveTo(a, b); first = false; } else p.lineTo(a, b); } else { const [c0x, c0y] = P(sg[0], sg[1]), [c1x, c1y] = P(sg[2], sg[3]), [ex, ey] = P(sg[4], sg[5]); p.cubicTo(c0x, c0y, c1x, c1y, ex, ey); } }
    p.close(); return p;
}
function bar(name, which, s, x, y, col) {   // x,y = HTML top-left of the mark box
    api.select([]); const id = api.createEditable(barPath(which, s), name);
    api.set(id, { position: [X(x + s / 2), Y(y + s * 12 / 25)], "material.materialColor": col }); return id;
}
function mark(name, s, x, y, col) { return [bar(name + "-top", 1, s, x, y, col), bar(name + "-bottom", 2, s, x, y, col)]; }
// text placed by HTML baseline; align 0 = x is the left edge, 1 = centre, 2 = right edge
function text(str, size, font, col, x, yBase, align, name) {
    api.select([]); const t = api.create("textShape", name || str);
    api.set(t, { text: str, fontSize: size, "font.font": font[0], "font.style": font[1], "material.materialColor": col, horizontalAlignment: align || 0, verticalAlignment: 3, autoWidth: true, position: [X(x), Y(yBase)] });
    return t;
}
function rectTL(name, x, y, w, h, col) { return rect(name, w, h, X(x + w / 2), Y(y + h / 2), col); }   // HTML top-left rect
// entrance: rises `dist` px with opacity, outQuint over frames a..b (ids: one or many layers)
function rise(ids, a, b, dist, finalOpacity) {
    finalOpacity = finalOpacity === undefined ? 100 : finalOpacity;
    for (const id of [].concat(ids)) {
        const p = api.get(id, "position");
        for (let f = a - 1; f <= b + 1; f++) { const u = outQuint(seg(f, a, b)); api.keyframe(id, f, { "position.y": p.y - dist * (1 - u), opacity: finalOpacity * u }); }
    }
}
function fadeIn(ids, a, b, finalOpacity) { finalOpacity = finalOpacity === undefined ? 100 : finalOpacity; for (const id of [].concat(ids)) for (let f = a - 1; f <= b + 1; f++) api.keyframe(id, f, { opacity: finalOpacity * outQuint(seg(f, a, b)) }); }
function scaleIn(ids, a, b) { for (const id of [].concat(ids)) for (let f = a - 1; f <= b + 1; f++) { const s = outQuint(seg(f, a, b)); api.keyframe(id, f, { "scale.x": s, "scale.y": s }); } }
function finish(name, frames, alpha) {
    api.saveSceneAs(ROOT + "/scenes/" + name + ".cv");
    const q = queuePNG(api.getActiveComp(), ROOT + "/renders/raw/" + name, name, alpha, null);
    api.render(q); api.saveScene(); console.log("rendered " + name + " " + frames);
}
'''

COMPS = {
    # 1. Logo reveal: bars enter from opposite sides, overshoot 4 %, lock at f42; wordmark rises f40-66; hold.
    "logo_reveal": (120, False, r'''
setup(120, false);
const [b1, b2] = mark("mark", 140, 640, 470, FG);
const wm = text("EVENS", 160, BS, FG, 824, 585, 0, "wordmark");
const p1 = api.get(b1, "position"), p2 = api.get(b2, "position");
for (let f = 0; f <= 44; f++) {
    const u1 = outQuint(seg(f, 0, 30)), u2 = ioc(seg(f, 30, 42));
    const d = f < 30 ? lerp(-1200, 44, u1) : lerp(44, 0, u2);
    api.keyframe(b1, f, { "position.x": p1.x + d }); api.keyframe(b2, f, { "position.x": p2.x - d });
}
rise(wm, 40, 66, 48);
finish("logo_reveal", 120, false);
'''),
    # 2. End card: lockup fade-rise f0-18; SAME GAME. TWO SIDES. rise f14-32, TWO SIDES. turns orange f32-40; URL f36-50; geo f40-54.
    "end_card": (120, False, r'''
setup(120, false);
const lk = mark("mark", 140, 655, 315, FG).concat([text("EVENS", 160, BS, FG, 835, 427, 0, "wordmark")]);
const h1 = text("SAME GAME.", 110, BS, FG, 950, 588, 2, "same-game"), h2 = text("TWO SIDES.", 110, BS, FG, 970, 588, 0, "two-sides");
const url = text("playevens.vercel.app", 40, SG, FG, 960, 680, 1, "url"); api.set(url, { opacity: 86 });
const geo = text("JUPITER PREDICTION ON SOLANA · NOT AVAILABLE FROM THE US OR SOUTH KOREA", 18, PM, DIM, 960, 760, 1, "geo"); api.set(geo, { letterSpacing: 18 * 0.18 });
rise(lk, 0, 18, 24); rise([h1, h2], 14, 32, 32);
for (let f = 31; f <= 41; f++) api.keyframe(h2, f, colKeys(FG, OR, ioc(seg(f, 32, 40))));
fadeIn(url, 36, 50, 86); fadeIn(geo, 40, 54);
finish("end_card", 120, false);
'''),
    # 3. Opening statement: lockup, the proposition, the family's one rule.
    "opening": (135, False, r'''
setup(135, false);
const lk = mark("mark", 140, 160, 263, FG).concat([text("EVENS", 160, BS, FG, 344, 385, 0, "wordmark")]);
const hl = [text("REAL SPORTS MARKETS.", 160, BS, FG, 160, 625), text("ONE BOARD.", 160, BS, FG, 160, 763)];
const rule = rectTL("rule", 160, 819, 220, 8, OR);
rise(lk, 0, 12, 24); rise(hl, 6, 18, 32);
for (let f = 23; f <= 31; f++) { const w = 220 * outQuint(seg(f, 24, 30)); api.keyframe(rule, f, { "generator.dimensions.x": w, "position.x": X(160 + w / 2) }); }
finish("opening", 135, false);
'''),
    "one_game": (45, False, r'''
setup(45, false);
rise(text("ONE GAME.", 420, BS, FG, 960, 687, 1, "one-game"), 0, 10, 40);
finish("one_game", 45, false);
'''),
    # Equals split: panel and SIDES. from +960, TWO from -960, 14 f outQuint + 2-frame settle; the orange mark scales in at the seam f14-22.
    "two_sides": (48, False, r'''
setup(48, false);
const panel = rectTL("right-panel", 960, 0, 960, 1080, EL); api.set(panel, { opacity: 45 });
const two = text("TWO", 300, BS, FG, 840, 624, 2, "two"), sides = text("SIDES.", 300, BS, FG, 1140, 624, 0, "sides");
const mk = mark("mark", 124, 898, 436, OR);
const P = {}; for (const id of [panel, two, sides]) P[id] = api.get(id, "position").x;
for (let f = 0; f <= 19; f++) {
    const u = outQuint(seg(f, 0, 14)), settle = f > 14 && f < 18 ? -10 * Math.sin(Math.PI * seg(f, 14, 18)) : 0, dx = 960 * (1 - u) + settle;
    api.keyframe(panel, f, { "position.x": P[panel] + dx }); api.keyframe(sides, f, { "position.x": P[sides] + dx }); api.keyframe(two, f, { "position.x": P[two] - dx });
}
scaleIn(mk, 14, 22);
finish("two_sides", 48, false);
'''),
    "on_chain": (60, False, r'''
setup(60, false);
rise(text("ON-CHAIN.", 300, BS, FG, 160, 534), 0, 10, 32);
rise([text("Your position. Your wallet.", 52, SG, FG, 160, 655), text("Verifiable on Solscan.", 52, SG, FG, 160, 718)], 8, 18, 24, 86);
finish("on_chain", 60, false);
'''),
    "back_your_pick": (75, False, r'''
setup(75, false);
rise([text("BACK", 300, BS, FG, 160, 384), text("YOUR PICK.", 300, BS, FG, 160, 642)], 0, 10, 32);
rise([text("A real position on Jupiter's market,", 52, SG, FG, 160, 852), text("from your own wallet.", 52, SG, FG, 160, 915)], 8, 18, 24, 86);
finish("back_your_pick", 75, false);
'''),
    "fade_your_mate": (75, False, r'''
setup(75, false);
rise([text("FADE", 300, BS, OR, 1760, 384, 2), text("YOUR MATE.", 300, BS, FG, 1760, 642, 2)], 0, 10, 32);
rise([text("Open their receipt.", 52, SG, FG, 1760, 852, 2), text("Take the other side of the same game.", 52, SG, FG, 1760, 915, 2)], 8, 18, 24, 86);
finish("fade_your_mate", 75, false);
'''),
    "same_game": (90, False, r'''
setup(90, false);
rise(text("SAME GAME.", 280, BS, FG, 160, 330), 0, 10, 32);
scaleIn(mark("mark", 130, 160, 547, OR), 8, 16);
rise([text("OPPOSITE", 280, BS, FG, 334, 587), text("SIDES.", 280, BS, FG, 334, 828)], 10, 20, 32);
rise(text("Two wallets. Two positions. Both on-chain.", 52, SG, FG, 160, 946), 22, 32, 24, 86);
finish("same_game", 90, false);
'''),
    # Built this week: headline, sentence, six proof points in order, micro line.
    "built": (240, False, r'''
setup(240, false);
rise([text("BUILT", 190, BS, FG, 160, 298), text("THIS", 190, BS, FG, 160, 461), text("WEEK.", 190, BS, FG, 160, 624)], 0, 10, 32);
rise(["Game Day was a board and a buy button.", "Everything below landed between", "1 and 8 December, on mainnet."].map((l, i) => text(l, 36, SG, FG, 160, 718 + i * 44)), 10, 20, 24, 86);
const items = ["Chaos: one game per card, swipe to back", "Combo slips settled in one signature", "18 leagues across six sports, with favourites", "SOL to USDC top-up through Jupiter Swap", "Receipts, back or fade links, head to head", "The Evens brand"];
items.forEach((t, i) => { const top = 170 + i * 89; const m = mark("item-mark-" + i, 28, 900, top + 14, OR); const tx = text(t, 44, SG, FG, 950, top + 42, 0, "item-" + i);
    rise(m, 24 + i * 12, 34 + i * 12, 24, 100); rise(tx, 24 + i * 12, 34 + i * 12, 24, 86); });
const micro = text("LIVE AT PLAYEVENS.VERCEL.APP", 22, PM, DIM, 160, 985); api.set(micro, { letterSpacing: 22 * 0.18 }); fadeIn(micro, 100, 112);
finish("built", 240, false);
'''),
    # Chapter transition (alpha): two thin equals bars ride the leading edge of a 10-frame wipe (xfade wipeleft in the
    # edit, the new shot revealed from the right). Tip at x=1920 on f0, x=0 on f10, off the left edge by f20. Comp f0 = wipe start.
    "chapter": (24, True, r""" 
setup(24, true);
const H = 42, GAP = 28, SK = -Math.tan(18 * Math.PI / 180), SPEED = 192;
const top = rect("bar-top", 1920, H, 0, 0, OR), bot = rect("bar-bottom", 1920, H, 0, 0, OR);
api.set(top, { "skew.x": SK, "position.y": Y(540 - GAP / 2 - H / 2) }); api.set(bot, { "skew.x": SK, "position.y": Y(540 + GAP / 2 + H / 2) });
for (let f = 0; f <= 24; f++) {
    const tip = 1920 - SPEED * f;   // left tip of the top bar = the wipe edge; the bottom bar leads by 36 px like the mark
    api.keyframe(top, f, { "position.x": X(tip + 960) }); api.keyframe(bot, f, { "position.x": X(tip - 36 + 960) });
}
finish("chapter", 24, true);
"""),
    # Proof callouts (alpha): a 3 px orange frame draws around row 1 over 10 f, holds, moves to row 2 f75-87. Rects in HTML px.
    "proof_b": (150, True, r'''
setup(150, true);
const M = r => [100 + (r[0] - 160) * 1.075, 96 + (r[1] - 132) * 1.075, r[2] * 1.075, r[3] * 1.075];   // v4 plate px -> v5 plate (1720x925 at 100,96)
const r1 = M([585, 454, 720, 42]), r2 = M([585, 580, 400, 60]);
const fr = rectTL("proof-frame", r1[0], r1[1], r1[2], r1[3], OR);
api.set(fr, { "material.alpha": 0, "generator.cornerRadius": 4 }); api.connect(api.create("strokeMaterial", "proof-stroke"), "id", fr, "stroke"); api.set(fr, { "stroke.width": 3, "stroke.strokeColor": OR, "stroke.trim": true, "stroke.trimEnd": 0 });
for (let f = 0; f <= 11; f++) api.keyframe(fr, f, { "stroke.trimEnd": 100 * outQuint(seg(f, 0, 10)) });
for (let f = 74; f <= 88; f++) { const u = ioc(seg(f, 75, 87)); const r = r1.map((v, i) => lerp(v, r2[i], u)); api.keyframe(fr, f, { "position.x": X(r[0] + r[2] / 2), "position.y": Y(r[1] + r[3] / 2), "generator.dimensions.x": r[2], "generator.dimensions.y": r[3] }); }
finish("proof_b", 150, true);
'''),
    "proof_a": (150, True, r'''
setup(150, true);
const M = r => [100 + (r[0] - 160) * 1.075, 96 + (r[1] - 132) * 1.075, r[2] * 1.075, r[3] * 1.075];
const r1 = M([585, 580, 400, 60]), r2 = M([605, 832, 350, 32]);
const fr = rectTL("proof-frame", r1[0], r1[1], r1[2], r1[3], OR);
api.set(fr, { "material.alpha": 0, "generator.cornerRadius": 4 }); api.connect(api.create("strokeMaterial", "proof-stroke"), "id", fr, "stroke"); api.set(fr, { "stroke.width": 3, "stroke.strokeColor": OR, "stroke.trim": true, "stroke.trimEnd": 0 });
for (let f = 0; f <= 11; f++) api.keyframe(fr, f, { "stroke.trimEnd": 100 * outQuint(seg(f, 0, 10)) });
for (let f = 74; f <= 88; f++) { const u = ioc(seg(f, 75, 87)); const r = r1.map((v, i) => lerp(v, r2[i], u)); api.keyframe(fr, f, { "position.x": X(r[0] + r[2] / 2), "position.y": Y(r[1] + r[3] / 2), "generator.dimensions.x": r[2], "generator.dimensions.y": r[3] }); }
finish("proof_a", 150, true);
'''),
}
# Lower thirds (alpha): bar grows f0-6, panel wipes right f6-16, text rises f10-20; exit mirrored from f70.
LT = r'''
setup(90, true);
const PW = cavalry.measureText("%s", "Schibsted Grotesk", "Medium", 40).width + 64;
const barL = rectTL("bar", 160, 880, 8, 96, OR), panel = rectTL("panel", 168, 880, PW, 96, EL); api.set(panel, { opacity: 85 });
const tx = text("%s", 40, SG, FG, 200, 940, 0, "label");
for (let f = 0; f <= 90; f++) {
    const inB = outQuint(seg(f, 0, 6)), inP = outQuint(seg(f, 6, 16)), inT = outQuint(seg(f, 10, 20)), outT = outQuint(seg(f, 70, 78)), outP = outQuint(seg(f, 74, 84)), outB = outQuint(seg(f, 84, 90));
    const hb = 96 * inB * (1 - outB), wp = PW * inP * (1 - outP), t = inT * (1 - outT);
    api.keyframe(barL, f, { "generator.dimensions.y": hb, "position.y": Y(976 - hb / 2) });
    api.keyframe(panel, f, { "generator.dimensions.x": wp, "position.x": X(168 + wp / 2) });
    api.keyframe(tx, f, { opacity: 100 * t, "position.y": Y(940) - 16 * (1 - t) });
}
finish("%s", 90, true);
'''
for name, label in (("lt_pick", "Pick a side"), ("lt_prove", "Prove the fill"), ("lt_send", "Send the receipt")):
    COMPS[name] = (90, True, LT % (label, label, name))


def build(name):
    frames, alpha, js = COMPS[name]
    raw = os.path.join("EVENS_FILM", "03_CAVALRY", "renders", "raw", name)
    shutil.rmtree(raw, ignore_errors=True)
    os.makedirs(raw, exist_ok=True)
    os.makedirs(os.path.join("EVENS_FILM", "03_CAVALRY", "scenes"), exist_ok=True)
    run = os.path.join("EVENS_FILM", "03_CAVALRY", "_run.js")
    with open(run, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(f'const ROOT = "{ROOT}";\n' + open(KIT, encoding="utf-8").read() + "\n" + PRELUDE + "\n" + js)
    out = subprocess.run(["py", "-3", "-I", CAV, "js", run], capture_output=True, text=True, encoding="utf-8")
    print(out.stdout.strip().splitlines()[-3:], out.stderr.strip()[-300:])
    files = sorted(glob.glob(os.path.join(raw, "*.png")))
    if len(files) != frames:
        print(f"!! {name}: {len(files)} frames rendered, expected {frames}")
        return False
    dst = os.path.join(SEQ, name)
    shutil.rmtree(dst, ignore_errors=True)
    os.makedirs(dst)
    for i, f in enumerate(files):
        shutil.move(f, os.path.join(dst, f"{i:04d}.png"))
    if alpha:
        subprocess.run(["py", "-3", "-I", "scripts/film/rgba.py", dst], check=True)
    else:
        os.makedirs(os.path.join("out", "film", "seg"), exist_ok=True)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "30", "-i", os.path.join(dst, "%04d.png"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", os.path.join("out", "film", "seg", f"{name}.mp4")], check=True)
    print(f"ok {name}: {frames} frames -> {dst}")
    return True


if __name__ == "__main__":
    names = sys.argv[1:] or list(COMPS)
    for n in names:
        build(n)
