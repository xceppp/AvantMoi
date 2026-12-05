from PIL import Image
from pathlib import Path

src = Path(
    r"C:\Users\hp\.cursor\projects\c-Users-hp-Desktop-AvantMoi\assets"
    r"\c__Users_hp_AppData_Roaming_Cursor_User_workspaceStorage_4e8d374a8f8f74b4621dd79c3499209b_images_"
    r"40b7911f-5c40-435d-b525-0758c5571579-1fd5dfa0-fae4-4c13-8d89-4841c6833726.png"
)
out_dir = Path(r"c:\Users\hp\Desktop\AvantMoi\public")
logos = Path(r"c:\Users\hp\Desktop\AvantMoi\logos")
out_dir.mkdir(exist_ok=True)
logos.mkdir(exist_ok=True)

img = Image.open(src).convert("RGBA")
pixels = img.load()
w, h = img.size

for y in range(h):
    for x in range(w):
        r, g, b, a = pixels[x, y]
        if r >= 245 and g >= 245 and b >= 245:
            pixels[x, y] = (255, 255, 255, 0)
        elif r >= 235 and g >= 235 and b >= 235:
            alpha = max(0, min(255, int((250 - (r + g + b) / 3) * 12)))
            pixels[x, y] = (r, g, b, alpha)

bbox = img.getbbox()
if bbox:
    img = img.crop(bbox)
    pad = 24
    canvas = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(img, (pad, pad), img)
    img = canvas

img.save(out_dir / "logo-avantmoi.png", "PNG")
img.save(logos / "logo-avantmoi-official.png", "PNG")

side = max(img.width, img.height)
sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
sq.paste(img, ((side - img.width) // 2, (side - img.height) // 2), img)
sq.resize((512, 512), Image.Resampling.LANCZOS).save(out_dir / "logo-avantmoi-512.png", "PNG")
print("saved", out_dir / "logo-avantmoi.png", img.size)
