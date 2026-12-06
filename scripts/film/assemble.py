# Assembles the film from rendered scenes, captures and sound.
#   python -I scripts/film/assemble.py [--out out/film/evens-cut-v1.mp4]
# Geometry matches scenes.html: phone screen 426×922 at (747,79); browser view 1600×860 at (160,132).
import os
import subprocess
import sys

W, H, FPS = 1920, 1080, 30
F = os.path.join("out", "film")
PNG, SEG, SRC, SFX = (os.path.join(F, d) for d in ("png", "seg", "src", "sfx"))
COMP = os.path.join(F, "comp")
os.makedirs(COMP, exist_ok=True)
FONT = "out/fonts/Schibsted.ttf"
ENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS), "-an"]


def run(args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True, check=True).stdout.strip()
    return float(out)


def caption(text, start=0.6, size=36, x=120, y=None, wrap=0):
    """Lower-third lines that never touch the frames: one drawtext per line (ffmpeg 8 draws a
    glyph for newlines in a text file), wrapped by character count when asked."""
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
    """A 3x phone capture inside the bezel, on the slate background.
    blur: (x, y, w, h, t0, t1) regions of the 426×922 screen blurred between two times (names on a share sheet)."""
    out = os.path.join(COMP, f"{name}.mp4")
    length = length or (duration(src) - start)
    vf = "[1:v]scale=426:922:flags=lanczos,setsar=1[v0]"
    if blur:
        vf += f";[v0]split={len(blur) + 1}[p0]" + "".join(f"[r{i}]" for i in range(len(blur)))
        for i, (x, y, w, h, t0, t1) in enumerate(blur):
            vf += f";[r{i}]crop={w}:{h}:{x}:{y},boxblur=luma_radius=12:luma_power=3:chroma_radius=6:chroma_power=3[b{i}];[p{i}][b{i}]overlay={x}:{y}:enable='between(t,{t0},{t1})'[p{i + 1}]"
        vf += f";[p{len(blur)}]null[v]"
    else:
        vf += ";[v0]null[v]"
    vf += f";[0:v][v]overlay=747:79[a];[a][2:v]overlay=0:0,format=yuv420p{caption(cap, y=H - 260, wrap=28)}"
    run(["-loop", "1", "-i", os.path.join(PNG, "bg.png"), "-ss", str(start), "-i", src, "-i", os.path.join(PNG, "frame.png"), "-filter_complex", vf, "-t", str(length), *ENC, out])
    return out


def web(name, src, start=0.0, length=None, cap=""):
    """A 1920-wide capture inside the browser chrome."""
    out = os.path.join(COMP, f"{name}.mp4")
    length = length or (duration(src) - start)
    vf = f"[1:v]scale=1600:900:flags=lanczos,crop=1600:860:0:0,setsar=1[v];[0:v][v]overlay=160:132[a];[a][2:v]overlay=0:0,format=yuv420p{caption(cap, size=32, y=H - 58)}"
    run(["-loop", "1", "-i", os.path.join(PNG, "bg.png"), "-ss", str(start), "-i", src, "-i", os.path.join(PNG, "webframe.png"), "-filter_complex", vf, "-t", str(length), *ENC, out])
    return out


def still(name, png, length, cap=""):
    """A 1600×900 page capture held inside the browser chrome."""
    out = os.path.join(COMP, f"{name}.mp4")
    vf = f"[1:v]scale=1600:900:flags=lanczos,crop=1600:860:0:0,setsar=1[v];[0:v][v]overlay=160:132[a];[a][2:v]overlay=0:0,format=yuv420p{caption(cap, size=32, y=H - 58)}"
    run(["-loop", "1", "-i", os.path.join(PNG, "bg.png"), "-loop", "1", "-i", png, "-i", os.path.join(PNG, "webframe.png"), "-filter_complex", vf, "-t", str(length), *ENC, out])
    return out


def scene(name, cap="", start=0.6):
    """A rendered scene, optionally captioned."""
    src = os.path.join(SEG, f"{name}.mp4")
    if not cap:
        return src
    out = os.path.join(COMP, f"{name}-cap.mp4")
    run(["-i", src, "-vf", f"format=yuv420p{caption(cap, start, y=H - 260, wrap=28)}", *ENC, out])
    return out


