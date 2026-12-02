"""African-style 2.5D Serengeti animals, built as animation rigs.

Run: python3 build_african_animals.py
Writes serengeti-animals-african/: <animal>.svg (layered rig), <animal>.png,
rig.json (parts + pivots per animal), preview.html (animated), sheet.png.
Needs Google Chrome for PNG export. Drawing kit: african_rig.py.
"""
import json
import math
import random
import subprocess
import sys
from pathlib import Path

from african_rig import (G, Rig, arcs, blob, curve_pts, d, dot_ring, dot_row, leaf, mirror,
                         petal_ring, petal_row, scatter, smooth_closed, stroke)

HERE = Path(__file__).parent
OUT = HERE / "serengeti-animals-african-rigged"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def body_grad(r, light, base, shade, bottom, y1, y2=G, k="body"):
    return r.vgrad(k, [(0, light), (.35, base), (.75, shade), (1, bottom)], y1, y2)


# ================================================================== lion
def lion():
    r = Rig("lion", (330, 215))
    gold, gold_l, gold_d, gold_dd = "#DFA14C", "#F2C979", "#B9772F", "#94592A"
    cream, m1, m2, m3, accent = "#F7E3B5", "#4E1D10", "#86341A", "#B9532A", "#E8B04A"
    near = body_grad(r, gold_l, gold, gold_d, gold_dd, 340)
    far = r.vgrad("far", [(0, gold_d), (1, "#6E4220")], 340, G)
    face = r.rgrad("face", "#F6D08A", "#D49444", .45, .32)

    s = r.leg("leg-ff", "front", 300, 446, 28, 30, far, "paw")
    s += r.leg("leg-fh", "hind", 420, 424, 40, 26, far, "paw")
    tuft = (petal_ring(552, 542, 26, 10, 7, m1, -1.6, 1.25) + petal_ring(552, 542, 15, 6, 6, m2, -1.3, 1.2))
    s += r.tail((506, 410), d("M", 506, 410, "C", 556, 410, 572, 470, 552, 528), gold_d, 12, tuft)
    body = "M218 402 C232 352 330 340 420 344 C482 346 516 378 512 426 C508 466 488 488 456 492 C400 486 330 484 276 492 C236 494 206 452 218 402 Z"
    deco = f'<ellipse cx="360" cy="500" rx="150" ry="26" fill="{cream}" opacity=".55"/>'
    deco += dot_row((282, 366), (340, 350), (420, 350), (474, 368), 9, cream, 3.4)
    s += r.part("body", (365, 490), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 458, 424, 50, 30, near, "paw",
               decor=arcs(460, 432, [16, 28, 40], 200, 340, gold_dd, 4.5, .45))
    s += r.leg("leg-nf", "front", 256, 452, 34, 34, near, "paw")

    hx, hy = 190, 352
    mane = (petal_ring(hx + 6, hy + 8, 142, 104, 17, m1, 0.0, 1.05) +
            petal_ring(hx + 6, hy + 8, 124, 92, 17, m2, math.pi / 17, 1.05) +
            dot_ring(hx + 6, hy + 8, 112, 34, accent, 3.2, 0, 350, 1.05) +
            petal_ring(hx + 6, hy + 8, 104, 78, 15, m3, .2, 1.05))
    head = r.part("mane", (hx + 6, hy + 60), mane)
    head += r.ear("ear-l", hx - 52, hy - 62, 24, 24, -12, gold, m2, .55)
    head += r.ear("ear-r", hx + 52, hy - 62, 24, 24, 12, gold, m2, .55)
    fpath = d("M", hx, hy - 80, "C", hx + 58, hy - 80, hx + 72, hy - 30, hx + 66, hy + 18,
              "C", hx + 58, hy + 66, hx + 24, hy + 82, hx, hy + 82, "C", hx - 24, hy + 82, hx - 58, hy + 66, hx - 66, hy + 18,
              "C", hx - 72, hy - 30, hx - 58, hy - 80, hx, hy - 80, "Z")
    fdeco = (f'<path d="{d("M", hx - 14, hy - 40, "Q", hx, hy - 46, hx + 14, hy - 40, "L", hx + 10, hy + 18, "L", hx - 10, hy + 18, "Z")}" fill="{gold_l}" opacity=".8"/>'
             + dot_ring(hx, hy - 6, 58, 7, m3, 2.6, 235, 305) + arcs(hx, hy + 10, [46], 205, 335, gold_dd, 3, .35))
    head += r.shape(fpath, face, fdeco, vol=False)
    head += (f'<ellipse cx="{hx - 18}" cy="{hy + 44}" rx="25" ry="20" fill="{cream}"/>'
             f'<ellipse cx="{hx + 18}" cy="{hy + 44}" rx="25" ry="20" fill="{cream}"/>'
             f'<ellipse cx="{hx}" cy="{hy + 66}" rx="16" ry="9" fill="{cream}"/>')
    for sx in (-1, 1):
        head += "".join(f'<circle cx="{hx + sx * (14 + 9 * k)}" cy="{hy + 42 + j * 8 + k * 1.5}" r="1.9" fill="{gold_dd}"/>'
                        for k in range(3) for j in range(2))
    head += f'<path d="{d("M", hx - 19, hy + 20, "Q", hx, hy + 12, hx + 19, hy + 20, "Q", hx + 15, hy + 36, hx, hy + 42, "Q", hx - 15, hy + 36, hx - 19, hy + 20, "Z")}" fill="{m1}"/>'
    head += f'<ellipse cx="{hx - 6}" cy="{hy + 21}" rx="5" ry="2.4" fill="#fff" opacity=".35"/>'
    head += stroke(d("M", hx, hy + 42, "L", hx, hy + 52, "M", hx - 12, hy + 55, "Q", hx - 6, hy + 60, hx, hy + 52,
                     "Q", hx + 6, hy + 60, hx + 12, hy + 55), m1, 3)
    head += stroke(d("M", hx - 34, hy - 22, "Q", hx - 24, hy - 28, hx - 14, hy - 22, "M", hx + 14, hy - 22,
                     "Q", hx + 24, hy - 28, hx + 34, hy - 22), gold_dd, 3, .6)
    head += r.eyes(hx - 24, hx + 24, hy - 6, 8.5, accent)
    s += r.part("head", (238, 432), head)
    return r, s


