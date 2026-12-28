"""Run with a path to node_modules containing @fontsource/anton and lucide-static."""
import shutil
import sys
from io import BytesIO
from pathlib import Path
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, gaussian_filter

root = Path(__file__).resolve().parents[2]
modules = Path(sys.argv[1])
out = root / "mine/art"
lucide = modules / "lucide-static"
anton = modules / "@fontsource/anton"
shutil.copy(lucide/"font/lucide.ttf", out)
shutil.copy(lucide/"LICENSE", out/"lucide-license.txt")
shutil.copy(anton/"LICENSE", out/"anton-license.txt")
shutil.copy(root/"src/assets/hubot-sans-LICENSE.txt", out)
ui = TTFont(root/"src/assets/hubot-sans.woff2")
ui.flavor = None
ui.save(out/"hubot.ttf")
mark = Image.open(root/"public/apple-touch-icon.png").convert("RGBA")
mark.putalpha(mark.convert("L"))
mark.save(out/"studio.png")

face = TTFont(anton/"files/anton-latin-400-normal.woff2")
face.flavor = None
data = BytesIO()
face.save(data)
font = ImageFont.truetype(BytesIO(data.getvalue()), 231)
letters = Image.new("L", (1400, 360))
draw = ImageDraw.Draw(letters)
offset = 23
for letter in "DEEP MINE":
    draw.text((offset, 16), letter, font=font, fill=255)
    offset += font.getlength(letter) + 5
box = letters.getbbox()
letters = letters.crop((0, box[1]-14, box[2]+24, box[3]+32))
mask = np.asarray(letters, float) / 255
rng = np.random.default_rng(12)
grain = rng.normal(size=mask.shape)
wear = gaussian_filter(grain, 2) * 6 + grain * 0.35
dist = distance_transform_edt(mask > 0.5) - distance_transform_edt(mask <= 0.5) + wear * 0.85
dy, dx = np.gradient(gaussian_filter(np.clip(dist, 0, 6), 1.3))
y, x = np.mgrid[:mask.shape[0], :mask.shape[1]]
t = y / (mask.shape[0]-32)
shine = 0.12 * np.cos(x / 120) + 0.28 * np.sin(0.013*x + t*7)
texture = 9*grain + 7*wear + 65*(dy+0.45*dx) + shine*33 - np.maximum(0, wear-1.7)*106
base = np.stack([np.interp(t, [0, .32, .66, 1], ramp) for ramp in
                 [(255, 255, 249, 230), (239, 216, 177, 125), (190, 134, 70, 28)]], -1)
canvas = Image.new("RGBA", letters.size)
for z in range(17, -1, -1):
    color = base + texture[:, :, None] if not z else base * [0.49, 0.35, 0.22] + (grain*8-z*2)[:, :, None]
    layer = Image.fromarray(np.uint8(np.clip(color, 0, 255)))
    layer.putalpha(Image.fromarray(np.uint8(255 * np.clip(dist + 0.5, 0, 1))))
    canvas.alpha_composite(layer, (0, z))
canvas.save(out/"title.png")
