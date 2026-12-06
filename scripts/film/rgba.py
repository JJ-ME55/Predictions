# Forces every PNG in a sequence folder to RGBA. Playwright writes a fully covered frame without an alpha channel,
# and a pixel-format change mid-sequence makes ffmpeg's image demuxer drop or misplace frames.
import sys, glob
from PIL import Image
n = 0
for p in sorted(glob.glob(sys.argv[1].rstrip("/\\") + "/*.png")):
    im = Image.open(p)
    if im.mode != "RGBA":
        im.convert("RGBA").save(p); n += 1
print(f"rgba: {n} frames converted in {sys.argv[1]}")