# ================================================================== black rhino
def rhino():
    r = Rig("rhino", (335, 215))
    sl, sl_l, sl_d, sl_dd = "#6F6A7C", "#9590A2", "#524D60", "#3D3948"
    horn_l, horn_d, dust, bead = "#EFE1C2", "#BFA77E", "#8A5A4C", "#D9C9A6"
    near = r.vgrad("body", [(0, sl_l), (.35, sl), (.72, sl_d), (1, dust)], 320, G)
    far = r.vgrad("far", [(0, sl_d), (.7, sl_dd), (1, "#4A3634")], 320, G)
    headf = r.rgrad("headf", "#A09BAD", sl_d, .45, .3)
    hornf = r.vgrad("horn", [(0, horn_l), (1, horn_d)])

    s = r.leg("leg-ff", "front", 302, 456, 32, 44, far, "pillar", nails=horn_d, bands=sl_dd)
    s += r.leg("leg-fh", "hind", 448, 444, 40, 44, far, "pillar", hock=.3, nails=horn_d, bands=sl_dd)
    s += r.tail((512, 380), d("M", 512, 380, "C", 536, 398, 542, 432, 538, 462), sl_d, 8,
                f'<ellipse cx="538" cy="470" rx="7" ry="13" fill="{sl_dd}"/>')
    body = "M214 386 C228 332 372 312 452 334 C512 352 526 452 490 494 C430 504 330 502 262 504 C214 494 200 434 214 386 Z"
    deco = (arcs(262, 420, [44, 58], 280, 420, sl_dd, 5, .5)
            + dot_row((326, 356), (342, 400), (340, 452), (326, 492), 8, bead, 3.2)
            + dot_row((266, 360), (320, 338), (400, 336), (458, 354), 9, bead, 3))
    s += r.part("body", (365, 500), r.shape(body, near, deco))
    bird = ('<path d="M-14 6 C-14 -8 10 -12 18 -2 L30 2 L18 6 C12 12 -8 14 -14 6 Z" fill="#7A5634"/>'
            '<path d="M-14 4 L-28 10 L-14 9 Z" fill="#5C3E24"/>'
            '<circle cx="12" cy="-2" r="7" fill="#7A5634"/><path d="M18 -3 L30 -1 L18 1 Z" fill="#D8352A"/>'
            '<circle cx="14" cy="-3.5" r="2.8" fill="#F2C230"/><circle cx="14" cy="-3.5" r="1.4" fill="#241A16"/>'
            '<path d="M-2 12 L-4 20 M6 12 L6 20" stroke="#3B2A1A" stroke-width="2" stroke-linecap="round"/>')
    s += r.part("bird", (396, 340), f'<g transform="translate(394 320)">{bird}</g>')
    s += r.leg("leg-nh", "hind", 462, 440, 48, 48, near, "pillar", hock=.3, nails=horn_l, bands=sl_dd,
               decor=arcs(462, 452, [18, 32, 46], 195, 330, sl_dd, 4.5, .45))
    s += r.leg("leg-nf", "front", 256, 460, 36, 50, near, "pillar", nails=horn_l, bands=sl_dd)

    hx, hy = 168, 420
    head = r.ear("ear-l", hx - 50, hy - 78, 15, 27, -28, sl, sl_dd, .6)
    head += r.ear("ear-r", hx + 50, hy - 78, 15, 27, 28, sl, sl_dd, .6)
    head += r.ellipse(hx, hy - 10, 72, 68, headf,
                      arcs(hx, hy - 4, [56], 200, 340, sl_dd, 3.5, .45) + dot_ring(hx, hy - 4, 64, 9, bead, 2.6, 215, 325),
                      vol=False)
    head += r.ellipse(hx, hy + 46, 62, 42, sl)
    head += stroke(d("M", hx - 28, hy + 40, "q", -6, 6, 2, 10), sl_dd, 4) + stroke(d("M", hx + 28, hy + 40, "q", 6, 6, -2, 10), sl_dd, 4)
    head += f'<path d="{d("M", hx - 26, hy + 70, "Q", hx, hy + 78, hx + 26, hy + 70, "Q", hx + 10, hy + 80, hx + 2, hy + 88, "Q", hx - 8, hy + 82, hx - 26, hy + 70, "Z")}" fill="{sl_d}"/>'
    head += f'<path d="{d("M", hx - 4, hy - 30, "Q", hx + 4, hy - 70, hx + 30, hy - 86, "Q", hx + 26, hy - 56, hx + 26, hy - 26, "Z")}" fill="{horn_d}"/>'
    horn = d("M", hx - 30, hy + 34, "Q", hx - 34, hy - 46, hx + 12, hy - 112, "Q", hx + 2, hy - 46, hx + 30, hy + 34,
             "Q", hx, hy + 42, hx - 30, hy + 34, "Z")
    hdeco = "".join(stroke(d("M", hx - w, y, "Q", hx, y + 6, hx + w, y), horn_d, 3, .8) for w, y in ((26, hy + 18), (20, hy - 2), (13, hy - 24)))
    head += r.shape(horn, hornf, hdeco)
    head += r.eyes(hx - 46, hx + 46, hy + 2, 7)
    s += r.part("head", (236, 470), head)
    return r, s


# ================================================================== African elephant
def elephant():
    r = Rig("elephant", (350, 225))
    g, g_l, g_d, g_dd = "#8F817C", "#AE9F97", "#6D605C", "#54494A"
    dust, ivory_l, ivory_d, bead = "#9A5E48", "#F4EBD6", "#CDBB97", "#EAD8B2"
    near = r.vgrad("body", [(0, g_l), (.35, g), (.72, g_d), (1, dust)], 280, G)
    far = r.vgrad("far", [(0, g_d), (.7, g_dd), (1, "#5A3E36")], 280, G)
    headf = r.rgrad("headf", "#BBADA4", g_d, .45, .3)
    ivory = r.vgrad("ivory", [(0, ivory_l), (1, ivory_d)])
    earf = r.rgrad("earf", "#B98A78", "#93685A", .6, .4)

    s = r.leg("leg-ff", "front", 306, 446, 34, 52, far, "pillar", nails=ivory_d, nail_n=4, bands=g_dd)
    s += r.leg("leg-fh", "hind", 470, 436, 40, 52, far, "pillar", hock=.3, nails=ivory_d, nail_n=4, bands=g_dd)
    tuft = f'<g transform="rotate(10 538 474)">{petal_ring(538, 474, 13, 4, 5, g_dd, -1.57, 1.6)}</g>'
    s += r.tail((518, 360), d("M", 518, 360, "C", 536, 390, 542, 430, 538, 464), g_d, 7, tuft)
    body = "M236 332 C286 274 446 286 494 334 C524 366 522 470 496 500 C440 508 330 506 270 508 C230 484 220 366 236 332 Z"
    deco = (arcs(300, 380, [40, 56], 250, 330, g_dd, 4.5, .4)
            + dot_row((300, 314), (360, 298), (440, 306), (486, 342), 10, bead, 3.2))
    s += r.part("body", (370, 505), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 448, 430, 52, 56, near, "pillar", hock=.3, nails=ivory_l, nail_n=4, bands=g_dd,
               decor=arcs(450, 442, [18, 32, 46], 195, 330, g_dd, 4.5, .45))
    s += r.leg("leg-nf", "front", 258, 448, 38, 56, near, "pillar", nails=ivory_l, nail_n=4, bands=g_dd)

    hx, hy = 196, 322
    ear = (f'M{hx - 30} {hy - 52} C{hx - 80} {hy - 98} {hx - 156} {hy - 74} {hx - 162} {hy - 8} '
           f'C{hx - 166} {hy + 44} {hx - 140} {hy + 86} {hx - 108} {hy + 108} C{hx - 92} {hy + 120} {hx - 84} {hy + 146} '
           f'{hx - 66} {hy + 150} C{hx - 54} {hy + 118} {hx - 40} {hy + 70} {hx - 34} {hy + 30} Z')
    ear_in = (f'M{hx - 40} {hy - 40} C{hx - 84} {hy - 76} {hx - 140} {hy - 58} {hx - 144} {hy - 6} '
              f'C{hx - 146} {hy + 38} {hx - 124} {hy + 74} {hx - 98} {hy + 94} C{hx - 84} {hy + 104} {hx - 76} {hy + 120} '
              f'{hx - 66} {hy + 126} C{hx - 56} {hy + 96} {hx - 46} {hy + 60} {hx - 42} {hy + 24} Z')
    veins = stroke(f'M{hx - 46} {hy - 10} C{hx - 80} {hy - 20} {hx - 108} {hy - 40} {hx - 124} {hy - 44} '
                   f'M{hx - 50} {hy + 16} C{hx - 84} {hy + 14} {hx - 112} {hy + 6} {hx - 132} {hy + 10} '
                   f'M{hx - 50} {hy + 40} C{hx - 78} {hy + 52} {hx - 100} {hy + 64} {hx - 112} {hy + 80} '
                   f'M{hx - 90} {hy - 26} L{hx - 98} {hy - 6} M{hx - 96} {hy + 12} L{hx - 104} {hy + 30}', "#8A5A4A", 3, .7)
    border = (dot_row((hx - 54, hy - 54), (hx - 100, hy - 84), (hx - 150, hy - 62), (hx - 152, hy - 4), 7, bead, 3)
              + dot_row((hx - 152, hy - 4), (hx - 152, hy + 42), (hx - 130, hy + 76), (hx - 102, hy + 98), 5, bead, 3))
    left = r.shape(ear, near) + f'<path d="{ear_in}" fill="{earf}"/>' + veins + border
    head = r.part("ear-l", (hx - 36, hy - 10), left)
    head += r.part("ear-r", (hx + 36, hy - 10), mirror(hx, left))
    hpath = d("M", hx, hy - 78, "C", hx + 52, hy - 78, hx + 70, hy - 34, hx + 62, hy + 20,
              "C", hx + 56, hy + 60, hx + 30, hy + 72, hx, hy + 74, "C", hx - 30, hy + 72, hx - 56, hy + 60, hx - 62, hy + 20,
              "C", hx - 70, hy - 34, hx - 52, hy - 78, hx, hy - 78, "Z")
    head += r.shape(hpath, headf, dot_ring(hx, hy + 4, 60, 9, bead, 2.6, 220, 320) + arcs(hx, hy + 4, [48], 215, 325, g_dd, 3, .4), vol=False)
    for sx in (-1, 1):
        head += r.shape(d("M", hx + sx * 22, hy + 50, "Q", hx + sx * 34, hy + 104, hx + sx * 16, hy + 132,
                          "Q", hx + sx * 42, hy + 108, hx + sx * 40, hy + 46, "Z"), ivory)
    trunk = (f'M{hx} {hy + 40} C{hx + 2} {hy + 110} {hx - 4} {hy + 170} {hx - 30} {hy + 214} '
             f'C{hx - 40} {hy + 230} {hx - 60} {hy + 228} {hx - 58} {hy + 210}')
    tr = (stroke(trunk, g, 46) + stroke(trunk, g_dd, 40, .45, "butt", ' stroke-dasharray="3 12"')
          + stroke(trunk, g_l, 8, .35, extra=' transform="translate(-10 0)"'))
    head += r.part("trunk", (hx, hy + 44), tr)
    head += f'<ellipse cx="{hx}" cy="{hy + 38}" rx="26" ry="22" fill="{g}"/>'
    for ex in (hx - 26, hx + 26):
        head += stroke(d("M", ex - 11, hy - 16, "Q", ex, hy - 22, ex + 11, hy - 16), g_dd, 3, .55)
    head += r.eyes(hx - 26, hx + 26, hy - 4, 8.5)
    s += r.part("head", (250, 380), head)
    return r, s


