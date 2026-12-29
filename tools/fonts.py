"""Makes the typefaces in web/assets.

Usage: python tools/fonts.py HostGrotesk[wght].ttf GeistMono[wght].ttf
Needs fonttools, shapely and svgpathtools. Both typefaces come from github.com/google/fonts.

The window takes line height and tracking from the font file, so each use gets a file of its own. The
icons and the bots are a font too, because the window draws text sharper than anything else.
"""
import math
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from shapely.geometry import LineString, MultiPolygon, Polygon
from shapely.ops import unary_union
from svgpathtools import parse_path

OUT = Path(__file__).parent.parent / "web" / "assets"

# name, source, weight, line height, tracking. The last two are shares of the size.
FACES = [
    ("Sans-Regular", 0, 400, 22 / 15, 0), ("Sans-Medium", 0, 500, 22 / 15, 0), ("Sans-SemiBold", 0, 600, 22 / 15, 0),
    ("Prose-Regular", 0, 400, 25 / 15.5, 0), ("Prose-Medium", 0, 500, 25 / 15.5, 0), ("Prose-SemiBold", 0, 600, 25 / 15.5, 0),
    ("Head-SemiBold", 0, 600, 1.35, -0.02), ("Title-SemiBold", 0, 600, 1.3, -0.045),
    ("Mono-Regular", 1, 400, 1.6, 0), ("Mono-Medium", 1, 500, 1.6, 0),
]


def face(source, name, weight, line, tracking):
    font = instantiateVariableFont(TTFont(source), {"wght": weight})
    em = font["head"].unitsPerEm
    head, os2 = font["hhea"], font["OS/2"]
    # The extra space goes above and below in equal parts, as browsers do it.
    extra = (line * em - (head.ascent - head.descent)) / 2
    up, down = round(head.ascent + extra), round(-head.descent + extra)
    head.ascent, head.descent, head.lineGap = up, -down, 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = up, -down, 0
    os2.usWinAscent, os2.usWinDescent = up, down
    os2.usWeightClass = weight
    if tracking:
        for glyph, (advance, left) in font["hmtx"].metrics.items():
            if advance:
                font["hmtx"].metrics[glyph] = (max(0, advance + round(tracking * em)), left)
    family = "Bloody " + name.split("-")[0]
    for record in list(font["name"].names):
        if record.nameID in (1, 16):
            record.string = family
        elif record.nameID in (2, 17):
            record.string = name.split("-")[1]
        elif record.nameID == 4:
            record.string = f"{family} {name.split('-')[1]}"
        elif record.nameID == 6:
            record.string = "Bloody" + name
        elif record.nameID in (3, 25):
            font["name"].names.remove(record)
    if "STAT" in font:
        del font["STAT"]
    font.save(OUT / f"{name}.ttf")


# Drawn on 24 by 24 with a round pen.
ICONS = {
    "plus": "M12 5v14M5 12h14", "search": "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4", "side": "M4 5h16v14H4zM9.5 5v14",
    "folder": "M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z", "file": "M6 3h8l4 4v14H6zM14 3v4h4",
    "term": "M5 7l5 5-5 5M12 17h7", "check": "M5 12.5l4.5 4.5L19 7.5", "x": "M6 6l12 12M18 6L6 18", "up": "M12 19V5M6 11l6-6 6 6",
    "down": "M6 9l6 6 6-6", "right": "M9 6l6 6-6 6",
    "gear": "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1",
    "note": "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3", "skill": "M13 3L5 14h6l-1 7 8-11h-6z", "shield": "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z",
    "copy": "M9 9h11v11H9zM5 15H4V4h11v1", "undo": "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12", "pen": "M4 20l1-4L16 5l3 3L8 19z",
    "globe": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    "sun": "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v2M12 19v2M3 12h2M19 12h2", "cpu": "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
    "min": "M6 12h12", "max": "M6 6h12v12H6z", "menu": "M4 8h16M4 16h16", "clip": "M20 11l-8 8a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8",
    "retry": "M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4", "clock": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2", "restore": "M9 9V5h10v10h-4M5 9h10v10H5z",
    "image": "M4 5h16v14H4zM8.5 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4 16l5-4 4 3.5 3-2.5 4 3.5", "bin": "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5",
    "dots": "M6 12h.01M12 12h.01M18 12h.01", "more": "M12 6h.01M12 12h.01M12 18h.01",
    "fork": "M7 21V3M7 15h4a6 6 0 0 0 6-6V5M13.5 8l3.5-4 3.5 4",
    "arrow": "M5 12h14M13 6l6 6-6 6",
    "left": "M15 6l-6 6 6 6",
    "link": "M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3A4.5 4.5 0 0 0 11 19.4l1.2-1.2",
    "branch": "M7 4v10M7 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 10a7 7 0 0 1-7 7",
    "flag": "M5 21V4M5 5h13l-3 4.5 3 4.5H5", "mail": "M3.5 6h17v12.5h-17zM4 6.8l8 6.4 8-6.4",
    "mic": "M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3",
    "plug": "M9 3v5M15 3v5M5.5 8h13v2.5a6.5 6.5 0 0 1-13 0zM12 17v4",
    "home": "M3.5 11.5L12 4l8.5 7.5M6 9.5V20h12V9.5M10 20v-5.5h4V20",
    "chat": "M4 5h16v11h-8.5L7 20v-4H4z",
    "sound": "M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9.2a4 4 0 0 1 0 5.6M18 6.7a7.5 7.5 0 0 1 0 10.6",
    "halt": "M6.5 6.5h11v11h-11z",
    "camera": "M3.5 8h4l1.7-2.5h5.6L16.5 8h4v11h-17zM12 16.6a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z",
}
PEN = 1.84
HEAVY = {"up": 2.3, "x": 2.3, "dots": 2.6}


