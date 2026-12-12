"""Rebuild gallery media from the approved Your World print. Run from the repo root.
Requires Pillow, numpy, qrcode, zxing-cpp and ffmpeg with libx264.
"""

from PIL import Image
import numpy as np
import subprocess
import math
import qrcode
import zxingcpp

for name, url in [
    ("apple", "https://apps.apple.com/app/id6831712742"),
    ("android", "https://play.google.com/store/apps/details?id=com.jorgeaguirre.inlay"),
]:
    qr = qrcode.make(url, border=4, box_size=7)
    qr.save("assets/collection/" + name + ".png")
    assert zxingcpp.read_barcode(qr.get_image().convert("L")).text == url
n = 960
paper = np.array(
    Image.open("assets/collection/products/world.png")
    .convert("RGB")
    .resize((1800, 1200)),
    dtype=np.float32,
)
y, x = np.mgrid[:n, :n].astype("f")
x = (x + 0.5 - n / 2) / (n / 2)
y = -((y + 0.5 - n / 2) / (n / 2))
z = np.sqrt(np.maximum(0, 1 - x * x - y * y))
tilt = np.radians(23.0).astype("f")
phi = np.arcsin(np.clip(y * np.cos(tilt) + z * np.sin(tilt), -1, 1))
lon = np.arctan2(x, z * np.cos(tilt) - y * np.sin(tilt))


# Natural Earth I projection from atlas/js/globe-shaders.js. The map occupies
# (64,66,1672,820) on the 1800 by 1200 proof, excluding flags and caption.
def sy(p):
    return p * (
        1.007226
        + p**2 * (0.015085 + p**4 * (-0.044475 + 0.028874 * p**2 - 0.005916 * p**4))
    )


k = 39300 / (2 * np.pi * 0.8707)
row = (
    (476 + (k * (sy(np.pi / 2) - sy(phi)) - 10400) * 820 / 19400)
    .clip(67, 879)
    .astype("i")
)
dx = (
    k
    * (
        0.8707
        - 0.131979 * phi**2
        + phi**4 * (-0.013791 + phi**8 * (0.003971 * phi**2 - 0.001529 * phi**4))
    )
    * 820
    / 19400
)
light = np.maximum(0, 0.78 * z - 0.43 * x + 0.51 * y)
tone = ((0.48 + 0.52 * light + 0.10 * z) * (1 - 0.17 * (1 - z) ** 2))[:, :, None]
glint = ((1 - z) ** 4 * (0.3 + 0.7 * np.maximum(0, y - x)))[:, :, None] * np.array(
    [236, 207, 145], dtype="f"
)
grid = np.clip(1 - abs(np.sin(phi * 12)) * 46, 0, 1) * z * 0.07


def render(angle):
    l = lon + math.radians(angle)
    col = 900 + dx * l
    i = col.astype("i")
    a = (col - i.astype("f"))[:, :, None]
    pix = paper[row, i] * (1 - a) + paper[row, i + 1] * a
    pix[phi > 1.46] = [245, 240, 228]
    ink = 1 - grid - np.clip(1 - abs(np.sin(l * 12)) * 42, 0, 1) * z * 0.07
    return np.clip(pix * tone * ink[:, :, None] + glint, 0, 255).astype("uint8")


out = "assets/collection/orbit"
Image.fromarray(render(-64)).save(out + ".webp", quality=92)
proc = subprocess.Popen(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "960x960",
        "-r",
        "30",
        "-i",
        "-",
        "-an",
        "-c:v",
        "libx264",
        "-vf",
        "scale=832:832",
        "-preset",
        "slow",
        "-crf",
        "21",
        "-threads",
        "4",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        out + ".mp4",
    ],
    stdin=subprocess.PIPE,
)
for t in np.linspace(0, 1, 144):
    proc.stdin.write(render(-64 + 49 * (t * t * (3 - 2 * t))).tobytes())
proc.stdin.close()
if proc.wait():
    raise RuntimeError("Could not encode gallery video")