# ================================================================== cheetah
def cheetah():
    r = Rig("cheetah", (340, 200))
    base, light, shade, dd = "#E2AE55", "#F3CE86", "#C08A3A", "#8F6128"
    cream, spot, accent, red = "#F6E6C2", "#2E241D", "#E8B04A", "#B9532A"
    near = body_grad(r, light, base, shade, dd, 350)
    far = r.vgrad("far", [(0, shade), (1, "#7A5224")], 350, G)
    rng = random.Random(4)

    def spots(box, n, rmin, rmax):
        return "".join(blob(x, y, rr, rng, spot, 6) for x, y, rr in scatter(rng, box, n, rmin, rmax, 7))

    s = r.leg("leg-ff", "front", 290, 432, 22, 20, far, "paw", decor=spots((260, 420, 320, 600), 10, 2.5, 4))
    s += r.leg("leg-fh", "hind", 440, 412, 32, 19, far, "paw", decor=spots((400, 380, 480, 600), 12, 2.5, 4.5))
    tail = d("M", 498, 404, "C", 540, 420, 562, 480, 550, 540, "C", 546, 560, 560, 574, 574, 562)
    tl = (stroke(tail, spot, 12, extra=' stroke-dasharray="7 9"') + f'<circle cx="574" cy="562" r="7" fill="{cream}"/>')
    s += r.part("tail", (498, 404), stroke(tail, base, 12), tl)
    body = "M220 404 C236 362 330 352 420 354 C476 356 504 380 500 412 C496 440 474 454 444 454 C410 448 380 442 340 448 C296 454 248 460 228 444 C210 430 210 416 220 404 Z"
    deco = (f'<path d="M210 440 C300 430 400 432 520 440 L520 480 L210 480 Z" fill="{cream}" opacity=".75"/>'
            + spots((210, 350, 510, 450), 34, 3.5, 6.5)
            + dot_row((272, 368), (330, 356), (420, 356), (476, 370), 8, red, 2.8))
    s += r.part("body", (360, 450), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 466, 408, 38, 21, near, "paw",
               decor=spots((430, 370, 510, 600), 14, 2.5, 5) + arcs(468, 414, [12, 22, 32], 200, 340, dd, 4, .5))
    s += r.leg("leg-nf", "front", 252, 438, 26, 22, near, "paw", decor=spots((225, 420, 285, 600), 10, 2.5, 4))

    hx, hy = 190, 378
    head = r.ear("ear-l", hx - 36, hy - 40, 15, 15, -20, spot, cream, .55)
    head += r.ear("ear-r", hx + 36, hy - 40, 15, 15, 20, spot, cream, .55)
    face = r.rgrad("face", "#F6D490", base, .45, .35)
    fdeco = spots((hx - 40, hy - 50, hx + 40, hy - 16), 9, 1.8, 3) + dot_ring(hx, hy + 2, 44, 7, red, 2.2, 230, 310)
    head += r.ellipse(hx, hy, 48, 46, face, fdeco, vol=False)
    head += f'<ellipse cx="{hx}" cy="{hy + 26}" rx="26" ry="18" fill="{cream}"/>'
    for sx in (-1, 1):   # tear marks
        head += stroke(d("M", hx + sx * 14, hy - 2, "C", hx + sx * 16, hy + 14, hx + sx * 14, hy + 26, hx + sx * 8, hy + 36), spot, 4.5)
    head += f'<path d="{d("M", hx - 11, hy + 12, "Q", hx, hy + 7, hx + 11, hy + 12, "Q", hx + 6, hy + 22, hx, hy + 24, "Q", hx - 6, hy + 22, hx - 11, hy + 12, "Z")}" fill="{spot}"/>'
    head += stroke(d("M", hx, hy + 24, "L", hx, hy + 30, "M", hx - 8, hy + 33, "Q", hx - 4, hy + 36, hx, hy + 30, "Q", hx + 4, hy + 36, hx + 8, hy + 33), spot, 2.5)
    head += r.eyes(hx - 18, hx + 18, hy - 8, 7.5, accent)
    s += r.part("head", (228, 418), head)
    return r, s


# ================================================================== spotted hyena
def hyena():
    r = Rig("spotted-hyena", (330, 205))
    base, light, shade, dd = "#B79A74", "#D2BA94", "#94775A", "#6E5440"
    spot, muzzle, cream, accent = "#5E4230", "#4A3A30", "#E5D3B2", "#D9A066"
    near = body_grad(r, light, base, shade, dd, 330)
    far = r.vgrad("far", [(0, shade), (1, "#5A4433")], 330, G)
    rng = random.Random(9)

    def spots(box, n, rmin, rmax):
        return "".join(blob(x, y, rr, rng, spot, 7) for x, y, rr in scatter(rng, box, n, rmin, rmax, 10))

    s = r.leg("leg-ff", "front", 290, 444, 30, 26, far, "paw", decor=spots((260, 440, 320, 600), 4, 4, 6))
    s += r.leg("leg-fh", "hind", 420, 446, 34, 24, far, "paw", decor=spots((390, 420, 460, 600), 4, 4, 6))
    tuft = petal_ring(500, 514, 22, 8, 7, spot, -1.57, 1.3)
    s += r.tail((476, 424), d("M", 476, 424, "C", 498, 440, 504, 472, 500, 500), shade, 10, tuft)
    crest = petal_row((226, 360), (270, 316), (360, 326), (440, 372), 13, 26, 14, spot, 1, -.25,
                      grow=lambda t: 1.2 - .6 * t)
    body = "M214 384 C236 338 300 332 360 350 C420 368 470 392 480 432 C486 462 470 482 440 484 C390 482 320 480 270 488 C230 490 204 442 214 384 Z"
    deco = (spots((220, 350, 480, 480), 16, 6, 10)
            + dot_row((300, 360), (350, 362), (410, 380), (460, 408), 7, cream, 3))
    s += r.part("crest", (300, 360), crest)
    s += r.part("body", (350, 486), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 450, 448, 40, 26, near, "paw",
               decor=spots((420, 430, 500, 600), 5, 4, 7) + arcs(452, 452, [14, 26, 38], 200, 340, dd, 4, .45))
    s += r.leg("leg-nf", "front", 252, 448, 32, 28, near, "paw", decor=spots((225, 450, 290, 600), 4, 4, 6))

    hx, hy = 190, 372
    head = r.ear("ear-l", hx - 46, hy - 50, 24, 26, -22, base, dd, .6, dot_ring(hx - 46, hy - 50, 25, 6, cream, 2, 210, 330))
    head += r.ear("ear-r", hx + 46, hy - 50, 24, 26, 22, base, dd, .6, dot_ring(hx + 46, hy - 50, 25, 6, cream, 2, 210, 330))
    head += r.ellipse(hx, hy, 62, 56, r.rgrad("face", light, shade, .45, .32),
                      spots((hx - 50, hy - 50, hx + 50, hy - 20), 5, 3, 5) + arcs(hx, hy + 8, [44], 210, 330, dd, 3, .4), vol=False)
    head += r.ellipse(hx, hy + 32, 34, 26, muzzle)
    head += f'<ellipse cx="{hx}" cy="{hy + 18}" rx="14" ry="9" fill="#2A2018"/><ellipse cx="{hx - 4}" cy="{hy + 15}" rx="4" ry="2" fill="#fff" opacity=".3"/>'
    head += stroke(d("M", hx - 12, hy + 40, "Q", hx, hy + 48, hx + 12, hy + 40), "#2A2018", 3)
    head += r.eyes(hx - 22, hx + 22, hy - 10, 8)
    s += r.part("head", (236, 412), head)
    return r, s