def ring(count, r, d):
    out = ""
    for i in range(count):
        a = i / count * math.pi * 2
        x, y = 32 + math.cos(a) * d, 33 + math.sin(a) * d
        out += f"M{x - r:.1f} {y:.1f}a{r} {r} 0 1 1 {2 * r} 0a{r} {r} 0 1 1 -{2 * r} 0Z"
    return out


# Drawn on 64 by 64: the body, how far down the eyes are, and half the distance between them.
SHAPES = [
    ("M32 0C34.5 0 36.5 2 37.5 5C40.5 15 55 24 55 40A23 23 0 0 1 9 40C9 24 23.5 15 26.5 5C27.5 2 29.5 0 32 0Z", 35, 10),
    ("M6 18A14 14 0 0 1 20 4H44A14 14 0 0 1 58 18V45A10.5 10.5 0 0 1 37 45V44A5 5 0 0 0 27 44V52A10.5 10.5 0 0 1 6 52Z", 23, 9),
    (ring(8, 10, 20) + "M12 33a20 20 0 1 1 40 0a20 20 0 1 1 -40 0Z", 33, 9),
    ("M3 52C3 30 14 13 32 13S61 30 61 52A6 6 0 0 1 55 58H9A6 6 0 0 1 3 52Z", 37, 9),
    ("M4 33a28 28 0 1 1 56 0a28 28 0 1 1 -56 0Z", 31, 9),
    ("M11 25A21 21 0 0 1 53 25V40A21 21 0 0 1 11 40Z", 26, 7.5),
    ("M27 6.5A7 7 0 0 1 37 6.5L58.5 28A7 7 0 0 1 58.5 38L37 59.5A7 7 0 0 1 27 59.5L5.5 38A7 7 0 0 1 5.5 28Z", 33, 9),
    ("M4 19A14 14 0 0 1 32 19A14 14 0 0 1 60 19V38A22 22 0 0 1 38 60H26A22 22 0 0 1 4 38Z", 37, 9),
]


def lines(d, steps=48):
    for part in parse_path(d).continuous_subpaths():
        points = []
        for segment in part:
            count = 1 if type(segment).__name__ == "Line" else steps
            points += [segment.point(i / count) for i in range(count)]
        points.append(part[-1].end)
        yield [(p.real, p.imag) for p in points]


def stroke(d, width):
    shapes = []
    for points in lines(d):
        # A line without a length is a dot.
        shapes.append(LineString(points).buffer(width / 2, quad_segs=24))
    return unary_union(shapes)


def fill(d):
    return unary_union([Polygon(points).buffer(0) for points in lines(d)])


def ellipse(x, y, rx, ry):
    return Polygon([(x + rx * math.cos(i / 64 * math.tau), y + ry * math.sin(i / 64 * math.tau)) for i in range(64)])


def eye(mood, x, y):
    if mood == 0:
        return ellipse(x, y, 4.4, 6.2)
    if mood == 1:
        return ellipse(x + 3, y + 2, 4.4, 4.4)
    if mood == 2:
        return ellipse(x, y - 1, 5, 7.8)
    if mood == 3:
        return stroke(f"M{x - 5.5} {y + 2}q5.5 -8 11 0", 3.6)
    if mood == 4:
        return stroke(f"M{x - 4} {y - 4}l8 8M{x + 4} {y - 4}l-8 8", 3.6)
    return LineString([(x - 4.2, y + 1.8), (x + 4.2, y + 1.8)]).buffer(1.8, quad_segs=24)


