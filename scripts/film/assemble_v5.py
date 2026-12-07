# Assembles cut v5 of the Evens film (finishing pass on v4): the approved brand cards and Cavalry motion comps around the
# unchanged product footage. Changes from v4: chapter cuts are 10-frame wipes (xfade) led by two thin equals bars, the
# phone sits 5 % and the desktop plate 7.5 % larger, wallet captions name the signing address, BUILT THIS WEEK holds 8 s,
# the audio is stereo 48 kHz with optional music bed and voiceover.
#   python -I scripts/film/assemble_v5.py [--out EVENS_FILM/07_REVIEW/v05_review.mp4] [--music file --music-start s --music-gain g] [--vo file | --vo-dir dir --vo-lufs -15] [--sfx full|hits|none]
# Shot plan: EVENS_FILM/00_BRIEF/02_SHOT_PLAN.md. Comps: scripts/film/motion.html, rendered by motion.mjs into
# EVENS_FILM/03_CAVALRY/renders/png_sequences/<comp>/ (the Cavalry plan, rendered by Playwright while Cavalry is signed out).
# Geometry matches scenes.html (v5): phone screen 449×970 at (736,55); browser view 1720×925 at (100,96).
import os
import subprocess
import sys

W, H, FPS = 1920, 1080, 30
F = os.path.join("out", "film")
PNG, SEG, SRC, SFX = (os.path.join(F, d) for d in ("png", "seg", "src", "sfx"))
COMP = os.path.join(F, "comp")
SEQ = os.path.join("EVENS_FILM", "03_CAVALRY", "renders", "png_sequences")
BUG = os.path.join("EVENS_FILM", "02_AFFINITY", "exports", "png", "EVENS_CornerBug@2x.png")
os.makedirs(COMP, exist_ok=True)
FONT = "out/fonts/Schibsted.ttf"
ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS), "-an"]


