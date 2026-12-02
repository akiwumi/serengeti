"""Concept art for the Serengeti world, in the African 2.5D style of the animals.

  seronera-valley  - the first region as a diorama scene (foreground frame,
                     midground with the Seronera families, hazy background)
  (the map is built from real geography by build_map.py)

These are painted mock-ups of how the 3D diorama should look, not 3D assets.
Run: python3 build_world.py   (needs Google Chrome for PNG export)
"""
import math
import random
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
ANIMALS = HERE.parent / "Animals"
sys.path.insert(0, str(ANIMALS))
from african_rig import (arcs, blob, d, dot_ring, dot_row, leaf, petal_ring, petal_row,  # noqa: E402
                         scatter, smooth_closed, stroke)

SPRITES = ANIMALS / "serengeti-animals-african"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# shared palette (design doc: ochre grass, sage woodland, terracotta earth,
# dusty blue water, pale warm sky - slightly muted to match the animals)
SKY_T, SKY_B = "#F3E4CB", "#F7E9D0"
OCHRE, OCHRE_L, OCHRE_D = "#D9AE64", "#E8C98C", "#B98A44"
SAGE, SAGE_L, SAGE_D = "#9FA676", "#B9BE8E", "#7C8558"
TERRA, TERRA_D = "#B8734E", "#8E5236"
WATER, WATER_L, WATER_D = "#8FA9B4", "#B4C8CE", "#6F8D9A"
GRANITE, GRANITE_L, GRANITE_D = "#B7A795", "#D3C6B5", "#8E7E6E"
BARK, BARK_D = "#7A5A44", "#5A4030"
CREAM, UMBER = "#F6E8CB", "#4E2A1A"


def grain(fid, slope=.2):
    return f'''<filter id="{fid}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="1.05" numOctaves="2" seed="11" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .13  0 0 0 0 .08  0 0 0 -1.6 1.1" result="g"/>
  <feComposite in="g" in2="SourceAlpha" operator="in" result="gm"/>
  <feComponentTransfer in="gm" result="gs"><feFuncA type="linear" slope="{slope}"/></feComponentTransfer>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gs"/></feMerge></filter>'''