EM = 4096


def glyph(shape, size):
    pen = TTGlyphPen(None)
    scale = EM / size
    for poly in shape.geoms if isinstance(shape, MultiPolygon) else [shape]:
        for ringed, outer in [(poly.exterior, True)] + [(hole, False) for hole in poly.interiors]:
            points = [(round(x * scale), round(EM - y * scale)) for x, y in ringed.coords[:-1]]
            points = [p for i, p in enumerate(points) if p != points[i - 1]]
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
            # TrueType fills to the right of a line, so outlines run clockwise and holes do not.
            if (area > 0) == outer:
                points.reverse()
            pen.moveTo(points[0])
            for point in points[1:]:
                pen.lineTo(point)
            pen.closePath()
    return pen.glyph()


def signs():
    glyphs, chars = {".notdef": TTGlyphPen(None).glyph()}, {}
    for i, (name, d) in enumerate(ICONS.items()):
        glyphs[name] = glyph(stroke(d, HEAVY.get(name, PEN) if name == "dots" else PEN), 24)
        chars[0xE000 + i] = name
        if name in ("up", "x"):
            glyphs[name + "-heavy"] = glyph(stroke(d, HEAVY[name]), 24)
            chars[0xE080 + i] = name + "-heavy"
    for i, (d, y, gap) in enumerate(SHAPES):
        glyphs[f"body{i}"] = glyph(fill(d), 64)
        chars[0xE100 + i] = f"body{i}"
        for mood in range(6):
            glyphs[f"eyes{i}{mood}"] = glyph(unary_union([eye(mood, 32 - gap, y), eye(mood, 32 + gap, y)]), 64)
            chars[0xE200 + i * 8 + mood] = f"eyes{i}{mood}"
    build = FontBuilder(EM, isTTF=True)
    build.setupGlyphOrder(list(glyphs))
    build.setupCharacterMap(chars)
    build.setupGlyf(glyphs)
    build.setupHorizontalMetrics({name: (EM, glyphs[name].xMin if glyphs[name].numberOfContours else 0) for name in glyphs})
    build.setupHorizontalHeader(ascent=EM, descent=0)
    build.setupNameTable({"familyName": "Bloody Signs", "styleName": "Regular", "psName": "BloodySigns-Regular", "fullName": "Bloody Signs"})
    build.setupOS2(sTypoAscender=EM, sTypoDescender=0, sTypoLineGap=0, usWinAscent=EM, usWinDescent=0)
    build.setupPost()
    build.save(OUT / "Signs-Regular.ttf")
    return list(ICONS)


def dots():
    """Every letter is a dot, for fields that nobody should read over a shoulder. Lines are as high as in Sans-Regular."""
    pen = TTGlyphPen(None)
    points = [(round(260 + 135 * math.sin(i / 32 * math.tau)), round(350 + 135 * math.cos(i / 32 * math.tau))) for i in range(32)]
    pen.moveTo(points[0])
    for point in points[1:]:
        pen.lineTo(point)
    pen.closePath()
    glyphs = {".notdef": TTGlyphPen(None).glyph(), "dot": pen.glyph()}
    build = FontBuilder(1000, isTTF=True)
    build.setupGlyphOrder(list(glyphs))
    build.setupCharacterMap({code: "dot" for part in (range(0x20, 0x250), range(0x370, 0x530), range(0x2010, 0x2040), range(0x20A0, 0x20C0)) for code in part})
    build.setupGlyf(glyphs)
    build.setupHorizontalMetrics({".notdef": (520, 0), "dot": (520, 125)})
    build.setupHorizontalHeader(ascent=1083, descent=-384)
    build.setupNameTable({"familyName": "Bloody Dots", "styleName": "Regular", "psName": "BloodyDots-Regular", "fullName": "Bloody Dots"})
    build.setupOS2(sTypoAscender=1083, sTypoDescender=-384, sTypoLineGap=0, usWinAscent=1083, usWinDescent=384)
    build.setupPost()
    build.save(OUT / "Dots-Regular.ttf")


for name, source, *rest in FACES:
    face(sys.argv[1 + source], name, *rest)
print(" ".join(signs()))
dots()
# A browser has line height and tracking of its own, so it gets one file for every weight.
for name, source in (("HostGrotesk", sys.argv[1]), ("GeistMono", sys.argv[2])):
    font = TTFont(source)
    font.flavor = "woff2"
    font.save(OUT / f"{name}.woff2")