def run(args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


def caption(text, start=0.6, size=36, x=120, y=None, wrap=0):
    if not text:
        return ""
    words, lines, cur = text.split(), [], ""
    for w in words:
        if wrap and cur and len(cur) + 1 + len(w) > wrap:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    lines.append(cur)
    y = y if y is not None else H - 60 - (len(lines) - 1) * int(size * 1.3)
    out = ""
    for i, line in enumerate(lines):
        p = os.path.join(COMP, f"cap-{abs(hash(line)) % 10**8}.txt").replace(chr(92), "/")
        with open(p, "w", encoding="utf-8") as fh:
            fh.write(line)
        out += f",drawtext=fontfile={FONT}:textfile={p}:fontcolor=0xe8ecf2:fontsize={size}:x={x}:y={y + i * int(size * 1.3)}:alpha='if(lt(t,{start}),0,min(1,(t-{start})/0.35))'"
    return out


def phone(name, src, start=0.0, length=None, cap="", blur=()):
    out = os.path.join(COMP, f"{name}.mp4")
    length = length or (duration(src) - start)
    vf = "[1:v]scale=449:970:flags=lanczos,setsar=1[v0]"
    if blur:
        vf += f";[v0]split={len(blur) + 1}[p0]" + "".join(f"[r{i}]" for i in range(len(blur)))
        for i, (x, y, w, h, t0, t1) in enumerate(blur):
            x, y, w, h = (round(v * 970 / 922) for v in (x, y, w, h))   # blur regions are given in the 426×922 source
            vf += f";[r{i}]crop={w}:{h}:{x}:{y},boxblur=luma_radius=12:luma_power=3:chroma_radius=6:chroma_power=3[b{i}];[p{i}][b{i}]overlay={x}:{y}:enable='between(t,{t0},{t1})'[p{i + 1}]"
        vf += f";[p{len(blur)}]null[v]"
    else:
        vf += ";[v0]null[v]"
    vf += f";[0:v][v]overlay=736:55[a];[a][2:v]overlay=0:0,format=yuv420p{caption(cap, y=H - 260, wrap=28)}"
    run(["-loop", "1", "-i", os.path.join(PNG, "bg.png"), "-ss", str(start), "-i", src, "-i", os.path.join(PNG, "frame.png"), "-filter_complex", vf, "-t", str(length), *ENC, out])
    return out


def web(name, src, start=0.0, length=None, cap=""):
    """A desktop capture inside the browser chrome, reframed tighter (crop 1400×753 of the 1600×900 view, scaled up)."""
    out = os.path.join(COMP, f"{name}.mp4")
    length = length or (duration(src) - start)
    vf = f"[1:v]scale=1600:900:flags=lanczos,crop=1400:753:100:0,scale=1720:925:flags=lanczos,setsar=1[v];[0:v][v]overlay=100:96[a];[a][2:v]overlay=0:0,format=yuv420p{caption(cap, size=32, y=H - 58)}"
    run(["-loop", "1", "-i", os.path.join(PNG, "bg.png"), "-ss", str(start), "-i", src, "-i", os.path.join(PNG, "webframe.png"), "-filter_complex", vf, "-t", str(length), *ENC, out])
    return out


def still(name, png, length, cap=""):
    out = os.path.join(COMP, f"{name}.mp4")
    vf = f"[1:v]scale=1720:968:flags=lanczos,crop=1720:925:0:0,setsar=1[v];[0:v][v]overlay=100:96[a];[a][2:v]overlay=0:0,format=yuv420p{caption(cap, size=32, y=H - 58)}"
    run(["-loop", "1", "-i", os.path.join(PNG, "bg.png"), "-loop", "1", "-i", png, "-i", os.path.join(PNG, "webframe.png"), "-filter_complex", vf, "-t", str(length), *ENC, out])
    return out


def seg(name, length=None):
    """A rendered segment (motion comp or scene), optionally cut to a length."""
    src = os.path.join(SEG, f"{name}.mp4")
    if length is None or length >= duration(src) - 0.01:
        return src
    out = os.path.join(COMP, f"{name}-{length}.mp4")
    run(["-i", src, "-t", str(length), *ENC, out])
    return out


# ---- The cut. (clip, [(sfx, offset s, gain)], {overlays at offsets within the clip}) ----
# overlays: ("chapter",) marks an equals-bar wipe INTO this clip (10 frames, the clip starts under the wipe); ("seq", name, at, hold_until) a PNG sequence;
# ("bug", at) the corner bug from `at` to the end of the clip.
cut = [
    (seg("logo_reveal"), [("hit", 42 / FPS, 1.0)], []),
    (seg("opening", 4.5), [("tick", 6 / FPS, 0.8), ("tick", 24 / FPS, 0.6)], []),
    (seg("one_game"), [("tick", 0.0, 1.0)], []),
    (seg("two_sides"), [("whoosh", 0.0, 0.7), ("hit", 14 / FPS, 0.8)], []),
    (web("web", os.path.join(SRC, "web-board.webm"), start=0.8, length=9.0, cap="Every game Jupiter prices, soonest first. Pick your leagues once."),
     [("tap", 1.6, 1.0), ("tap", 3.6, 1.0)], [("chapter",), ("bug", 0.6)]),
    (seg("web2phone"), [("whoosh", 0.0, 1.0)], []),
    (phone("find", os.path.join(SRC, "phone-find.webm"), start=1.5, length=9.5),
     [("tap", 0.6, 1.0), ("tap", 1.5, 1.0), ("tap", 4.2, 1.0), ("swipe", 7.5, 1.0), ("hit", 7.9, 0.5)], [("seq", "lt_pick", 4.5, None)]),
    (phone("combo", os.path.join(SRC, "phone-combo.webm"), start=4.5, length=6.0),
     [("swipe", 0.2, 0.8), ("tick", 0.6, 1.0), ("swipe", 1.9, 0.8), ("tick", 2.3, 1.0), ("swipe", 3.6, 0.8), ("tick", 4.0, 1.0)], []),
    (seg("back_your_pick"), [("hit", 0.0, 1.0)], []),
    # Take 1, C7Po…SdWS backs Arsenal: $5, quote, order sent from the wallet, FILLED in 8.4 s.
    (phone("take1a", os.path.join(SRC, "take1.mp4"), start=0.0, length=12.4, cap="A real order on mainnet, from the wallet. Jupiter fills it."),
     [("tap", 2.0, 1.0), ("tap", 3.4, 1.0), ("whoosh", 4.2, 0.6), ("hit", 6.3, 1.0)], []),
    (seg("on_chain"), [("tick", 0.0, 1.0)], []),
    (still("tx1", os.path.join(SRC, "shot-tx-b.png"), 5.0, cap="The signed transaction: Success, signer C7Po…SdWS, program Jupiter Prediction Market."),
     [("hit", 0.0, 0.7), ("tick", 0.4, 0.8), ("tick", 2.9, 0.8)], [("chapter",), ("seq", "proof_b", 0.3, 5.0), ("seq", "lt_prove", 0.8, None)]),
    # Take 1, the share: share sheet, WhatsApp, the challenge text with the receipt link (contacts blurred).
    (phone("take1b", os.path.join(SRC, "take1.mp4"), start=12.4,
           blur=((0, 536, 426, 116, 0, 2.1), (0, 176, 426, 470, 1.9, 3.7), (0, 836, 170, 56, 1.9, 3.7))),
     [("tap", 0.4, 1.0), ("ping", 3.2, 1.0)], [("seq", "lt_send", 0.3, None), ("bug", 0.3)]),
    (seg("fade_your_mate"), [("hit", 0.0, 1.0)], []),
    # Take 2, 6Kjn…WJMG opens the link: receipt checked on-chain, Fade, head to head.
    (phone("take2a", os.path.join(SRC, "take2.mp4"), start=0.0, length=7.8, cap="The receipt is checked against the chain. Fade takes the other side."),
     [("tap", 1.6, 1.0), ("tick", 3.0, 1.0), ("tap", 7.0, 1.0)], [("chapter",)]),
    # Stake, quote, Backpack asks for the signature, Sent, FILLED, the head-to-head page.
    (phone("take2b", os.path.join(SRC, "take2.mp4"), start=7.8, cap="Their own wallet signs it. Opposite side, same game."),
     [("tap", 1.0, 1.0), ("tap", 3.4, 1.0), ("tap", 5.2, 1.0), ("tap", 7.0, 1.0), ("whoosh", 7.6, 0.6), ("hit", 11.2, 1.0), ("tap", 16.0, 1.0)], []),
    (still("tx2", os.path.join(SRC, "shot-tx-a.png"), 5.0, cap="6Kjn…WJMG's transaction: USDC swapped and the position opened, one signature."),
     [("hit", 0.0, 0.7), ("tick", 0.4, 0.8), ("tick", 2.9, 0.8)], [("seq", "proof_a", 0.3, 5.0)]),
    (seg("same_game"), [("hit", 0.0, 1.0), ("tick", 10 / FPS, 0.8)], []),
    (seg("side"), [("tick", 0.3, 1.0), ("tick", 0.6, 1.0)], []),
    (still("vs", os.path.join(SRC, "shot-web-vs-big-labels.png"), 7.0, cap="Head to head: both positions, one page, live score. Share it as a card."),
     [("hit", 0.2, 0.8)], [("chapter",), ("bug", 0.6)]),
    (seg("built"), [("tick", 24 / FPS, 1.0), ("tick", 48 / FPS, 1.0), ("tick", 72 / FPS, 1.0), ("tick", 96 / FPS, 1.0)], []),
    (seg("end_card"), [("hit", 14 / FPS, 1.0)], []),
]

# The picture: runs of clips concatenated, each chapter cut a 10-frame wipe (xfade wipeleft, the new shot from the
# right) that the thin equals bars lead. A wipe overlaps the two clips by WIPE seconds, so the timeline shortens by that.
WIPE = 10 / FPS
offsets, lengths, t0 = [], [], 0.0
runs = [[]]
for k, (path, _, overlays) in enumerate(cut):
    wipe = any(o[0] == "chapter" for o in overlays)
    if wipe and k:
        t0 -= WIPE
        runs.append([])
    runs[-1].append(k)
    offsets.append(t0)
    d = duration(path)
    lengths.append(d)
    t0 += d
total = t0
silent = os.path.join(COMP, "picture-v5.mp4")
bin_, fc, k = [], [], 0
for path, _, _ in cut:
    bin_ += ["-i", path]
    fc.append(f"[{k}:v]fps={FPS},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[c{k}]")
    k += 1
labels, acc = [], []
for j, run_ in enumerate(runs):
    fc.append("".join(f"[c{k}]" for k in run_) + f"concat=n={len(run_)}:v=1:a=0[r{j}]")
    acc.append(sum(lengths[k] for k in run_))
prev, left = "[r0]", acc[0]
for j in range(1, len(runs)):
    fc.append(f"{prev}[r{j}]xfade=transition=wipeleft:duration={WIPE:.4f}:offset={left - WIPE:.4f}[x{j}]")
    prev, left = f"[x{j}]", left - WIPE + acc[j]
fc.append(f"{prev}format=yuv420p[pic]")
run([*bin_, "-filter_complex", ";".join(fc), "-map", "[pic]", *ENC, silent])
assert abs(left - total) < 0.01, (left, total)

# Overlays at absolute times: chapter wipes across the cuts, proof callouts, lower thirds, corner bugs.
inputs, chain, i = [], [], 1
base = "[0:v]"


def pad(t):
    """Lead a PNG sequence with transparent frames so it starts at t. (A setpts shift leaves the input idle for
    minutes while the main stream catches up, and ffmpeg's buffer queue then drops the sequence's frames.)"""
    return f"format=rgba,tpad=start_duration={t:.4f}:start_mode=add:color=black@0.0"
for (path, _, overlays), off, length in zip(cut, offsets, lengths):
    for o in overlays:
        if o[0] == "chapter":
            t = off  # the bars' tip rides the wipe edge: comp f0 = wipe start = this clip's offset
            inputs += ["-framerate", str(FPS), "-i", os.path.join(SEQ, "chapter", "%04d.png")]
            chain.append(f"[{i}:v]{pad(t)}[o{i}];{base}[o{i}]overlay=eof_action=pass:enable='between(t,{t:.4f},{t + 24 / FPS:.4f})'[b{i}]")
        elif o[0] == "seq":
            _, name, at, until = o
            t = off + at
            end = off + (until if until is not None else length)
            inputs += ["-framerate", str(FPS), "-i", os.path.join(SEQ, name, "%04d.png")]
            chain.append(f"[{i}:v]{pad(t)}[o{i}];{base}[o{i}]overlay=eof_action=pass:enable='between(t,{t:.4f},{end:.4f})'[b{i}]")
        elif o[0] == "bug":
            t = off + o[1]
            inputs += ["-loop", "1", "-i", BUG]
            chain.append(f"[{i}:v]scale=400:120,format=rgba,fade=in:st={t:.4f}:d=0.33:alpha=1,setpts=PTS-STARTPTS[o{i}];{base}[o{i}]overlay=1640:918:eof_action=pass:enable='between(t,{t:.4f},{off + length:.4f})'[b{i}]")
        base = f"[b{i}]"
        i += 1
chain.append(f"{base}format=yuv420p[pic]")

# Every sound at its absolute time, the click track under it, mixed.
afilters, labels = [], []
for (path, events, _), off in zip(cut, offsets):
    for name, at, gain in events:
        # --sfx full (default) | hits (only hit and whoosh, 6 dB down: the UI ticks and taps fight a music bed) | none
        sfx_mode = sys.argv[sys.argv.index("--sfx") + 1] if "--sfx" in sys.argv else "full"
        if sfx_mode == "none" or (sfx_mode == "hits" and name not in ("hit", "whoosh")):
            continue
        if sfx_mode == "hits":
            gain *= 0.5
        inputs += ["-i", os.path.join(SFX, f"{name}.wav")]
        ms = int((off + at) * 1000)
        afilters.append(f"[{i}:a]volume={gain},adelay={ms}|{ms}[s{i}]")
        labels.append(f"[s{i}]")
        i += 1
inputs += ["-i", os.path.join(SFX, "click120.wav")]
afilters.append(f"[{i}:a]volume={0 if '--music' in sys.argv else 0.35},atrim=0:{total:.3f}[s{i}]")   # the click track stood in for music; silent once a real bed is given
labels.append(f"[s{i}]")
i += 1
mix = f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:dropout_transition=0,alimiter=limit=0.95,apad=whole_dur={total:.3f},atrim=0:{total:.3f}[sfx]"
# Music bed (--music): under everything, dipped to 40 % for the two Solscan proofs and BUILT THIS WEEK (the brief: strip
# back so the claims read), fades over the last 3 s. Voiceover (--vo): ducks the music 8 dB while speaking.
arg = lambda flag, default=None: sys.argv[sys.argv.index(flag) + 1] if flag in sys.argv else default
music, vo, mgain = arg("--music"), arg("--vo"), float(arg("--music-gain", "0.5"))
final, extra = "[sfx]", []
by = {os.path.basename(p).split(".")[0]: (o, l) for (p, _, _), o, l in zip(cut, offsets, lengths)}
# Voiceover in chunks (--vo-dir, default EVENS_FILM/01_SOURCE/voiceover): one file per line, named 01-*.m4a … 06-*.m4a (any
# audio extension), each placed at its cue after its leading silence is trimmed. --vo <file> is a single pre-timed track.
VO_CUES = {"01": 4.0, "02": 21.0, "03": 40.0, "04": 59.0, "05": 104.5, "06": 116.0}   # 05 sits on the two-phone scene, just before the head-to-head wipe
volvl = arg("--vo-lufs", "-15")   # each line is normalised to this loudness (the phone recordings sit near -27 LUFS)
vo_dir = arg("--vo-dir", os.path.join("EVENS_FILM", "01_SOURCE", "voiceover"))
chunks = []
if not vo and os.path.isdir(vo_dir):
    for f in sorted(os.listdir(vo_dir)):
        n = f[:2]
        if n in VO_CUES and f.lower().endswith((".m4a", ".wav", ".mp3", ".aac", ".flac", ".ogg", ".caf", ".mp4", ".mov")):
            chunks.append((VO_CUES[n], os.path.join(vo_dir, f)))
if chunks:
    parts = []
    for at, f in chunks:
        inputs += ["-i", f]
        ms = int(at * 1000)
        extra.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=80,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.15,asetpts=PTS-STARTPTS,loudnorm=I={volvl}:TP=-2:LRA=9,aresample=48000,adelay={ms}|{ms}[vc{i}]")
        parts.append(f"[vc{i}]")
        i += 1
    extra.append(f"{''.join(parts)}amix=inputs={len(parts)}:normalize=0:dropout_transition=0,aresample=48000:first_pts=0,apad=whole_dur={total:.3f},atrim=0:{total:.3f}[vochunks]")
    vo = "[vochunks]"
mstart = float(arg("--music-start", "0"))   # seconds into the track where the film starts
if music:
    inputs += ["-ss", str(mstart), "-i", music]
    dips = [by[n] for n in ("tx1", "tx2", "built") if n in by]
    env = "*".join(f"if(between(t,{o - 0.5:.2f},{o + l:.2f}),0.4,1)" for o, l in dips) or "1"
    chain_m = f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:{total:.3f},asetpts=PTS-STARTPTS,apad=whole_dur={total:.3f},volume='{mgain}*({env})':eval=frame,afade=t=in:d=2,afade=t=out:st={total - 3:.3f}:d=3[mus]"
    i += 1
    if vo:
        if vo.startswith("["):
            extra.append(f"{vo}asplit[vo1][vo2]")
        else:
            inputs += ["-i", vo]
            extra.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur={total:.3f},atrim=0:{total:.3f}[vo];[vo]asplit[vo1][vo2]")
            i += 1
        chain_m += f";[mus][vo1]sidechaincompress=threshold=0.02:ratio=8:attack=30:release=500:makeup=1[musd]"
        extra.append(chain_m)
        extra.append(f"[sfx][musd][vo2]amix=inputs=3:normalize=0:dropout_transition=0,alimiter=limit=0.89[final]")
    else:
        extra.append(chain_m)
        extra.append(f"[sfx][mus]amix=inputs=2:normalize=0:dropout_transition=0,alimiter=limit=0.89[final]")
    final = "[final]"
elif vo:
    if vo.startswith("["):
        extra.append(f"{vo}anull[vo]")
    else:
        inputs += ["-i", vo]
        extra.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur={total:.3f},atrim=0:{total:.3f}[vo]")
        i += 1
    extra.append(f"[sfx][vo]amix=inputs=2:normalize=0:dropout_transition=0,alimiter=limit=0.89[final]")
    final = "[final]"
extra.append(f"{final}aformat=sample_rates=48000:channel_layouts=stereo[mix]")
out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join("EVENS_FILM", "07_REVIEW", "v05_review.mp4")
os.makedirs(os.path.dirname(out), exist_ok=True)
run(["-i", silent, *inputs, "-filter_complex", ";".join(chain + afilters + [mix] + extra), "-map", "[pic]", "-map", "[mix]",
     "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", out])
print(f"cut: {out}  {total:.1f}s")
for (path, _, _), off in zip(cut, offsets):
    print(f"  {off:6.1f}  {os.path.basename(path)}")