# ================================================================== plains zebra
def zebra():
    r = Rig("plains-zebra", (335, 205))
    base, light, shade = "#F4F0E8", "#FFFDF8", "#D2CCC2"
    ink, muzzle, hoof, accent = "#24212A", "#2F2B33", "#2A2629", "#B9532A"
    near = r.vgrad("body", [(0, light), (.5, base), (1, shade)], 340, G)
    far = r.vgrad("far", [(0, shade), (1, "#B4ADA2")], 340, G)

    def leg_stripes(y0):
        return "".join(f'<rect x="0" y="{y}" width="600" height="8" fill="{ink}"/>' for y in range(y0, G - 24, 18))

    s = r.leg("leg-ff", "front", 300, 452, 28, 24, far, "hoof", hoof, decor=leg_stripes(470))
    s += r.leg("leg-fh", "hind", 432, 440, 38, 24, far, "hoof", hoof, decor=leg_stripes(478))
    tuft = petal_ring(520, 512, 18, 6, 6, ink, -1.57, 1.5)
    s += r.tail((500, 402), d("M", 500, 402, "C", 518, 430, 524, 470, 520, 500), shade, 7, tuft)
    body = "M222 394 C238 350 420 344 472 368 C506 386 508 460 478 480 C420 488 330 486 272 492 C232 492 208 444 222 394 Z"
    stripes = "".join(stroke(d("M", x, 330, "Q", x + 16, 420, x - 6, 510), ink, 11) for x in range(256, 420, 26))
    stripes += arcs(486, 430, [22, 40, 58, 76], 150, 300, ink, 10, 1)
    s += r.part("body", (350, 488), r.shape(body, near, stripes))
    s += r.leg("leg-nh", "hind", 466, 436, 44, 26, near, "hoof", hoof, decor=leg_stripes(470) + arcs(468, 446, [16, 30], 190, 350, ink, 8, 1))
    s += r.leg("leg-nf", "front", 256, 458, 30, 26, near, "hoof", hoof, decor=leg_stripes(476))

    # neck carries the head
    mane = "".join(leaf(x, y, math.atan2(-tx, ty), 30, 14,
                        ink if i % 2 == 0 else base)
                   for i, (x, y, tx, ty) in enumerate(curve_pts((246, 262), (268, 320), (288, 374), (306, 424), 11)))
    neck = "M224 438 C204 384 192 330 196 296 C210 272 250 272 262 296 C272 340 288 384 304 424 Z"
    nstripes = "".join(stroke(d("M", 180, y, "L", 320, y + 30), ink, 10) for y in range(290, 440, 24))
    hx, hy = 218, 246
    head = r.ear("ear-l", hx - 32, hy - 66, 14, 32, -24, base, ink, .45)
    head += r.ear("ear-r", hx + 32, hy - 66, 14, 32, 24, base, ink, .45)
    head += petal_ring(hx, hy - 64, 18, 6, 6, ink, -1.57)
    hpath = d("M", hx, hy - 70, "C", hx + 46, hy - 70, hx + 60, hy - 32, hx + 56, hy + 10, "C", hx + 54, hy + 44, hx + 50, hy + 66, hx + 44, hy + 84,
              "L", hx - 44, hy + 84, "C", hx - 50, hy + 66, hx - 54, hy + 44, hx - 56, hy + 10, "C", hx - 60, hy - 32, hx - 46, hy - 70, hx, hy - 70, "Z")
    hstr = arcs(hx, hy - 150, range(118, 230, 16), 55, 125, ink, 7, 1)
    hstr += "".join(stroke(d("M", hx + o, hy - 72, "Q", hx + o * .5, hy - 40, hx, hy - 16), ink, 5) for o in (-30, -16, 16, 30))
    head += r.shape(hpath, near, hstr)
    head += r.ellipse(hx, hy + 76, 46, 32, muzzle)
    head += f'<ellipse cx="{hx - 17}" cy="{hy + 68}" rx="7" ry="5" fill="#15131A"/><ellipse cx="{hx + 17}" cy="{hy + 68}" rx="7" ry="5" fill="#15131A"/>'
    head += stroke(d("M", hx - 14, hy + 90, "Q", hx, hy + 96, hx + 14, hy + 90), "#15131A", 3)
    head += dot_ring(hx, hy + 76, 40, 7, accent, 2.4, 200, 340)
    head += r.eyes(hx - 24, hx + 24, hy + 4, 9)
    neck_part = r.part("mane", (262, 330), mane) + r.shape(neck, near, nstripes) + r.part("head", (226, 326), head)
    s += r.part("neck", (262, 430), neck_part)
    return r, s