# ---- The cut. Each entry: (clip path, [(sfx name, offset seconds, gain)]) ----
cut = [
    (scene("slot-loomA"), [("crowd", 0.0, 0.8)]),
    (scene("brand"), [("hit", 0.3, 0.9), ("whoosh", 0.35, 0.5)]),
    (web("web", os.path.join(SRC, "web-board.webm"), start=0.8, length=9.0, cap="Every game Jupiter prices, soonest first. Pick your leagues once."),
     [("tap", 1.6, 1.0), ("tap", 3.6, 1.0)]),
    (scene("web2phone"), [("whoosh", 0.0, 1.0)]),
    (phone("find", os.path.join(SRC, "phone-find.webm"), start=1.5),
     [("tap", 0.6, 1.0), ("tap", 1.5, 1.0), ("tap", 4.2, 1.0), ("swipe", 7.5, 1.0), ("hit", 7.9, 0.5)]),
    (phone("combo", os.path.join(SRC, "phone-combo.webm"), start=4.5, length=7.0),
     [("swipe", 0.2, 0.8), ("tick", 0.6, 1.0), ("swipe", 1.9, 0.8), ("tick", 2.3, 1.0), ("swipe", 3.6, 0.8), ("tick", 4.0, 1.0)]),
    (scene("card-sign"), [("hit", 0.0, 1.0)]),
    # Take 1, Wallet B backs Arsenal: $5, quote, order sent from the wallet, FILLED in 8.4s.
    (phone("take1a", os.path.join(SRC, "take1.mp4"), start=0.0, length=12.4, cap="A real order on mainnet, from the wallet. Jupiter fills it."),
     [("tap", 2.0, 1.0), ("tap", 3.4, 1.0), ("whoosh", 4.2, 0.6), ("hit", 6.3, 1.0)]),
    (still("tx1", os.path.join(SRC, "shot-tx-b.png"), 5.0, cap="The signed transaction: Success, signer Wallet B, program Jupiter Prediction Market."),
     [("hit", 0.0, 0.7)]),
    # Take 1, the share: share sheet, WhatsApp, the challenge text with the receipt link.
    (phone("take1b", os.path.join(SRC, "take1.mp4"), start=12.4, cap="Send the receipt to a mate. They can back it or take the other side.",
           blur=((0, 536, 426, 116, 0, 2.1), (0, 176, 426, 470, 1.9, 3.7), (0, 836, 170, 56, 1.9, 3.7))),
     [("tap", 0.4, 1.0), ("ping", 3.2, 1.0)]),
    (scene("card-fade"), [("hit", 0.0, 1.0)]),
    # Take 2, Wallet A opens the link: receipt checked on-chain, Fade, head to head with B.
    (phone("take2a", os.path.join(SRC, "take2.mp4"), start=0.0, length=7.8, cap="The receipt is checked against the chain. Fade takes the other side."),
     [("tap", 1.6, 1.0), ("tick", 3.0, 1.0), ("tap", 7.0, 1.0)]),
    # Stake, quote, Backpack asks for the signature, Sent, FILLED, the head-to-head page.
    (phone("take2b", os.path.join(SRC, "take2.mp4"), start=7.8, cap="Their own wallet signs it. Opposite side, same game."),
     [("tap", 1.0, 1.0), ("tap", 3.4, 1.0), ("tap", 5.2, 1.0), ("tap", 7.0, 1.0), ("whoosh", 7.6, 0.6), ("hit", 11.2, 1.0), ("tap", 16.0, 1.0)]),
    (still("tx2", os.path.join(SRC, "shot-tx-a.png"), 5.0, cap="Wallet A's transaction: USDC swapped and the position opened, one signature."),
     [("hit", 0.0, 0.7)]),
    (scene("side"), [("tick", 0.3, 1.0), ("tick", 0.6, 1.0)]),
    (still("vs", os.path.join(SRC, "shot-web-vs-big.png"), 8.0, cap="Head to head: both positions, one page, live score. Share it as a card."),
     [("hit", 0.2, 0.8)]),
    (scene("build"), [("tick", 0.4, 1.0), ("tick", 2.2, 1.0), ("tick", 5.0, 1.0)]),
    (scene("end"), [("hit", 0.0, 1.0)]),
]

# Concat the picture.
lst = os.path.join(COMP, "cut.txt")
offsets, t0 = [], 0.0
with open(lst, "w", encoding="utf-8") as fh:
    for path, _ in cut:
        fh.write(f"file '{os.path.abspath(path).replace(chr(92), '/')}'\n")
        offsets.append(t0)
        t0 += duration(path)
silent = os.path.join(COMP, "picture.mp4")
run(["-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", silent])
total = t0

# Place every sound at its absolute time, add the click track, mix.
inputs, filters, labels = [], [], []
i = 1  # input 0 is the picture
for (path, events), off in zip(cut, offsets):
    for name, at, gain in events:
        inputs += ["-i", os.path.join(SFX, f"{name}.wav")]
        ms = int((off + at) * 1000)
        filters.append(f"[{i}:a]volume={gain},adelay={ms}|{ms}[s{i}]")
        labels.append(f"[s{i}]")
        i += 1
inputs += ["-i", os.path.join(SFX, "click120.wav")]
filters.append(f"[{i}:a]volume=0.35,atrim=0:{total:.3f}[s{i}]")
labels.append(f"[s{i}]")
i += 1
mix = f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:dropout_transition=0,alimiter=limit=0.95[mix]"
out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else os.path.join(F, "evens-cut-v1.mp4")
run(["-i", silent, *inputs, "-filter_complex", ";".join(filters + [mix]), "-map", "0:v", "-map", "[mix]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", out])
print(f"cut: {out}  {total:.1f}s")
for (path, _), off in zip(cut, offsets):
    print(f"  {off:6.1f}  {os.path.basename(path)}")
