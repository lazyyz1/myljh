from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts"
BRANDING = ROOT / "assets" / "branding"
FONT_REGULAR = Path(r"C:\Windows\Fonts\msyh.ttc")
FONT_BOLD = Path(r"C:\Windows\Fonts\msyhbd.ttc")


def font(size, bold=False):
    path = FONT_BOLD if bold and FONT_BOLD.exists() else FONT_REGULAR
    return ImageFont.truetype(str(path), size)


def vertical_gradient(size, top, bottom):
    image = Image.new("RGB", size, top)
    draw = ImageDraw.Draw(image)
    for y in range(size[1]):
        ratio = y / max(1, size[1] - 1)
        color = tuple(round(top[i] * (1 - ratio) + bottom[i] * ratio) for i in range(3))
        draw.line((0, y, size[0], y), fill=color)
    return image


def draw_mark(size=512):
    scale = size / 512
    image = vertical_gradient((size, size), (30, 132, 123), (20, 91, 101)).convert("RGBA")
    draw = ImageDraw.Draw(image)

    def box(values):
        return tuple(round(value * scale) for value in values)

    glow = Image.new("RGBA", image.size, (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse(box((92, 54, 420, 382)), fill=(255, 221, 103, 46))
    glow = glow.filter(ImageFilter.GaussianBlur(round(42 * scale)))
    image.alpha_composite(glow)
    draw = ImageDraw.Draw(image)

    draw.ellipse(box((105, 92, 255, 242)), fill=(255, 203, 72, 255), outline=(255, 231, 151, 255), width=max(1, round(10 * scale)))
    draw.ellipse(box((265, 76, 417, 228)), fill=(255, 183, 51, 255), outline=(255, 225, 128, 255), width=max(1, round(10 * scale)))

    shadow = Image.new("RGBA", image.size, (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(box((84, 224, 428, 424)), radius=46 * scale, fill=(5, 49, 56, 72))
    shadow = shadow.filter(ImageFilter.GaussianBlur(round(18 * scale)))
    image.alpha_composite(shadow)
    draw = ImageDraw.Draw(image)

    draw.rounded_rectangle(box((80, 180, 432, 304)), radius=56 * scale, fill=(255, 207, 74, 255))
    draw.rounded_rectangle(box((96, 198, 416, 296)), radius=42 * scale, outline=(255, 237, 168, 255), width=max(1, round(8 * scale)))
    draw.rounded_rectangle(box((80, 260, 432, 424)), radius=42 * scale, fill=(245, 174, 43, 255))
    draw.rectangle(box((80, 282, 432, 324)), fill=(255, 197, 59, 255))
    draw.rounded_rectangle(box((224, 272, 288, 346)), radius=18 * scale, fill=(20, 104, 103, 255))
    draw.ellipse(box((244, 291, 268, 315)), fill=(255, 230, 143, 255))
    draw.rounded_rectangle(box((120, 348, 392, 376)), radius=14 * scale, fill=(224, 140, 27, 255))

    draw.polygon([box((400, 92))[0:2], box((414, 122))[0:2], box((446, 136))[0:2], box((414, 150))[0:2], box((400, 182))[0:2], box((386, 150))[0:2], box((354, 136))[0:2], box((386, 122))[0:2]], fill=(255, 244, 183, 255))
    return image


def draw_cover(mark):
    width, height = 1000, 800
    cover = vertical_gradient((width, height), (244, 251, 248), (224, 241, 241)).convert("RGBA")
    draw = ImageDraw.Draw(cover)

    draw.rounded_rectangle((58, 58, 942, 742), radius=48, fill=(255, 255, 255, 232), outline=(255, 255, 255, 255), width=3)
    draw.rounded_rectangle((558, 116, 864, 684), radius=38, fill=(247, 250, 253, 255), outline=(221, 232, 237, 255), width=2)
    draw.text((116, 156), "小金宝", font=font(82, bold=True), fill=(27, 74, 77, 255))
    draw.text((120, 272), "个人记账与财务管理", font=font(31), fill=(89, 115, 119, 255))
    draw.rounded_rectangle((120, 350, 440, 420), radius=20, fill=(30, 132, 123, 255))
    draw.text((160, 365), "每一笔，都心里有数", font=font(26, bold=True), fill=(255, 255, 255, 255))

    small_mark = mark.resize((118, 118), Image.Resampling.LANCZOS)
    cover.alpha_composite(small_mark, (652, 150))
    draw = ImageDraw.Draw(cover)
    draw.text((622, 294), "本月结余", font=font(22), fill=(104, 125, 132, 255))
    draw.text((622, 334), "¥ 3,860.00", font=font(38, bold=True), fill=(28, 67, 72, 255))
    draw.rounded_rectangle((606, 414, 816, 520), radius=18, fill=(234, 246, 243, 255))
    draw.text((632, 438), "预算进度", font=font(20), fill=(78, 111, 108, 255))
    draw.rounded_rectangle((632, 484, 790, 496), radius=6, fill=(207, 224, 222, 255))
    draw.rounded_rectangle((632, 484, 738, 496), radius=6, fill=(245, 174, 43, 255))
    draw.rounded_rectangle((606, 544, 816, 626), radius=18, fill=(255, 246, 221, 255))
    draw.text((632, 568), "储蓄目标  68%", font=font(21, bold=True), fill=(119, 89, 30, 255))
    return cover.convert("RGB")


ARTIFACTS.mkdir(exist_ok=True)
BRANDING.mkdir(parents=True, exist_ok=True)

mark = draw_mark()
mark.convert("RGB").save(ARTIFACTS / "xiaojinbao-icon.png", quality=96)
mark.convert("RGB").save(ARTIFACTS / "money-pulse-icon.png", quality=96)
mark.resize((256, 256), Image.Resampling.LANCZOS).save(BRANDING / "xiaojinbao-avatar.png")
draw_cover(mark).save(ARTIFACTS / "xiaojinbao-cover.png", quality=96)

print("Generated Xiaojinbao icon, avatar, and cover assets.")