# ================================================================== blue wildebeest
def wildebeest():
    r = Rig("blue-wildebeest", (335, 205))
    base, light, shade, dd = "#6E7688", "#8E96A6", "#535A6A", "#3B404C"
    face, beard, horn, horn_d, hoof, bead = "#3A3A44", "#22222A", "#CFC6B6", "#9E9584", "#2A2A30", "#D9C9A6"
    near = body_grad(r, light, base, shade, dd, 330)
    far = r.vgrad("far", [(0, shade), (1, "#2E323C")], 330, G)

    s = r.leg("leg-ff", "front", 296, 452, 30, 22, far, "cloven", hoof)
    s += r.leg("leg-fh", "hind", 430, 442, 36, 20, far, "cloven", hoof)
    tuft = "".join(leaf(512, 520, math.pi / 2 + a, 46, 12, beard) for a in (-.25, 0, .25))
    s += r.tail((496, 404), d("M", 496, 404, "C", 512, 440, 516, 490, 512, 522), shade, 6, tuft)
    mane = petal_row((222, 372), (250, 328), (300, 318), (360, 330), 10, 26, 13, beard, 1, -.3)
    body = "M214 386 C226 330 300 318 380 334 C450 348 494 370 498 420 C500 456 482 480 452 484 C400 480 330 478 276 486 C236 488 204 440 214 386 Z"
    deco = "".join(stroke(d("M", x, 330, "Q", x + 10, 400, x - 4, 470), dd, 9, .6) for x in range(250, 390, 22))
    deco += dot_row((380, 350), (420, 356), (460, 370), (486, 398), 6, bead, 3)
    s += r.part("mane", (300, 340), mane)
    s += r.part("body", (355, 484), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 460, 438, 42, 22, near, "cloven", hoof, decor=arcs(462, 446, [14, 26, 38], 200, 340, dd, 4, .5))
    s += r.leg("leg-nf", "front", 256, 458, 32, 24, near, "cloven", hoof)

    hx, hy = 196, 362
    horn_l = d("M", hx - 20, hy - 56, "C", hx - 50, hy - 60, hx - 86, hy - 56, hx - 96, hy - 86,
               "C", hx - 100, hy - 100, hx - 90, hy - 108, hx - 82, hy - 100, "C", hx - 78, hy - 80, hx - 54, hy - 72, hx - 18, hy - 72, "Z")
    hornf = r.vgrad("horn", [(0, horn), (1, horn_d)])
    hornsvg = r.shape(horn_l, hornf, vol=False)
    head = r.ear("ear-l", hx - 58, hy - 30, 9, 22, -70, base, dd, .5)
    head += r.ear("ear-r", hx + 58, hy - 30, 9, 22, 70, base, dd, .5)
    head += hornsvg + mirror(hx, hornsvg)
    head += petal_row((hx - 30, hy + 74), (hx - 14, hy + 82), (hx + 14, hy + 82), (hx + 30, hy + 74), 6, 34, 12, beard, -1)
    hpath = d("M", hx, hy - 70, "C", hx + 42, hy - 70, hx + 54, hy - 36, hx + 50, hy + 4, "C", hx + 48, hy + 38, hx + 44, hy + 60, hx + 40, hy + 72,
              "L", hx - 40, hy + 72, "C", hx - 44, hy + 60, hx - 48, hy + 38, hx - 50, hy + 4, "C", hx - 54, hy - 36, hx - 42, hy - 70, hx, hy - 70, "Z")
    head += r.shape(hpath, r.rgrad("face", "#55555F", face, .45, .3), dot_ring(hx, hy - 4, 40, 7, bead, 2.4, 225, 315), vol=False)
    head += f'<rect x="{hx - 40}" y="{hy - 80}" width="80" height="20" rx="10" fill="{horn}"/>'
    head += r.ellipse(hx, hy + 66, 44, 28, "#4A4A54")
    head += f'<ellipse cx="{hx - 16}" cy="{hy + 62}" rx="7" ry="5" fill="#1C1C22"/><ellipse cx="{hx + 16}" cy="{hy + 62}" rx="7" ry="5" fill="#1C1C22"/>'
    head += stroke(d("M", hx - 14, hy + 80, "Q", hx, hy + 86, hx + 14, hy + 80), "#1C1C22", 3)
    head += r.eyes(hx - 24, hx + 24, hy - 4, 8.5)
    s += r.part("head", (244, 420), head)
    return r, s


# ================================================================== springbok
def springbok():
    r = Rig("springbok", (340, 190))
    base, light, shade, dd = "#C98A4E", "#DDA56C", "#A86E38", "#7E4E26"
    band, white, hoof, horn, bead = "#5E2E1A", "#F5EEE2", "#3A2A22", "#4A3A30", "#F5EEE2"
    near = body_grad(r, light, base, shade, dd, 350)
    far = r.vgrad("far", [(0, shade), (1, "#6A4020")], 350, G)
    legwhite = ""

    s = r.leg("leg-ff", "front", 302, 442, 20, 16, far, "cloven", hoof)
    s += r.leg("leg-fh", "hind", 432, 428, 30, 15, far, "cloven", hoof)
    s += r.tail((488, 408), d("M", 488, 408, "C", 500, 422, 502, 442, 498, 458), shade, 6,
                f'<ellipse cx="498" cy="462" rx="5" ry="9" fill="{band}"/>')
    body = "M232 412 C246 372 330 362 410 364 C462 366 492 386 490 418 C488 444 470 458 444 458 C400 456 340 456 290 460 C254 462 222 446 232 412 Z"
    deco = (f'<path d="M200 434 C300 424 400 424 520 430 L520 520 L200 520 Z" fill="{white}"/>'
            + stroke("M226 432 C320 420 400 420 494 428", band, 14)
            + dot_row((280, 378), (330, 366), (410, 366), (464, 378), 8, bead, 2.8))
    s += r.part("body", (360, 460), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 458, 422, 34, 16, near, "cloven", hoof, decor=legwhite + arcs(460, 426, [12, 22, 32], 200, 340, dd, 3.5, .5))
    s += r.leg("leg-nf", "front", 264, 448, 22, 17, near, "cloven", hoof, decor=legwhite)

    hx, hy = 230, 296
    neck = "M240 432 C228 392 218 356 214 326 L256 322 C262 354 274 392 292 416 Z"
    horn_l = d("M", hx - 10, hy - 44, "C", hx - 26, hy - 70, hx - 14, hy - 96, hx - 26, hy - 122,
               "C", hx - 12, hy - 106, hx - 2, hy - 80, hx - 2, hy - 46, "Z")
    rings = "".join(stroke(d("M", hx - 26, y, "L", hx, y - 4), "#2A1E18", 2.5, .7) for y in range(hy - 92, hy - 46, 9))
    hornsvg = r.shape(horn_l, horn, rings, vol=False)
    head = r.shape(neck, near, f'<path d="M200 380 L320 380 L320 440 L200 440 Z" fill="{white}" opacity=".0"/>')
    head += r.ear("ear-l", hx - 44, hy - 30, 10, 28, -62, base, white, .55)
    head += r.ear("ear-r", hx + 44, hy - 30, 10, 28, 62, base, white, .55)
    head += hornsvg + mirror(hx, hornsvg)
    hpath = d("M", hx, hy - 50, "C", hx + 32, hy - 50, hx + 40, hy - 18, hx + 36, hy + 10, "C", hx + 32, hy + 36, hx + 18, hy + 54, hx, hy + 56,
              "C", hx - 18, hy + 54, hx - 32, hy + 36, hx - 36, hy + 10, "C", hx - 40, hy - 18, hx - 32, hy - 50, hx, hy - 50, "Z")
    hdeco = (f'<ellipse cx="{hx}" cy="{hy - 40}" rx="44" ry="26" fill="{base}"/>'
             + "".join(stroke(d("M", hx + sx * 16, hy - 6, "C", hx + sx * 18, hy + 14, hx + sx * 14, hy + 30, hx + sx * 8, hy + 46), band, 7) for sx in (-1, 1)))
    head += r.shape(hpath, white, hdeco)
    head += f'<path d="{d("M", hx - 8, hy + 40, "Q", hx, hy + 36, hx + 8, hy + 40, "Q", hx + 4, hy + 48, hx, hy + 49, "Q", hx - 4, hy + 48, hx - 8, hy + 40, "Z")}" fill="{hoof}"/>'
    head += r.eyes(hx - 16, hx + 16, hy - 6, 7.5)
    s += r.part("head", (262, 420), head)
    return r, s