def lg(gid, stops, x2=0, y2=1):
    return (f'<linearGradient id="{gid}" x1="0" y1="0" x2="{x2}" y2="{y2}">' +
            "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>')


def rg(gid, inner, outer, cx=.4, cy=.3, r=.75):
    return (f'<radialGradient id="{gid}" cx="{cx}" cy="{cy}" r="{r}"><stop offset="0" stop-color="{inner}"/>'
            f'<stop offset="1" stop-color="{outer}"/></radialGradient>')


def ell(cx, cy, rx, ry, fill, op=1, extra=""):
    o = f' opacity="{op}"' if op != 1 else ""
    return f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{fill}"{o}{extra}/>'


# ================================================================== scene props
def contact_shadow(x, y, rx, op=.28):
    return ell(x, y, rx, rx * .16, "url(#cshadow)", op)


def tuft(x, y, s, c1=OCHRE_D, c2=OCHRE_L, n=6):
    """Plump grass tuft: fanned flame petals in two tones."""
    out = ""
    for i in range(n):
        a = -math.pi / 2 + (i - (n - 1) / 2) * .28
        out += leaf(x + (i - (n - 1) / 2) * 3 * s, y, a, 34 * s * (1 - abs(i - (n - 1) / 2) * .12), 11 * s, c1 if i % 2 else c2)
    return out


def acacia(x, y, s, canopy=SAGE, light=SAGE_L, dark=SAGE_D, dots=CREAM):
    """Flat-topped cushion canopy on a forked trunk (Tingatinga acacia)."""
    top = y - 150 * s
    out = contact_shadow(x + 10 * s, y, 110 * s, .22)
    out += stroke(d("M", x, y, "C", x - 2 * s, y - 60 * s, x - 6 * s, y - 100 * s, x - 40 * s, top + 14 * s), BARK, 10 * s)
    out += stroke(d("M", x - 1 * s, y - 70 * s, "C", x + 10 * s, y - 100 * s, x + 30 * s, top + 20 * s, x + 48 * s, top + 14 * s), BARK, 8 * s)
    out += stroke(d("M", x, y, "L", x, y - 40 * s), BARK_D, 12 * s)
    out += petal_row((x - 110 * s, top + 8 * s), (x - 50 * s, top + 26 * s), (x + 50 * s, top + 26 * s), (x + 110 * s, top + 8 * s),
                     12, 16 * s, 14 * s, dark, -1)
    out += ell(x, top, 116 * s, 26 * s, canopy) + ell(x - 8 * s, top - 8 * s, 96 * s, 16 * s, light)
    out += dot_row((x - 80 * s, top + 4 * s), (x - 30 * s, top + 12 * s), (x + 30 * s, top + 12 * s), (x + 80 * s, top + 4 * s), 9, dots, 2.4 * s)
    return out


def sausage_tree(x, y, s):
    """Kigelia: dense round canopy with hanging sausage fruit."""
    out = contact_shadow(x + 8 * s, y, 120 * s, .25)
    out += f'<path d="{d("M", x - 16 * s, y, "C", x - 10 * s, y - 60 * s, x - 14 * s, y - 120 * s, x - 30 * s, y - 170 * s, "L", x + 30 * s, y - 170 * s, "C", x + 14 * s, y - 120 * s, x + 12 * s, y - 60 * s, x + 18 * s, y, "Z")}" fill="url(#bark)"/>'
    for cx, cy, r, c in ((-70, -200, 62, SAGE_D), (60, -205, 66, SAGE_D), (0, -240, 74, "#8A9462"), (-40, -250, 54, SAGE), (50, -255, 56, SAGE),
                         (0, -275, 50, SAGE_L)):
        out += ell(x + cx * s, y + cy * s, r * s, r * .82 * s, c)
    out += dot_ring(x, y - 238 * s, 78 * s, 14, CREAM, 2.4 * s, 200, 340, .8)
    for fx, fl in ((-60, 70), (-25, 90), (20, 60), (55, 84), (85, 50), (-90, 46)):
        bx, by = x + fx * s, y - 170 * s
        out += stroke(d("M", bx, by, "L", bx, by + fl * s), "#6A5A3A", 2 * s)
        out += ell(bx, by + fl * s + 14 * s, 6 * s, 16 * s, "#9C7A4E") + ell(bx - 2 * s, by + fl * s + 8 * s, 2 * s, 6 * s, "#C4A274", .7)
    return out


def kopje(x, y, s, haze=0.0, seed=1):
    """Stacked granite boulders with a soft rim of light."""
    rng = random.Random(seed)
    stones = [(-120, -40, 80, 50), (-30, -60, 100, 70), (90, -40, 76, 52), (-70, -130, 64, 48), (40, -140, 72, 54),
              (-10, -205, 52, 40), (150, -18, 50, 30), (-170, -16, 46, 28)]
    out = contact_shadow(x, y, 220 * s, .25)
    for sx, sy, rx, ry in stones:
        rx *= rng.uniform(.9, 1.1)
        out += ell(x + sx * s, y + sy * s, rx * s, ry * s, "url(#granite)")
        out += ell(x + sx * s - rx * s * .2, y + sy * s - ry * s * .45, rx * s * .55, ry * s * .22, GRANITE_L, .55)
    out += arcs(x - 30 * s, y - 60 * s, [30 * s, 46 * s], 200, 330, GRANITE_D, 3 * s, .35)
    for tx in (-200, -150, 120, 190):
        out += tuft(x + tx * s, y + 4 * s, .7 * s)
    if haze:
        out = f'<g opacity="{1 - haze * .4}">{out}</g>'
    return out


def hut(x, y, s):
    """Ranger outpost banda: painted mud wall, thatched cone roof, pennant."""
    out = contact_shadow(x, y, 120 * s, .3)
    wall = d("M", x - 70 * s, y - 100 * s, "L", x + 70 * s, y - 100 * s, "L", x + 70 * s, y - 10 * s, "Q", x, y + 12 * s, x - 70 * s, y - 10 * s, "Z")
    out += f'<path d="{wall}" fill="url(#wall)"/>'
    out += stroke(d("M", x - 70 * s, y - 40 * s, "Q", x, y - 20 * s, x + 70 * s, y - 40 * s), TERRA_D, 10 * s, .8)
    out += "".join(ell(x + (i - 4) * 16 * s, y - 52 * s + abs(i - 4) * -1.2 * s, 3 * s, 3 * s, CREAM) for i in range(9))
    out += f'<path d="{d("M", x - 20 * s, y - 2 * s, "L", x - 20 * s, y - 60 * s, "Q", x, y - 78 * s, x + 20 * s, y - 60 * s, "L", x + 20 * s, y - 2 * s, "Z")}" fill="#4A3426"/>'
    roof = d("M", x - 100 * s, y - 92 * s, "Q", x, y - 70 * s, x + 100 * s, y - 92 * s, "L", x + 4 * s, y - 210 * s, "L", x - 4 * s, y - 210 * s, "Z")
    out += f'<path d="{roof}" fill="url(#thatch)"/>'
    for k in range(1, 4):
        yy = y - 92 * s - k * 28 * s
        w = 100 * s * (1 - k * .27)
        out += stroke(d("M", x - w, yy, "Q", x, yy + 16 * s * (1 - k * .25), x + w, yy), "#A8803E", 4 * s, .7)
    out += stroke(d("M", x + 120 * s, y, "L", x + 120 * s, y - 230 * s), BARK_D, 5 * s)
    out += f'<path d="{d("M", x + 122 * s, y - 228 * s, "Q", x + 160 * s, y - 220 * s, x + 190 * s, y - 210 * s, "Q", x + 160 * s, y - 198 * s, x + 122 * s, y - 192 * s, "Z")}" fill="{TERRA}"/>'
    out += ell(x + 145 * s, y - 210 * s, 5 * s, 5 * s, CREAM)
    # water tank
    tx = x - 150 * s
    out += contact_shadow(tx, y, 40 * s, .25)
    out += f'<rect x="{tx - 30 * s:.1f}" y="{y - 80 * s:.1f}" width="{60 * s:.1f}" height="{80 * s:.1f}" rx="{10 * s:.1f}" fill="url(#tank)"/>'
    out += ell(tx, y - 80 * s, 30 * s, 8 * s, "#A9B4B0")
    out += "".join(stroke(d("M", tx - 30 * s, y - yy * s, "L", tx + 30 * s, y - yy * s), "#7F8B88", 2 * s, .6) for yy in (25, 50))
    return out


def cloud(x, y, s, fill="url(#cloudg)", op=1):
    out = ""
    for cx, cy, r in ((-60, 0, 34), (-20, -20, 46), (30, -14, 40), (68, 4, 28), (0, 6, 40)):
        out += ell(x + cx * s, y + cy * s, r * s, r * s, fill)
    out += f'<rect x="{x - 90 * s:.1f}" y="{y:.1f}" width="{180 * s:.1f}" height="{24 * s:.1f}" rx="{12 * s:.1f}" fill="{fill}"/>'
    return f'<g opacity="{op}">{out}</g>'


def sprite(name, gx, gy, scale, flip=False):
    """Place an animal SVG so its ground line (y=540, centre x~330) sits at (gx, gy)."""
    svg = (SPRITES / f"{name}.svg").read_text()
    svg = re.sub(r"^<svg ", "<svg ", svg)
    w = 600 * scale
    inner = svg.replace('width="600" height="600"', f'x="{gx - 330 * scale:.1f}" y="{gy - 540 * scale:.1f}" width="{w:.1f}" height="{w:.1f}"', 1)
    if flip:
        return f'<g transform="translate({2 * gx} 0) scale(-1 1)">{inner}</g>'
    return inner


# ================================================================== the scene
def seronera_scene():
    W, H = 1600, 900
    rng = random.Random(3)
    defs = [grain("grain"), '<filter id="blur3"><feGaussianBlur stdDeviation="3.2"/></filter>',
            '<filter id="blur1"><feGaussianBlur stdDeviation="1.2"/></filter>',
            lg("sky", [(0, "#EED9B6"), (.6, SKY_T), (1, SKY_B)]),
            lg("far", [(0, "#CFC3A6"), (1, "#C6BB9C")]),
            lg("plain", [(0, OCHRE_L), (.35, "#E0BC78"), (1, "#C99A52")]),
            lg("haze", [(0, "#F4E6CC"), (.5, "#F4E6CC"), (1, "#F4E6CC")]),
            '<linearGradient id="hazefade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6E8CF" stop-opacity=".85"/>'
            '<stop offset="1" stop-color="#F6E8CF" stop-opacity="0"/></linearGradient>',
            lg("river", [(0, WATER_L), (.5, WATER), (1, WATER_D)]),
            lg("bank", [(0, "#E2C38E"), (1, "#C9A46A")]),
            lg("track", [(0, "#C98A5E"), (1, TERRA)]),
            lg("bark", [(0, BARK), (1, BARK_D)], 1, 0),
            lg("wall", [(0, "#D9A274"), (1, "#B97A50")]),
            lg("thatch", [(0, "#E2BE72"), (1, "#C49A4E")]),
            lg("tank", [(0, "#C2CBC7"), (1, "#8F9B98")], 1, 0),
            rg("granite", GRANITE_L, GRANITE_D, .4, .3, .8),
            rg("sun", "#FFF6DF", "#F8E2B4", .5, .5, .5),
            '<radialGradient id="cshadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#3A2418" stop-opacity="1"/>'
            '<stop offset="1" stop-color="#3A2418" stop-opacity="0"/></radialGradient>',
            '<radialGradient id="cloudg" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#FFFBF2"/><stop offset="1" stop-color="#EFDCC0"/></radialGradient>',
            '<radialGradient id="vignette" cx=".5" cy=".45" r=".75"><stop offset=".6" stop-color="#3A2418" stop-opacity="0"/>'
            '<stop offset="1" stop-color="#3A2418" stop-opacity=".22"/></radialGradient>']

    s = f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
    s += ell(1240, 190, 70, 70, "url(#sun)") + petal_ring(1240, 190, 96, 76, 18, "#F6E2B2", 0, 1.0).replace("<ellipse", '<ellipse opacity="0"')
    s += cloud(330, 150, 1.1, op=.9) + cloud(760, 100, .8, op=.8) + cloud(1450, 260, .7, op=.7)
    # ---- background: horizon hills, far kopjes and acacias, then haze
    s += f'<path d="M0 420 C160 360 300 380 420 400 C560 420 640 360 780 372 C920 384 1020 410 1160 386 C1300 362 1440 380 1600 400 L1600 470 L0 470 Z" fill="url(#far)"/>'
    s += f'<g filter="url(#blur1)">{kopje(1120, 430, .42, seed=4)}{kopje(180, 440, .36, seed=7)}'
    for x in (380, 520, 700, 900, 1000, 1380, 1500):
        s += acacia(x, 440 + rng.uniform(-6, 6), .3)
    s += '</g>'
    s += f'<rect x="0" y="300" width="{W}" height="190" fill="url(#hazefade)" opacity=".9"/>'
    # ---- the plain
    s += f'<path d="M0 450 C300 440 600 452 900 446 C1200 440 1400 448 1600 452 L1600 900 L0 900 Z" fill="url(#plain)"/>'
    for x, y, r in scatter(rng, (0, 470, 1600, 560), 60, 6, 9, 14):
        s += tuft(x, y, .38 + (y - 470) / 300)
    s += acacia(760, 520, .62) + acacia(1460, 530, .7)
    s += kopje(250, 560, .95, seed=2)
    # ---- far bank, giraffe and sausage tree
    s += sprite("masai-giraffe", 620, 586, .5)
    s += sausage_tree(420, 600, .9)
    s += sprite("vervet-monkey", 330, 612, .22)
    s += hut(1210, 590, .62)
    # ---- river runs across the view
    s += f'<path d="M0 604 C220 592 420 612 640 604 C880 594 1120 616 1600 600 L1600 628 C1200 640 900 622 640 634 C420 644 200 630 0 638 Z" fill="url(#bank)"/>'
    river = "M0 616 C220 604 420 624 640 616 C880 606 1120 628 1600 612 L1600 672 C1200 690 900 664 640 680 C420 692 200 676 0 684 Z"
    s += f'<path d="{river}" fill="url(#river)"/>'
    for x in range(40, 1600, 120):
        y = 640 + 10 * math.sin(x / 140)
        s += stroke(d("M", x, y, "Q", x + 20, y - 6, x + 40, y), WATER_L, 3, .8)
        s += f'<circle cx="{x + 64}" cy="{y + 14:.1f}" r="2" fill="{CREAM}" opacity=".7"/>'
    s += f'<path d="M0 676 C200 668 420 684 640 672 C900 658 1200 684 1600 666 L1600 700 L0 700 Z" fill="url(#bank)"/>'
    # ---- near ground, track, zebras, warthog
    s += f'<path d="M0 694 C400 680 900 700 1600 686 L1600 900 L0 900 Z" fill="url(#plain)"/>'
    s += f'<path d="M0 806 C300 790 520 820 800 806 C1080 792 1300 812 1600 796 L1600 836 C1300 850 1080 830 800 846 C520 860 300 832 0 846 Z" fill="url(#track)" opacity=".85"/>'
    s += stroke("M0 818 C300 802 520 832 800 818 C1080 804 1300 824 1600 808", "#A8613E", 3, .5)
    s += stroke("M0 836 C300 820 520 850 800 836 C1080 822 1300 842 1600 826", "#A8613E", 3, .5)
    for x, y, r in scatter(rng, (0, 700, 1600, 790), 40, 6, 9, 18):
        s += tuft(x, y, .6 + (y - 700) / 200)
    s += sprite("plains-zebra", 760, 772, .44) + sprite("plains-zebra", 920, 760, .36, flip=True)
    s += sprite("warthog", 1230, 790, .36, flip=True)
    # ---- foreground frame, softly blurred (diorama depth of field)
    fg = ""
    for x in range(-20, 360, 34):
        fg += tuft(x, 920, 2.6 + rng.uniform(-.4, .4), OCHRE_D, "#E6C27E", 7)
    for x in range(1260, 1640, 34):
        fg += tuft(x, 920, 2.4 + rng.uniform(-.4, .4), OCHRE_D, "#E6C27E", 7)
    fg += stroke("M1600 40 C1500 60 1420 90 1340 150", BARK_D, 18)
    fg += stroke("M1470 72 C1440 30 1400 10 1360 0", BARK_D, 10)
    fg += petal_row((1600, 30), (1500, 50), (1420, 90), (1330, 160), 14, 46, 24, SAGE_D, -1, .2)
    fg += petal_row((1600, 50), (1510, 76), (1430, 110), (1350, 170), 12, 36, 20, SAGE, 1, -.2)
    s += f'<g filter="url(#blur3)">{fg}</g>'
    s += f'<rect width="{W}" height="{H}" fill="url(#vignette)"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<defs>{"".join(defs)}</defs><g filter="url(#grain)">{s}</g></svg>'''


# ================================================================== export
def render(svg_text, name, w, h):
    svg_path = HERE / f"{name}.svg"
    svg_path.write_text(svg_text)
    html = HERE / f".{name}.html"
    html.write_text(f'<html><head><meta charset="utf-8"></head><body style="margin:0">{svg_text}</body></html>')
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1.5",
                    f"--window-size={w},{h}", f"--screenshot={HERE / f'{name}.png'}", html.as_uri()], check=True, capture_output=True)
    html.unlink()


if __name__ == "__main__":
    render(seronera_scene(), "seronera-valley", 1600, 900)
    print("wrote seronera-valley ->", HERE)