# ================================================================== Masai giraffe
def giraffe():
    r = Rig("masai-giraffe", (350, 175))
    base, light, shade, dd = "#EAC17B", "#F5D9A2", "#C9994F", "#9E6C34"
    patch, cream, hoof, mane, accent = "#9A532A", "#F7E6C4", "#5A3A26", "#7A3E1E", "#5A2A14"
    near = body_grad(r, light, base, shade, dd, 60)
    far = r.vgrad("far", [(0, shade), (1, "#8A5A2A")], 300, G)
    rng = random.Random(21)

    def patches(box, n, rmin, rmax, gap=6, col=patch):
        out = ""
        for x, y, rr in scatter(rng, box, n, rmin, rmax, gap):
            out += blob(x, y, rr, rng, col, 10, .3)
            out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rr * .16:.1f}" fill="{accent}" opacity=".7"/>'
        return out

    s = r.leg("leg-ff", "front", 300, 368, 26, 18, far, "cloven", hoof, decor=patches((270, 340, 330, 520), 7, 6, 9, 4, "#7E4422"))
    s += r.leg("leg-fh", "hind", 430, 356, 30, 17, far, "cloven", hoof, decor=patches((400, 320, 470, 520), 7, 6, 9, 4, "#7E4422"))
    tuft = "".join(leaf(486, 446, math.pi / 2 + a, 30, 10, mane) for a in (-.25, 0, .25))
    s += r.tail((466, 322), d("M", 466, 322, "C", 484, 352, 488, 402, 486, 446), shade, 6, tuft)
    body = "M258 302 C290 268 420 280 466 308 C492 326 488 372 458 386 C420 390 330 388 286 394 C250 392 240 338 258 302 Z"
    s += r.part("body", (370, 392), r.shape(body, near, patches((230, 260, 510, 410), 30, 20, 28, 3)))
    s += r.leg("leg-nh", "hind", 456, 352, 36, 19, near, "cloven", hoof,
               decor=patches((420, 300, 500, 530), 14, 7, 11, 3) + arcs(458, 352, [12, 24], 200, 340, cream, 4, .7))
    s += r.leg("leg-nf", "front", 268, 372, 28, 20, near, "cloven", hoof, decor=patches((240, 340, 300, 530), 12, 7, 11, 3))

    neck = "M262 352 C240 282 210 192 196 130 C196 108 230 100 240 118 C256 190 292 272 318 332 Z"
    manes = "".join(leaf(x, y, math.atan2(-tx, ty), 16, 10, mane)
                    for x, y, tx, ty in curve_pts((238, 120), (256, 190), (290, 270), (318, 330), 14))
    hx, hy = 208, 100
    head = ""
    for sx in (-1, 1):
        ox = hx + sx * 14
        head += f'<rect x="{ox - 4}" y="{hy - 52}" width="8" height="30" rx="4" fill="{dd}"/><circle cx="{ox}" cy="{hy - 52}" r="8" fill="{mane}"/>'
    head += r.ear("ear-l", hx - 36, hy - 14, 9, 20, -66, base, shade, .5)
    head += r.ear("ear-r", hx + 36, hy - 14, 9, 20, 66, base, shade, .5)
    head += r.ellipse(hx, hy, 32, 38, r.rgrad("face", light, base, .45, .3), patches((hx - 30, hy - 40, hx + 30, hy - 14), 3, 4, 6, 3), vol=False)
    head += r.ellipse(hx, hy + 28, 25, 17, cream)
    head += f'<circle cx="{hx - 8}" cy="{hy + 28}" r="3.2" fill="{dd}"/><circle cx="{hx + 8}" cy="{hy + 28}" r="3.2" fill="{dd}"/>'
    head += stroke(d("M", hx - 8, hy + 37, "Q", hx, hy + 41, hx + 8, hy + 37), dd, 2.5)
    head += r.eyes(hx - 13, hx + 13, hy - 4, 7.5)
    neck_part = (r.part("mane", (280, 240), manes)
                 + r.shape(neck, near, patches((180, 100, 330, 360), 22, 13, 19, 3))
                 + r.part("head", (220, 132), head))
    s += r.part("neck", (290, 340), neck_part)
    return r, s


# ================================================================== hippo
def hippo():
    r = Rig("hippopotamus", (360, 230))
    base, light, shade, dd = "#8C7380", "#AE96A0", "#6E5864", "#544250"
    belly, mouth, bead = "#C99A96", "#D9A7A0", "#E8C4A8"
    near = body_grad(r, light, base, shade, dd, 330)
    far = r.vgrad("far", [(0, shade), (1, "#45343F")], 330, G)

    s = r.leg("leg-ff", "front", 304, 484, 34, 46, far, "pillar", nails=belly, nail_n=4)
    s += r.leg("leg-fh", "hind", 452, 480, 40, 46, far, "pillar", hock=.25, nails=belly, nail_n=4)
    tuft = "".join(leaf(544, 452, math.pi / 2 + a, 16, 7, dd) for a in (-.4, 0, .4))
    s += r.tail((522, 414), d("M", 522, 414, "C", 536, 424, 544, 438, 544, 452), shade, 10, tuft)
    body = "M220 402 C232 340 340 322 430 334 C500 344 532 390 526 452 C522 494 496 514 458 516 C400 514 330 512 270 516 C232 514 210 462 220 402 Z"
    deco = (f'<ellipse cx="370" cy="522" rx="170" ry="38" fill="{belly}" opacity=".6"/>'
            + arcs(300, 420, [44, 60], 240, 330, dd, 4.5, .4)
            + dot_row((300, 352), (360, 334), (440, 338), (500, 368), 10, bead, 3.2))
    s += r.part("body", (370, 516), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 478, 474, 46, 50, near, "pillar", hock=.25, nails=bead, nail_n=4,
               decor=arcs(478, 478, [16, 30, 44], 200, 340, dd, 4.5, .45))
    s += r.leg("leg-nf", "front", 264, 488, 38, 50, near, "pillar", nails=bead, nail_n=4)

    hx, hy = 190, 400
    head = r.ear("ear-l", hx - 46, hy - 80, 12, 14, -25, base, dd, .55)
    head += r.ear("ear-r", hx + 46, hy - 80, 12, 14, 25, base, dd, .55)
    for sx in (-1, 1):
        head += r.ellipse(hx + sx * 30, hy - 62, 22, 20, base, vol=False)
    head += r.ellipse(hx, hy - 24, 64, 54, r.rgrad("face", light, shade, .45, .3), arcs(hx, hy - 14, [40], 215, 325, dd, 3, .4), vol=False)
    muz = r.rgrad("muz", "#C4ADB4", base, .45, .3)
    head += r.ellipse(hx, hy + 40, 86, 56, muz, f'<ellipse cx="{hx}" cy="{hy + 90}" rx="80" ry="22" fill="{mouth}" opacity=".7"/>')
    for sx in (-1, 1):
        head += f'<ellipse cx="{hx + sx * 26}" cy="{hy + 10}" rx="9" ry="6" fill="{dd}"/>'
        head += "".join(f'<circle cx="{hx + sx * (34 + 11 * k)}" cy="{hy + 44 + j * 10 + k * 2}" r="2.4" fill="{bead}"/>'
                        for k in range(3) for j in range(2))
        head += f'<ellipse cx="{hx + sx * 58}" cy="{hy + 50}" rx="14" ry="9" fill="{mouth}" opacity=".7"/>'
    head += stroke(d("M", hx - 36, hy + 62, "Q", hx, hy + 80, hx + 36, hy + 62), dd, 4)
    head += r.eyes(hx - 30, hx + 30, hy - 64, 8)
    s += r.part("head", (246, 452), head)
    return r, s


# ================================================================== warthog
def warthog():
    r = Rig("warthog", (335, 205))
    base, light, shade, dd = "#7E5E4E", "#9C7A66", "#634636", "#3E2A22"
    mane, snout, tusk, hoof, cream = "#3A2620", "#B98A78", "#F1E6CF", "#2E2220", "#E9D6B8"
    near = body_grad(r, light, base, shade, dd, 340)
    far = r.vgrad("far", [(0, shade), (1, "#3A2A22")], 340, G)
    tuskf = r.vgrad("tusk", [(0, tusk), (1, "#CDBB97")])

    s = r.leg("leg-ff", "front", 296, 462, 28, 22, far, "cloven", hoof)
    s += r.leg("leg-fh", "hind", 430, 452, 36, 22, far, "cloven", hoof)
    tuft = "".join(leaf(522, 292, -math.pi / 2 + a, 26, 9, mane) for a in (-.35, 0, .35))
    s += r.tail((504, 404), d("M", 504, 404, "C", 520, 380, 524, 340, 522, 296), dd, 5, tuft)
    crest = petal_row((214, 380), (240, 330), (360, 330), (470, 360), 16, 34, 12, mane, 1, -.35, grow=lambda t: 1.2 - .5 * t)
    body = "M220 402 C234 356 330 344 420 350 C480 354 508 384 506 430 C504 466 484 488 452 490 C400 486 330 486 276 492 C236 494 208 450 220 402 Z"
    deco = (arcs(300, 420, [40, 56], 250, 330, dd, 4.5, .4)
            + dot_row((300, 366), (360, 356), (430, 358), (486, 380), 8, cream, 3))
    s += r.part("crest", (300, 360), crest)
    s += r.part("body", (360, 490), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 460, 448, 42, 24, near, "cloven", hoof, decor=arcs(462, 452, [14, 26, 38], 200, 340, dd, 4, .5))
    s += r.leg("leg-nf", "front", 258, 466, 30, 24, near, "cloven", hoof)

    hx, hy = 186, 404
    head = r.ear("ear-l", hx - 52, hy - 60, 15, 26, -40, base, dd, .55)
    head += r.ear("ear-r", hx + 52, hy - 60, 15, 26, 40, base, dd, .55)
    head += petal_ring(hx, hy - 62, 26, 8, 7, mane, -1.57, .8)
    hpath = d("M", hx, hy - 66, "C", hx + 48, hy - 66, hx + 72, hy - 36, hx + 70, hy + 2, "C", hx + 68, hy + 40, hx + 48, hy + 70, hx, hy + 72,
              "C", hx - 48, hy + 70, hx - 68, hy + 40, hx - 70, hy + 2, "C", hx - 72, hy - 36, hx - 48, hy - 66, hx, hy - 66, "Z")
    head += r.shape(hpath, r.rgrad("face", light, shade, .45, .3), arcs(hx, hy - 8, [50], 215, 325, dd, 3, .4), vol=False)
    for sx in (-1, 1):   # warts + cheek whiskers
        head += r.ellipse(hx + sx * 62, hy + 4, 13, 18, base, vol=False)
        head += r.ellipse(hx + sx * 44, hy + 22, 9, 12, light, vol=False)
        head += "".join(leaf(hx + sx * 58, hy + 40, math.pi / 2 + sx * a, 26, 8, cream, .9) for a in (.3, .7))
    for sx in (-1, 1):
        head += r.shape(d("M", hx + sx * 26, hy + 50, "C", hx + sx * 56, hy + 48, hx + sx * 72, hy + 26, hx + sx * 66, hy - 4,
                          "C", hx + sx * 62, hy + 18, hx + sx * 48, hy + 32, hx + sx * 24, hy + 36, "Z"), tuskf)
    head += r.ellipse(hx, hy + 48, 38, 28, snout)
    head += f'<ellipse cx="{hx - 13}" cy="{hy + 48}" rx="6" ry="9" fill="{dd}"/><ellipse cx="{hx + 13}" cy="{hy + 48}" rx="6" ry="9" fill="{dd}"/>'
    head += r.eyes(hx - 24, hx + 24, hy - 14, 8)
    s += r.part("head", (240, 446), head)
    return r, s


# ================================================================== ostrich
def ostrich():
    r = Rig("ostrich", (345, 150))
    plume, plume_l, white = "#2E2622", "#4A3E38", "#F2EDE4"
    skin, skin_d, beak, accent = "#D9A69A", "#B9837A", "#C99A6A", "#E8B04A"
    skinf = r.vgrad("skin", [(0, skin), (1, skin_d)])
    skin_far = r.vgrad("skinfar", [(0, skin_d), (1, "#94645C")])

    def bird_leg(k, x, fill):
        p = d("M", x - 17, 330, "C", x - 20, 392, x - 6, 446, x + 1, 470, "C", x - 3, 520, x - 7, 560, x - 7, G - 10,
              "L", x - 36, G - 6, "Q", x - 42, G, x - 32, G, "L", x + 12, G, "Q", x + 16, G, x + 9, G - 10,
              "C", x + 9, 560, x + 13, 520, x + 17, 470, "C", x + 22, 440, x + 22, 390, x + 19, 330, "Z")
        return r.part(k, (x, 330), r.shape(p, fill), f'<circle cx="{x + 8}" cy="470" r="10" fill="{fill}"/>',
                      stroke(d("M", x - 30, G - 3, "L", x - 20, G - 3), "rgba(60,30,20,.4)", 2))

    s = bird_leg("leg-fh", 392, skin_far)
    s += r.part("plume", (478, 262), petal_ring(504, 258, 46, 18, 11, white, 0, .9) + petal_ring(504, 258, 28, 10, 9, "#E2DACC", .3, .9))
    body = "M258 262 C298 202 440 202 480 250 C510 290 492 340 442 352 C380 366 300 358 268 332 C246 314 240 288 258 262 Z"
    bdeco = "".join(petal_row((250 + i * 6, 300 + i * 18), (300, 280 + i * 18), (400, 280 + i * 18), (500, 300 + i * 18),
                              12, 22, 20, plume_l, -1) for i in range(3))
    s += r.part("body", (370, 350), r.shape(body, r.vgrad("body", [(0, plume_l), (1, plume)]), bdeco))
    wing = "M286 252 C320 224 420 228 452 262 C470 284 452 312 420 314 C370 318 312 302 290 284 C278 274 278 262 286 252 Z"
    wdeco = petal_row((290, 300), (330, 316), (400, 324), (450, 300), 9, 30, 22, white, -1) + dot_row((300, 262), (340, 244), (400, 244), (440, 262), 7, accent, 3)
    s += r.part("wing", (300, 262), r.shape(wing, "#3A302C", wdeco))
    s += bird_leg("leg-nh", 356, skinf)

    neck = "M262 286 C244 236 240 186 240 148 C242 128 266 126 270 142 C274 186 284 234 308 270 Z"
    hx, hy = 250, 124
    head = r.ellipse(hx, hy, 34, 31, r.rgrad("face", "#E8D2CA", skin, .45, .3), vol=False)
    head += petal_ring(hx, hy - 22, 12, 4, 7, "#8A7A72", -1.57, .8)
    head += r.shape(d("M", hx - 14, hy + 8, "C", hx - 42, hy + 8, hx - 64, hy + 14, hx - 72, hy + 22, "C", hx - 54, hy + 28, hx - 26, hy + 26, hx - 10, hy + 20, "Z"), beak)
    head += stroke(d("M", hx - 68, hy + 21, "L", hx - 18, hy + 16), "#8E6A44", 2, .7)
    for ex in (hx - 10, hx + 12):
        head += stroke(d("M", ex - 8, hy - 16, "L", ex - 10, hy - 22, "M", ex, hy - 17, "L", ex, hy - 24, "M", ex + 8, hy - 16, "L", ex + 10, hy - 22), plume, 2)
    head += r.eyes(hx - 11, hx + 14, hy - 6, 9.5)
    collar = petal_row((258, 282), (272, 296), (296, 296), (312, 272), 7, 20, 16, white, -1)
    neck_part = r.shape(neck, skinf, stroke(d("M", 252, 150, "C", 254, 196, 264, 236, 284, 280), skin_d, 10, .35)) + collar + r.part("head", (254, 150), head)
    s += r.part("neck", (286, 280), neck_part)
    return r, s


# ================================================================== vervet monkey
def vervet():
    r = Rig("vervet-monkey", (350, 190))
    fur, light, shade, dd = "#8F8B74", "#ADA992", "#6F6B58", "#4E4B3E"
    face, ruff, hand, accent = "#2A2624", "#EDE8DA", "#2E2A27", "#C9A65A"
    near = body_grad(r, light, fur, shade, dd, 350)
    far = r.vgrad("far", [(0, shade), (1, "#45422F")], 350, G)

    s = r.leg("leg-ff", "front", 300, 426, 20, 17, far, "hand", hand)
    s += r.leg("leg-fh", "hind", 436, 416, 30, 17, far, "hand", hand, hock=.6)
    tail = d("M", 494, 398, "C", 548, 392, 566, 330, 552, 278, "C", 542, 242, 506, 240, 504, 268, "C", 502, 290, 526, 296, 534, 280)
    s += r.part("tail", (494, 398), stroke(tail, fur, 10), stroke(d("M", 504, 268, "C", 502, 290, 526, 296, 534, 280), dd, 10))
    body = "M240 404 C260 360 400 350 460 366 C496 376 506 410 486 434 C460 446 400 442 340 446 C290 450 236 446 240 404 Z"
    deco = (f'<ellipse cx="360" cy="450" rx="130" ry="22" fill="{ruff}" opacity=".35"/>'
            + dot_row((280, 378), (330, 360), (410, 358), (470, 374), 8, ruff, 3))
    s += r.part("body", (360, 446), r.shape(body, near, deco))
    s += r.leg("leg-nh", "hind", 462, 412, 34, 18, near, "hand", hand, hock=.6, decor=arcs(464, 416, [12, 22, 32], 200, 340, dd, 4, .45))
    s += r.leg("leg-nf", "front", 266, 432, 22, 18, near, "hand", hand)

    hx, hy = 206, 372
    head = r.ear("ear-l", hx - 58, hy - 4, 12, 14, -30, fur, dd, .5)
    head += r.ear("ear-r", hx + 58, hy - 4, 12, 14, 30, fur, dd, .5)
    head += petal_ring(hx, hy + 4, 66, 48, 18, ruff, 0, 1.0)
    head += dot_ring(hx, hy + 4, 56, 18, accent, 2.6)
    head += r.ellipse(hx, hy - 6, 48, 42, fur, vol=False)
    head += r.ellipse(hx, hy + 10, 36, 40, face, vol=False)
    head += stroke(d("M", hx - 34, hy - 18, "Q", hx, hy - 34, hx + 34, hy - 18), ruff, 7)
    head += r.ellipse(hx, hy + 30, 18, 14, "#3E3836", vol=False)
    head += f'<ellipse cx="{hx - 5}" cy="{hy + 24}" rx="2.5" ry="2" fill="#15110F"/><ellipse cx="{hx + 5}" cy="{hy + 24}" rx="2.5" ry="2" fill="#15110F"/>'
    head += stroke(d("M", hx - 9, hy + 36, "Q", hx, hy + 40, hx + 9, hy + 36), "#15110F", 2.5)
    head += r.eye("eye-l", hx - 15, hy + 2, 7.5, "#7A5A3A") + r.eye("eye-r", hx + 15, hy + 2, 7.5, "#7A5A3A")
    s += r.part("head", (246, 412), head)
    return r, s


ANIMALS = [lion, rhino, elephant, cheetah, hyena, zebra, wildebeest, springbok, giraffe, hippo, warthog, ostrich, vervet]


# ================================================================== export
def render_png(svg_path, png_path):
    html = svg_path.with_suffix(".tmp.html")
    html.write_text(f'<html><body style="margin:0;background:transparent">{svg_path.read_text()}</body></html>')
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--default-background-color=00000000", "--force-device-scale-factor=2",
                    "--window-size=600,640", f"--screenshot={png_path}", html.as_uri()],
                   check=True, capture_output=True)
    html.unlink()


PREVIEW_CSS = """
:root{--bg:#FBF7F0;--ink:#2E2420;--muted:#7A6A5E;--line:#E4D8C6;--accent:#B9532A}
@media (prefers-color-scheme:dark){:root{--bg:#1E1915;--ink:#F3E9DC;--muted:#B8A898;--line:#3A3028}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif}
header{max-width:1200px;margin:0 auto;padding:32px 16px 8px;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:end;justify-content:space-between}
h1{font:600 28px/1.1 Georgia,serif;margin:0}p{margin:4px 0 0;color:var(--muted);max-width:60ch}
.controls{display:flex;gap:8px}button{font:inherit;padding:8px 14px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);cursor:pointer}
button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:#fff}
main{max-width:1200px;margin:0 auto;padding:16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
figure{margin:0;border:1px solid var(--line);border-radius:14px;padding:8px 8px 12px}figure svg{width:100%;height:auto;display:block}
figcaption{text-align:center;color:var(--muted);font-size:13px;text-transform:capitalize}
.part{transform-box:view-box}
.anim .part-body{animation:breathe 3.4s ease-in-out infinite var(--d)}
.anim .part-head{animation:look 5.5s ease-in-out infinite var(--d)}
.anim .part-neck{animation:sway 6s ease-in-out infinite var(--d)}
.anim .part-tail{animation:swish 2.6s ease-in-out infinite var(--d)}
.anim .part-ear-l{animation:flick 5s ease-in-out infinite var(--d)}
.anim .part-ear-r{animation:flick 5s ease-in-out infinite calc(var(--d) - 2.3s)}
.anim .part-eye{animation:blink 4.6s infinite var(--d)}
.anim .part-trunk{animation:trunk 3.8s ease-in-out infinite var(--d)}
.anim .part-mane,.anim .part-crest{animation:ruffle 3s ease-in-out infinite var(--d)}
.anim .part-wing{animation:flap 3.2s ease-in-out infinite var(--d)}
.anim .part-plume{animation:ruffle 2.2s ease-in-out infinite var(--d)}
.anim .part-bird{animation:hop 2.8s ease-in-out infinite var(--d)}
.walk .part-leg-nf,.walk .part-leg-fh{animation:stepA 1s ease-in-out infinite}
.walk .part-leg-ff,.walk .part-leg-nh{animation:stepB 1s ease-in-out infinite}
.walk .rig{animation:bob .5s ease-in-out infinite}
@keyframes breathe{50%{transform:scale(1.012,1.024)}}
@keyframes look{0%,100%{transform:rotate(0)}30%{transform:rotate(-3deg)}62%{transform:rotate(2.5deg)}}
@keyframes sway{0%,100%{transform:rotate(0)}50%{transform:rotate(-2.5deg)}}
@keyframes swish{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}
@keyframes flick{0%,86%,100%{transform:rotate(0)}90%{transform:rotate(-14deg)}94%{transform:rotate(6deg)}}
@keyframes blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
@keyframes trunk{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(5deg)}}
@keyframes ruffle{0%,100%{transform:rotate(0)}50%{transform:rotate(1.5deg)}}
@keyframes flap{0%,100%{transform:rotate(0)}50%{transform:rotate(-7deg)}}
@keyframes hop{0%,70%,100%{transform:translateY(0)}80%{transform:translateY(-9px)}}
@keyframes stepA{0%,100%{transform:rotate(13deg)}50%{transform:rotate(-13deg)}}
@keyframes stepB{0%,100%{transform:rotate(-13deg)}50%{transform:rotate(13deg)}}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@media (prefers-reduced-motion:reduce){.anim *,.walk *{animation:none!important}}
"""

PREVIEW_JS = """
const m=document.querySelector('main'),b=[...document.querySelectorAll('[data-mode]')];
b.forEach(x=>x.onclick=()=>{b.forEach(y=>y.setAttribute('aria-pressed',y===x));
m.className=x.dataset.mode==='walk'?'anim walk':x.dataset.mode==='idle'?'anim':''});
"""


def write_preview(svgs):
    cards = "".join(f'<figure style="--d:-{i * .37:.2f}s">{svg.split("?>")[-1]}<figcaption>{name.replace("-", " ")}</figcaption></figure>'
                    for i, (name, svg) in enumerate(svgs))
    (OUT / "preview.html").write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Serengeti Animal Rigs</title>
<style>{PREVIEW_CSS}</style></head><body>
<header><div><h1>Serengeti animals, African style</h1>
<p>Each animal is a layered rig. Legs turn at the hip, heads at the neck, ears at their base, tails at the root. These loops are test motion only.</p></div>
<div class="controls"><button data-mode="idle" aria-pressed="true">Idle</button><button data-mode="walk" aria-pressed="false">Walk</button><button data-mode="still" aria-pressed="false">Still</button></div></header>
<main class="anim">{cards}</main><script>{PREVIEW_JS}</script></body></html>''')


def main(only=None):
    OUT.mkdir(exist_ok=True)
    manifest, svgs = {}, []
    for fn in ANIMALS:
        rig, body = fn()
        svgs.append((rig.name, rig.svg(body)))
        if only and rig.name not in only:
            continue
        svg = svgs[-1][1]
        p = OUT / f"{rig.name}.svg"
        p.write_text(svg)
        render_png(p, OUT / f"{rig.name}.png")
        manifest[rig.name] = {"viewBox": [0, 0, 600, 640], "ground": G, "parts": rig.parts}
        print("built", rig.name)
    if not only:
        (OUT / "rig.json").write_text(json.dumps(manifest, indent=1))
    write_preview(svgs)


if __name__ == "__main__":
    main(sys.argv[1:] or None)
