"""African-style 2.5D Serengeti animals, first-round style (column legs), all 13 species.

Direction: Tingatinga (the painting school founded in Dar es Salaam) and
kanga/kitenge textile pattern, layered over the existing 2.5D rules
(rounded forms, soft gradient shading, no outlines, dot eyes with a white
catchlight, faint paper grain).

Shared motif language, used on every animal so the set reads as one family:
  * flame petals  - stacked, alternating-colour petals (mane, tail tufts)
  * arc bands     - concentric arcs on shoulder and hip, like carved/painted folds
  * dot rows      - rows of pale dots that follow a body line (beadwork rhythm)
  * earth pigment - ochre, terracotta, umber, indigo-slate; red dust on feet

Every animal is a layered rig (named parts with pivots) so it can be animated.

Run: python3 build_african_samples.py   (needs Google Chrome for PNG export)
Writes serengeti-animals-african/: <animal>.svg (layered rig), <animal>.png,
rig.json (parts + pivots), preview.html (animated test), sheet.png.
"""
import json
import math
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE / "serengeti-animals-african"
GROUND = 540
EYE = "#241A16"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


# ------------------------------------------------------------------ helpers
def eye(x, y, r=8.5):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{EYE}"/>'
            f'<circle cx="{x + r * .38:.1f}" cy="{y - r * .38:.1f}" r="{r * .36:.1f}" fill="#fff"/>')


def vgrad(gid, top, bottom, mid=None):
    stops = f'<stop offset="0" stop-color="{top}"/>'
    if mid:
        stops += f'<stop offset=".55" stop-color="{mid}"/>'
    stops += f'<stop offset="1" stop-color="{bottom}"/>'
    return f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1">{stops}</linearGradient>'


def rgrad(gid, inner, outer, cx=.4, cy=.35, r=.75):
    return (f'<radialGradient id="{gid}" cx="{cx}" cy="{cy}" r="{r}">'
            f'<stop offset="0" stop-color="{inner}"/><stop offset="1" stop-color="{outer}"/></radialGradient>')


def petal_ring(cx, cy, r_out, r_in, n, color, rot=0.0, sy=1.0, bulge=1.12):
    """A ring of pointed flame petals - the Tingatinga mane/tuft shape."""
    d = []
    step = 2 * math.pi / n
    for i in range(n):
        a0 = rot + i * step
        am, a1 = a0 + step / 2, a0 + step
        p = lambda a, r: (cx + r * math.cos(a), cy + r * math.sin(a) * sy)
        x0, y0 = p(a0, r_in)
        tx, ty = p(am, r_out)
        x1, y1 = p(a1, r_in)
        c1x, c1y = p(a0 + step * .18, (r_in + r_out) / 2 * bulge)
        c2x, c2y = p(a1 - step * .05, (r_in + r_out) / 2 * .98)
        d.append(f'M{x0:.1f} {y0:.1f} Q{c1x:.1f} {c1y:.1f} {tx:.1f} {ty:.1f} '
                 f'Q{c2x:.1f} {c2y:.1f} {x1:.1f} {y1:.1f}')
    return (f'<circle cx="{cx}" cy="{cy}" r="{r_in + 2}" transform="translate(0 {cy * (1 - sy):.1f}) '
            f'scale(1 {sy})" fill="{color}"/>'
            f'<path d="{" ".join(d)} Z" fill="{color}"/>')


def dot_ring(cx, cy, r, n, color, size, rot=0.0, sy=1.0, a_from=0, a_to=360):
    out = []
    for i in range(n):
        a = math.radians(a_from + (a_to - a_from) * i / max(n - 1, 1)) + rot
        out.append(f'<circle cx="{cx + r * math.cos(a):.1f}" cy="{cy + r * math.sin(a) * sy:.1f}" '
                   f'r="{size}" fill="{color}"/>')
    return "".join(out)


def arcs(cx, cy, radii, a_from, a_to, color, width=4, opacity=.55):
    out = []
    for r in radii:
        a0, a1 = math.radians(a_from), math.radians(a_to)
        x0, y0 = cx + r * math.cos(a0), cy + r * math.sin(a0)
        x1, y1 = cx + r * math.cos(a1), cy + r * math.sin(a1)
        large = 1 if (a_to - a_from) > 180 else 0
        out.append(f'<path d="M{x0:.1f} {y0:.1f} A{r} {r} 0 {large} 1 {x1:.1f} {y1:.1f}" '
                   f'fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" '
                   f'opacity="{opacity}"/>')
    return "".join(out)


def dots_along(points, color, size):
    return "".join(f'<circle cx="{x}" cy="{y}" r="{size}" fill="{color}"/>' for x, y in points)


def bezier_pts(p0, p1, p2, p3, n):
    pts = []
    for i in range(n):
        t = (i + .5) / n
        x = (1 - t) ** 3 * p0[0] + 3 * (1 - t) ** 2 * t * p1[0] + 3 * (1 - t) * t ** 2 * p2[0] + t ** 3 * p3[0]
        y = (1 - t) ** 3 * p0[1] + 3 * (1 - t) ** 2 * t * p1[1] + 3 * (1 - t) * t ** 2 * p2[1] + t ** 3 * p3[1]
        pts.append((round(x, 1), round(y, 1)))
    return pts


# ------------------------------------------------------------------ rig
# Every animal is a stack of named parts, each an SVG <g> with its own pivot,
# so it can be animated in Rive, Lottie or CSS without redrawing.
#   body, head, neck, mane, crest, tail, trunk, wing, plume, bird
#   leg-ff / leg-fh   far front / far hind
#   leg-nf / leg-nh   near front / near hind
#   ear-l / ear-r, eye-l / eye-r  (children of head)
# Pivots sit at the joint the part turns on and are stored as data-pivot and
# CSS transform-origin (in the animal's drawing coordinates). Part groups never
# carry a transform attribute, so an animation never fights the drawing.
RIG = {"name": "", "parts": [], "t": (0.0, 0.0, 1.0)}


def begin(name, scale=None):
    """Start an animal. scale=None: drawn on the 540 ground. Otherwise drawn on
    the 600 ground (G2) and placed by translate/scale - see tall_wrap()."""
    t = (0.0, 0.0, 1.0) if scale is None else (300 * (1 - scale), GROUND - 600 * scale, scale)
    RIG.update(name=name, parts=[], t=t)


def P(k, pivot, *content):
    x, y = pivot
    tx, ty, sc = RIG["t"]
    RIG["parts"].append({"part": k, "pivot": [round(tx + x * sc), round(ty + y * sc)]})
    base = k.split("-")[0] if k.startswith(("eye", "ear")) else k
    extra = f" part-{base}" if base != k else ""
    return (f'<g id="{RIG["name"]}-{k}" class="part part-{k}{extra}" data-part="{k}" data-pivot="{x:.0f} {y:.0f}" '
            f'style="transform-origin:{x:.0f}px {y:.0f}px">' + "".join(content) + '</g>')


def eye_part(k, x, y, r=8.5, ring=None, ring_op=.6):
    ring_svg = f'<circle cx="{x}" cy="{y}" r="{r * 1.45:.1f}" fill="{ring}" opacity="{ring_op}"/>' if ring else ""
    return P(k, (x, y), ring_svg, eye(x, y, r))


def pillar_leg(x, top, w, grad, foot, band=None, nails=None, nail_n=3, toes=None):
    """Column leg with a rounded top (hidden inside the body, so it can swing)."""
    h, cap = GROUND - top, w * .7
    s = (f'<path d="M{x - 6} {top} C{x - 6} {top - cap:.0f} {x + w + 6} {top - cap:.0f} {x + w + 6} {top} '
         f'C{x + w + 2} {top + h * .45:.0f} {x + w - 2} {top + h * .6:.0f} '
         f'{x + w} {GROUND - 14} Q{x + w + 4} {GROUND} {x + w - 6} {GROUND} '
         f'L{x - 1} {GROUND} Q{x - 8} {GROUND} {x - 4} {GROUND - 14} C{x - 2} {top + h * .6:.0f} {x - 2} {top + h * .45:.0f} {x - 6} {top} Z" '
         f'fill="url(#{grad})"/>')
    if band:
        for k in range(3):
            y = GROUND - 30 - k * 13
            s += (f'<path d="M{x + 2} {y} Q{x + w / 2} {y + 6} {x + w - 2} {y}" fill="none" '
                  f'stroke="{band}" stroke-width="3" stroke-linecap="round" opacity=".6"/>')
    if nails:
        gap = (w + 4) / nail_n
        for k in range(nail_n):
            s += f'<ellipse cx="{x - 2 + gap * (k + .5):.1f}" cy="{GROUND - 5}" rx="{gap * .32:.1f}" ry="5" fill="{nails}"/>'
    if toes:
        s += "".join(f'<path d="M{x + 12 * k} {GROUND - 12} L{x + 12 * k} {GROUND - 2}" stroke="{toes}" '
                     f'stroke-width="2.5" stroke-linecap="round"/>' for k in (1, 2, 3))
    s += f'<rect x="{x - 4}" y="{GROUND - 3}" width="{w + 8}" height="3" rx="1.5" fill="{foot}" opacity=".35"/>'
    return s, (x + w / 2, top)


def leg(k, built):
    svg, pivot = built
    return P(k, pivot, svg)


def grain_defs(name):
    return f'''
<filter id="{name}-grain" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .13  0 0 0 0 .08  0 0 0 -1.6 1.1" result="g"/>
  <feComposite in="g" in2="SourceAlpha" operator="in" result="gm"/>
  <feComponentTransfer in="gm" result="gs"><feFuncA type="linear" slope=".22"/></feComponentTransfer>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gs"/></feMerge>
</filter>
<radialGradient id="{name}-shadow" cx=".5" cy=".5" r=".5">
  <stop offset="0" stop-color="#3A2418" stop-opacity=".32"/><stop offset="1" stop-color="#3A2418" stop-opacity="0"/>
</radialGradient>'''


def wrap(name, defs, body, shadow=(320, 205)):
    tx, ty, sc = RIG["t"]
    inner = body if sc == 1 and tx == 0 and ty == 0 else f'<g transform="translate({tx:.1f} {ty:.1f}) scale({sc})">{body}</g>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" class="animal" data-animal="{name}">
<style>.part{{transform-box:view-box}}</style>
<defs>{grain_defs(name)}{defs}</defs>
<ellipse class="shadow" cx="{shadow[0]}" cy="{GROUND + 4}" rx="{shadow[1]}" ry="20" fill="url(#{name}-shadow)"/>
<g id="{name}" class="rig" filter="url(#{name}-grain)">{inner}</g>
</svg>'''


# ------------------------------------------------------------------ lion
def lion():
    begin("lion")
    gold, gold_l, gold_d, gold_dd = "#DFA14C", "#F2C979", "#B9772F", "#94592A"
    cream = "#F7E3B5"
    m1, m2, m3 = "#4E1D10", "#86341A", "#B9532A"     # umber -> terracotta mane
    accent = "#E8B04A"
    defs = (vgrad("lBody", gold_l, gold_d, gold) + vgrad("lLegN", gold, gold_dd) + vgrad("lLegF", gold_d, "#7E4A22")
            + rgrad("lFace", "#F6D08A", "#D49444", .45, .32, .8))
    hx, hy = 186, 292

    body_d = "M226 318 C250 282 420 280 470 306 C506 326 506 408 474 428 L246 434 C210 424 204 352 226 318 Z"
    s = leg("leg-ff", pillar_leg(268, 372, 40, "lLegF", m1))
    s += leg("leg-fh", pillar_leg(446, 370, 40, "lLegF", m1))
    s += P("tail", (490, 330),
           f'<path d="M490 330 C548 330 560 392 538 452" fill="none" stroke="{gold_d}" stroke-width="13" stroke-linecap="round"/>',
           f'<g transform="rotate(20 536 466)">{petal_ring(536, 466, 26, 10, 7, m1, -1.6, 1.25)}{petal_ring(536, 466, 15, 6, 6, m2, -1.3, 1.2)}</g>')
    s += leg("leg-nf", pillar_leg(234, 380, 48, "lLegN", m1, toes=gold_dd))
    s += leg("leg-nh", pillar_leg(408, 378, 48, "lLegN", m1, toes=gold_dd))
    body = f'<path d="{body_d}" fill="url(#lBody)"/>'
    body += f'<path d="M262 418 C320 432 420 430 466 412" fill="none" stroke="{cream}" stroke-width="14" stroke-linecap="round" opacity=".5"/>'
    body += arcs(440, 372, [24, 38, 52], 200, 330, gold_dd, 4.5, .45)
    body += dots_along(bezier_pts((284, 310), (340, 296), (420, 298), (462, 318), 9), cream, 3.4)
    s += P("body", (360, 434), body)

    mane = petal_ring(hx + 6, hy + 8, 142, 104, 17, m1, 0.0, 1.05)
    mane += petal_ring(hx + 6, hy + 8, 124, 92, 17, m2, math.pi / 17, 1.05)
    mane += dot_ring(hx + 6, hy + 8, 112, 34, accent, 3.2, sy=1.05, a_from=0, a_to=350)
    mane += petal_ring(hx + 6, hy + 8, 104, 78, 15, m3, 0.2, 1.05)
    h = P("mane", (hx + 6, hy + 60), mane)
    for k, ex in (("ear-l", hx - 52), ("ear-r", hx + 52)):
        h += P(k, (ex, hy - 44), f'<circle cx="{ex}" cy="{hy - 64}" r="24" fill="{gold}"/><circle cx="{ex}" cy="{hy - 62}" r="13" fill="{m2}"/>')
    h += (f'<path d="M{hx} {hy - 80} C{hx + 58} {hy - 80} {hx + 72} {hy - 30} {hx + 66} {hy + 18} '
          f'C{hx + 58} {hy + 66} {hx + 24} {hy + 82} {hx} {hy + 82} C{hx - 24} {hy + 82} {hx - 58} {hy + 66} {hx - 66} {hy + 18} '
          f'C{hx - 72} {hy - 30} {hx - 58} {hy - 80} {hx} {hy - 80} Z" fill="url(#lFace)"/>')
    h += f'<path d="M{hx - 14} {hy - 40} Q{hx} {hy - 46} {hx + 14} {hy - 40} L{hx + 10} {hy + 18} L{hx - 10} {hy + 18} Z" fill="{gold_l}" opacity=".8"/>'
    h += dot_ring(hx, hy - 6, 58, 7, m3, 2.6, a_from=235, a_to=305)
    h += arcs(hx, hy + 10, [46], 205, 335, gold_dd, 3, .35)
    h += f'<ellipse cx="{hx - 18}" cy="{hy + 44}" rx="25" ry="20" fill="{cream}"/><ellipse cx="{hx + 18}" cy="{hy + 44}" rx="25" ry="20" fill="{cream}"/>'
    h += f'<ellipse cx="{hx}" cy="{hy + 66}" rx="16" ry="9" fill="{cream}"/>'
    for sx in (-1, 1):
        h += dots_along([(hx + sx * (14 + 9 * k), hy + 42 + r * 8 + (k * 1.5)) for k in range(3) for r in range(2)], gold_dd, 1.9)
    h += f'<path d="M{hx - 19} {hy + 20} Q{hx} {hy + 12} {hx + 19} {hy + 20} Q{hx + 15} {hy + 36} {hx} {hy + 42} Q{hx - 15} {hy + 36} {hx - 19} {hy + 20} Z" fill="{m1}"/>'
    h += f'<ellipse cx="{hx - 6}" cy="{hy + 21}" rx="5" ry="2.4" fill="#fff" opacity=".35"/>'
    h += (f'<path d="M{hx} {hy + 42} L{hx} {hy + 52} M{hx - 12} {hy + 55} Q{hx - 6} {hy + 60} {hx} {hy + 52} '
          f'Q{hx + 6} {hy + 60} {hx + 12} {hy + 55}" fill="none" stroke="{m1}" stroke-width="3" stroke-linecap="round"/>')
    h += eye_part("eye-l", hx - 24, hy - 6, 8.5, accent, .55) + eye_part("eye-r", hx + 24, hy - 6, 8.5, accent, .55)
    h += (f'<path d="M{hx - 34} {hy - 22} Q{hx - 24} {hy - 28} {hx - 14} {hy - 22} M{hx + 14} {hy - 22} '
          f'Q{hx + 24} {hy - 28} {hx + 34} {hy - 22}" fill="none" stroke="{gold_dd}" stroke-width="3" stroke-linecap="round" opacity=".6"/>')
    s += P("head", (236, 380), h)
    return wrap("lion", defs, s, (330, 215))


# ------------------------------------------------------------------ black rhino
def rhino():
    begin("rhino")
    sl, sl_l, sl_d, sl_dd = "#6F6A7C", "#9590A2", "#524D60", "#3D3948"   # indigo slate
    horn_l, horn_d = "#EFE1C2", "#BFA77E"
    dust = "#A8664A"                                                    # red earth
    bead = "#D9C9A6"
    defs = (vgrad("rBody", sl_l, sl_d, sl) + vgrad("rLegN", sl, "#7A5A54", sl_d) + vgrad("rLegF", sl_d, "#4A3634", sl_dd)
            + rgrad("rHead", "#A09BAD", sl_d, .45, .3, .85) + vgrad("rHorn", horn_l, horn_d))
    hx, hy = 168, 360

    body_d = "M220 322 C232 268 372 252 448 274 C506 292 518 396 484 434 L258 444 C212 432 206 372 220 322 Z"
    s = leg("leg-ff", pillar_leg(270, 380, 46, "rLegF", sl_dd, band=sl_dd, nails=horn_d))
    s += leg("leg-fh", pillar_leg(442, 376, 46, "rLegF", sl_dd, band=sl_dd, nails=horn_d))
    s += P("tail", (500, 318),
           f'<path d="M500 318 C526 336 532 372 528 402" fill="none" stroke="{sl_d}" stroke-width="8" stroke-linecap="round"/>'
           f'<ellipse cx="528" cy="410" rx="7" ry="13" fill="{sl_dd}"/>')
    s += leg("leg-nf", pillar_leg(234, 388, 52, "rLegN", sl_dd, band=sl_dd, nails=horn_l))
    s += leg("leg-nh", pillar_leg(406, 384, 52, "rLegN", sl_dd, band=sl_dd, nails=horn_l))
    body = f'<path d="{body_d}" fill="url(#rBody)"/>'
    body += f'<path d="M262 430 C330 446 430 444 480 424 L484 434 L258 444 Z" fill="{dust}" opacity=".35"/>'
    body += arcs(262, 360, [44, 58], 280, 420, sl_dd, 5, .5)
    body += arcs(448, 364, [30, 46, 62], 190, 320, sl_dd, 4.5, .45)
    body += dots_along(bezier_pts((322, 296), (340, 340), (338, 392), (322, 432), 8), bead, 3.2)
    body += dots_along(bezier_pts((266, 298), (320, 278), (400, 276), (458, 294), 9), bead, 3)
    s += P("body", (365, 444), body)
    s += P("bird", (392, 282), '<g transform="translate(392 262)">'
           '<path d="M-14 6 C-14 -8 10 -12 18 -2 L30 2 L18 6 C12 12 -8 14 -14 6 Z" fill="#7A5634"/>'
           '<path d="M-14 4 L-28 10 L-14 9 Z" fill="#5C3E24"/>'
           '<circle cx="12" cy="-2" r="7" fill="#7A5634"/><path d="M18 -3 L30 -1 L18 1 Z" fill="#D8352A"/>'
           '<circle cx="14" cy="-3.5" r="2.8" fill="#F2C230"/><circle cx="14" cy="-3.5" r="1.4" fill="#241A16"/>'
           '<path d="M-2 12 L-4 20 M6 12 L6 20" stroke="#3B2A1A" stroke-width="2" stroke-linecap="round"/></g>')
    h = ""
    for k, sx in (("ear-l", -1), ("ear-r", 1)):
        ex, ey = hx + sx * 50, hy - 78
        a = math.radians(sx * 28)
        h += P(k, (ex - math.sin(a) * 22, ey + math.cos(a) * 22),
               f'<ellipse cx="{ex}" cy="{ey}" rx="15" ry="27" transform="rotate({sx * 28} {ex} {ey})" fill="{sl}"/>'
               f'<ellipse cx="{ex}" cy="{ey + 3}" rx="8" ry="17" transform="rotate({sx * 28} {ex} {ey})" fill="{sl_dd}"/>')
    h += f'<ellipse cx="{hx}" cy="{hy - 10}" rx="72" ry="68" fill="url(#rHead)"/>'
    h += f'<ellipse cx="{hx}" cy="{hy + 46}" rx="60" ry="42" fill="{sl}"/>'
    h += arcs(hx, hy - 4, [56], 200, 340, sl_dd, 3.5, .45)
    h += dot_ring(hx, hy - 4, 64, 9, bead, 2.6, a_from=215, a_to=325)
    h += (f'<path d="M{hx - 28} {hy + 40} q-6 6 2 10" fill="none" stroke="{sl_dd}" stroke-width="4" stroke-linecap="round"/>'
          f'<path d="M{hx + 28} {hy + 40} q6 6 -2 10" fill="none" stroke="{sl_dd}" stroke-width="4" stroke-linecap="round"/>')
    h += f'<path d="M{hx - 26} {hy + 70} Q{hx} {hy + 78} {hx + 26} {hy + 70} Q{hx + 10} {hy + 80} {hx + 2} {hy + 88} Q{hx - 8} {hy + 82} {hx - 26} {hy + 70} Z" fill="{sl_d}"/>'
    h += f'<path d="M{hx - 4} {hy - 30} Q{hx + 4} {hy - 70} {hx + 30} {hy - 86} Q{hx + 26} {hy - 56} {hx + 26} {hy - 26} Z" fill="{horn_d}"/>'
    h += (f'<path d="M{hx - 30} {hy + 34} Q{hx - 34} {hy - 46} {hx + 12} {hy - 112} Q{hx + 2} {hy - 46} {hx + 30} {hy + 34} '
          f'Q{hx} {hy + 42} {hx - 30} {hy + 34} Z" fill="url(#rHorn)"/>')
    for k, y in enumerate((hy + 18, hy - 2)):
        w = 26 - k * 6
        h += f'<path d="M{hx - w} {y} Q{hx} {y + 6} {hx + w} {y}" fill="none" stroke="{horn_d}" stroke-width="3" stroke-linecap="round" opacity=".8"/>'
    h += eye_part("eye-l", hx - 46, hy + 2, 7) + eye_part("eye-r", hx + 46, hy + 2, 7)
    s += P("head", (234, 410), h)
    return wrap("rhino", defs, s, (335, 215))


# ------------------------------------------------------------------ African elephant
def elephant():
    begin("elephant")
    g, g_l, g_d, g_dd = "#8F817C", "#AE9F97", "#6D605C", "#54494A"
    ear_in = "#B98A78"
    dust = "#B0694A"
    ivory_l, ivory_d = "#F4EBD6", "#CDBB97"
    bead = "#EAD8B2"
    defs = (vgrad("eBody", g_l, g_d, g) + vgrad("eLegN", g, "#8E5E4A", g_d) + vgrad("eLegF", g_d, "#5A3E36", g_dd)
            + rgrad("eHead", "#BBADA4", g_d, .45, .3, .85) + vgrad("eIvory", ivory_l, ivory_d)
            + rgrad("eEar", ear_in, "#93685A", .6, .4, .8))
    hx, hy = 196, 262

    body_d = "M236 270 C286 214 446 226 494 274 C524 306 520 410 494 440 L270 448 C230 424 220 306 236 270 Z"
    s = leg("leg-ff", pillar_leg(282, 380, 54, "eLegF", g_dd, band=g_dd, nails=ivory_d, nail_n=4))
    s += leg("leg-fh", pillar_leg(450, 376, 54, "eLegF", g_dd, band=g_dd, nails=ivory_d, nail_n=4))
    s += P("tail", (512, 300),
           f'<path d="M512 300 C530 330 534 370 530 404" fill="none" stroke="{g_d}" stroke-width="7" stroke-linecap="round"/>'
           f'<g transform="rotate(10 530 414)">{petal_ring(530, 414, 13, 4, 5, g_dd, -1.57, 1.6)}</g>')
    s += leg("leg-nf", pillar_leg(244, 386, 58, "eLegN", g_dd, band=g_dd, nails=ivory_l, nail_n=4))
    s += leg("leg-nh", pillar_leg(414, 382, 58, "eLegN", g_dd, band=g_dd, nails=ivory_l, nail_n=4))
    body = f'<path d="{body_d}" fill="url(#eBody)"/>'
    body += f'<path d="M272 430 C340 450 440 448 494 428 L494 440 L270 448 Z" fill="{dust}" opacity=".45"/>'
    body += arcs(460, 360, [28, 44, 60], 195, 320, g_dd, 4.5, .45)
    body += dots_along(bezier_pts((300, 254), (360, 238), (440, 246), (484, 284), 10), bead, 3.2)
    s += P("body", (370, 448), body)
    ear = (f'M{hx - 30} {hy - 52} C{hx - 80} {hy - 98} {hx - 156} {hy - 74} {hx - 162} {hy - 8} '
           f'C{hx - 166} {hy + 44} {hx - 140} {hy + 86} {hx - 108} {hy + 108} C{hx - 92} {hy + 120} {hx - 84} {hy + 146} '
           f'{hx - 66} {hy + 150} C{hx - 54} {hy + 118} {hx - 40} {hy + 70} {hx - 34} {hy + 30} Z')
    ear_inner = (f'M{hx - 40} {hy - 40} C{hx - 84} {hy - 76} {hx - 140} {hy - 58} {hx - 144} {hy - 6} '
                 f'C{hx - 146} {hy + 38} {hx - 124} {hy + 74} {hx - 98} {hy + 94} C{hx - 84} {hy + 104} {hx - 76} {hy + 120} '
                 f'{hx - 66} {hy + 126} C{hx - 56} {hy + 96} {hx - 46} {hy + 60} {hx - 42} {hy + 24} Z')
    veins = (f'<path d="M{hx - 46} {hy - 10} C{hx - 80} {hy - 20} {hx - 108} {hy - 40} {hx - 124} {hy - 44} '
             f'M{hx - 50} {hy + 16} C{hx - 84} {hy + 14} {hx - 112} {hy + 6} {hx - 132} {hy + 10} '
             f'M{hx - 50} {hy + 40} C{hx - 78} {hy + 52} {hx - 100} {hy + 64} {hx - 112} {hy + 80} '
             f'M{hx - 90} {hy - 26} L{hx - 98} {hy - 6} M{hx - 96} {hy + 12} L{hx - 104} {hy + 30}" '
             f'fill="none" stroke="#8A5A4A" stroke-width="3" stroke-linecap="round" opacity=".7"/>')
    border = dots_along(bezier_pts((hx - 54, hy - 54), (hx - 100, hy - 84), (hx - 150, hy - 62), (hx - 152, hy - 4), 7)
                        + bezier_pts((hx - 152, hy - 4), (hx - 152, hy + 42), (hx - 130, hy + 76), (hx - 102, hy + 98), 5),
                        bead, 3)
    left = f'<path d="{ear}" fill="url(#eBody)"/><path d="{ear_inner}" fill="url(#eEar)"/>{veins}{border}'
    h = P("ear-l", (hx - 36, hy - 10), left)
    h += P("ear-r", (hx + 36, hy - 10), f'<g transform="translate({2 * hx} 0) scale(-1 1)">{left}</g>')
    h += (f'<path d="M{hx} {hy - 78} C{hx + 52} {hy - 78} {hx + 70} {hy - 34} {hx + 62} {hy + 20} '
          f'C{hx + 56} {hy + 60} {hx + 30} {hy + 72} {hx} {hy + 74} C{hx - 30} {hy + 72} {hx - 56} {hy + 60} {hx - 62} {hy + 20} '
          f'C{hx - 70} {hy - 34} {hx - 52} {hy - 78} {hx} {hy - 78} Z" fill="url(#eHead)"/>')
    h += dot_ring(hx, hy + 4, 60, 9, bead, 2.6, a_from=220, a_to=320)
    h += arcs(hx, hy + 4, [48], 215, 325, g_dd, 3, .4)
    for sx in (-1, 1):
        h += (f'<path d="M{hx + sx * 22} {hy + 50} Q{hx + sx * 34} {hy + 104} {hx + sx * 16} {hy + 132} '
              f'Q{hx + sx * 42} {hy + 108} {hx + sx * 40} {hy + 46} Z" fill="url(#eIvory)"/>')
    trunk = (f'M{hx} {hy + 40} C{hx + 2} {hy + 110} {hx - 4} {hy + 170} {hx - 30} {hy + 214} '
             f'C{hx - 40} {hy + 230} {hx - 60} {hy + 228} {hx - 58} {hy + 210}')
    h += P("trunk", (hx, hy + 44),
           f'<path d="{trunk}" fill="none" stroke="{g}" stroke-width="46" stroke-linecap="round"/>'
           f'<path d="{trunk}" fill="none" stroke="{g_dd}" stroke-width="40" stroke-dasharray="3 12" opacity=".45"/>'
           f'<path d="{trunk}" fill="none" stroke="{g_l}" stroke-width="8" stroke-linecap="round" opacity=".35" transform="translate(-10 0)"/>')
    h += f'<ellipse cx="{hx}" cy="{hy + 38}" rx="26" ry="22" fill="{g}"/>'
    for k, ex in (("eye-l", hx - 26), ("eye-r", hx + 26)):
        h += eye_part(k, ex, hy - 4, 8.5)
        h += f'<path d="M{ex - 11} {hy - 16} Q{ex} {hy - 22} {ex + 11} {hy - 16}" fill="none" stroke="{g_dd}" stroke-width="3" stroke-linecap="round" opacity=".55"/>'
    s += P("head", (250, 320), h)
    return wrap("elephant", defs, s, (350, 225))


# ------------------------------------------------------------------ kit for the other ten
# These ten are drawn on a 600-high ground line (G2) and placed on the shared
# 540 ground by a translate/scale wrapper (begin(name, scale)), so every animal
# sits on the same shadow line. Pivots are in these drawing coordinates;
# rig.json lists them converted to the final 600x600 canvas.
import random
from african_rig import blob, curve_pts, d, dot_row, leaf, mirror, petal_row, scatter, stroke

G2 = 600


class Ctx:
    def __init__(self, name):
        self.name, self.defs, self.n = name, [], 0

    def grad(self, k, stops, y1=None, y2=None):
        gid = f"{self.name}-{k}"
        attrs = ('x1="0" y1="0" x2="0" y2="1"' if y1 is None else
                 f'gradientUnits="userSpaceOnUse" x1="0" y1="{y1}" x2="0" y2="{y2}"')
        self.defs.append(f'<linearGradient id="{gid}" {attrs}>' +
                         "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>')
        return f"url(#{gid})"

    def rgrad(self, k, inner, outer, cx=.45, cy=.32, r=.8):
        gid = f"{self.name}-{k}"
        self.defs.append(f'<radialGradient id="{gid}" cx="{cx}" cy="{cy}" r="{r}">'
                         f'<stop offset="0" stop-color="{inner}"/><stop offset="1" stop-color="{outer}"/></radialGradient>')
        return f"url(#{gid})"

    def shape(self, path, fill, decor=""):
        out = f'<path d="{path}" fill="{fill}"/>'
        if decor:
            self.n += 1
            cid = f"{self.name}-clip{self.n}"
            self.defs.append(f'<clipPath id="{cid}"><path d="{path}"/></clipPath>')
            out += f'<g clip-path="url(#{cid})">{decor}</g>'
        return out

    def ellipse(self, cx, cy, rx, ry, fill, decor=""):
        k = .5523
        p = d("M", cx - rx, cy, "C", cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry,
              "C", cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy,
              "C", cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry,
              "C", cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy, "Z")
        return self.shape(p, fill, decor)

    def leg(self, k, cx, top, w, fill, foot="paw", foot_col="#2A2220", decor="", bands=None, nails=None, nail_n=3):
        """Column leg with a rounded top hidden in the body. Pivot: (cx, top)."""
        x, g, h, cap = cx - w / 2, G2, G2 - top, w * .7
        p = d("M", x - 6, top, "C", x - 6, top - cap, x + w + 6, top - cap, x + w + 6, top,
              "C", x + w + 2, top + h * .45, x + w - 2, top + h * .6, x + w, g - 14,
              "Q", x + w + 4, g, x + w - 6, g, "L", x - 1, g, "Q", x - 8, g, x - 4, g - 14,
              "C", x - 2, top + h * .6, x - 2, top + h * .45, x - 6, top, "Z")
        inner = decor
        if foot == "paw":
            inner += "".join(stroke(d("M", x + w * f, g - 12, "L", x + w * f, g - 2), "rgba(60,30,10,.35)", 2.5) for f in (.25, .5, .75))
        if bands:
            inner += "".join(stroke(d("M", x + 2, g - 30 - j * 13, "Q", x + w / 2, g - 24 - j * 13, x + w - 2, g - 30 - j * 13), bands, 3, .6)
                             for j in range(3))
        out = self.shape(p, fill, inner)
        if foot in ("hoof", "cloven"):
            out += f'<path d="{d("M", x - 3, g - 18, "L", x + w + 1, g - 18, "L", x + w + 3, g - 2, "Q", x + w + 3, g, x + w, g, "L", x - 6, g, "Q", x - 9, g, x - 7, g - 3, "Z")}" fill="{foot_col}"/>'
            if foot == "cloven":
                out += stroke(d("M", cx - 2, g - 16, "L", cx - 4, g - 1), "rgba(255,255,255,.28)", 2)
        if foot == "hand":
            out += f'<ellipse cx="{cx - 3:.1f}" cy="{g - 8}" rx="{w * .62:.1f}" ry="9" fill="{foot_col}"/>'
        if nails:
            gap = (w + 4) / nail_n
            out += "".join(f'<ellipse cx="{x - 2 + gap * (j + .5):.1f}" cy="{g - 5}" rx="{gap * .32:.1f}" ry="5" fill="{nails}"/>' for j in range(nail_n))
        return P(k, (cx, top), out)


def ear(k, x, y, rx, ry, rot, outer, inner, scale=.55, decor=""):
    a = math.radians(rot)
    return P(k, (x - math.sin(a) * ry * .8, y + math.cos(a) * ry * .8),
             f'<g transform="rotate({rot} {x} {y})"><ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{outer}"/>'
             f'<ellipse cx="{x}" cy="{y + ry * (1 - scale) * .5:.1f}" rx="{rx * scale:.1f}" ry="{ry * scale:.1f}" fill="{inner}"/>{decor}</g>')


def eyes(xl, xr, y, r=8.5, ring=None):
    return eye_part("eye-l", xl, y, r, ring) + eye_part("eye-r", xr, y, r, ring)


def tall_wrap(name, ctx, body, shadow):
    tx, ty, sc = RIG["t"]
    return wrap(name, "".join(ctx.defs), body, (round(tx + shadow[0] * sc), round(shadow[1] * sc)))


def spotter(rng, color, points=7, gap=7):
    def spots(box, n, rmin, rmax):
        return "".join(blob(x, y, r, rng, color, points) for x, y, r in scatter(rng, box, n, rmin, rmax, gap))
    return spots


# ------------------------------------------------------------------ cheetah
def cheetah():
    begin("cheetah", 1.0)
    c = Ctx("cheetah")
    base, light, shade, dd = "#E2AE55", "#F3CE86", "#C08A3A", "#8F6128"
    cream, spot, accent, red = "#F6E6C2", "#2E241D", "#E8B04A", "#B9532A"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 350, G2)
    far = c.grad("far", [(0, shade), (1, "#7A5224")], 350, G2)
    spots = spotter(random.Random(4), spot, 6)

    s = c.leg("leg-ff", 290, 420, 26, far, "paw", decor=spots((270, 420, 310, 600), 9, 2.5, 4))
    s += c.leg("leg-fh", 440, 410, 28, far, "paw", decor=spots((420, 410, 460, 600), 10, 2.5, 4))
    tail = d("M", 498, 404, "C", 540, 420, 562, 480, 550, 540, "C", 546, 560, 560, 574, 574, 562)
    s += P("tail", (498, 404), stroke(tail, base, 12), stroke(tail, spot, 12, extra=' stroke-dasharray="7 9"'),
           f'<circle cx="574" cy="562" r="7" fill="{cream}"/>')
    s += c.leg("leg-nf", 250, 424, 30, near, "paw", decor=spots((230, 424, 270, 600), 9, 2.5, 4))
    s += c.leg("leg-nh", 466, 404, 32, near, "paw", decor=spots((448, 404, 484, 600), 10, 2.5, 4.5))
    body = "M220 404 C236 362 330 352 420 354 C476 356 504 380 500 412 C496 440 474 454 444 454 C410 448 380 442 340 448 C296 454 248 460 228 444 C210 430 210 416 220 404 Z"
    deco = (f'<path d="M210 440 C300 430 400 432 520 440 L520 480 L210 480 Z" fill="{cream}" opacity=".75"/>'
            + spots((210, 350, 510, 450), 34, 3.5, 6.5)
            + dot_row((272, 368), (330, 358), (420, 358), (476, 372), 8, red, 2.8)
            + arcs(450, 410, [14, 26, 38], 200, 330, dd, 4, .5))
    s += P("body", (360, 452), c.shape(body, near, deco))
    hx, hy = 190, 378
    h = ear("ear-l", hx - 36, hy - 40, 15, 15, -20, spot, cream) + ear("ear-r", hx + 36, hy - 40, 15, 15, 20, spot, cream)
    h += c.ellipse(hx, hy, 48, 46, c.rgrad("face", "#F6D490", base),
                   spots((hx - 40, hy - 50, hx + 40, hy - 16), 9, 1.8, 3) + dot_ring(hx, hy + 2, 44, 7, red, 2.2, a_from=230, a_to=310))
    h += f'<ellipse cx="{hx}" cy="{hy + 26}" rx="26" ry="18" fill="{cream}"/>'
    for sx in (-1, 1):
        h += stroke(d("M", hx + sx * 14, hy - 2, "C", hx + sx * 16, hy + 14, hx + sx * 14, hy + 26, hx + sx * 8, hy + 36), spot, 4.5)
    h += f'<path d="{d("M", hx - 11, hy + 12, "Q", hx, hy + 7, hx + 11, hy + 12, "Q", hx + 6, hy + 22, hx, hy + 24, "Q", hx - 6, hy + 22, hx - 11, hy + 12, "Z")}" fill="{spot}"/>'
    h += stroke(d("M", hx, hy + 24, "L", hx, hy + 30, "M", hx - 8, hy + 33, "Q", hx - 4, hy + 36, hx, hy + 30, "Q", hx + 4, hy + 36, hx + 8, hy + 33), spot, 2.5)
    h += eyes(hx - 18, hx + 18, hy - 8, 7.5, accent)
    s += P("head", (228, 418), h)
    return tall_wrap("cheetah", c, s, (340, 200))


# ------------------------------------------------------------------ spotted hyena
def hyena():
    begin("spotted-hyena", 1.0)
    c = Ctx("hyena")
    base, light, shade, dd = "#B79A74", "#D2BA94", "#94775A", "#6E5440"
    spot, muzzle, cream = "#5E4230", "#4A3A30", "#E5D3B2"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 330, G2)
    far = c.grad("far", [(0, shade), (1, "#5A4433")], 330, G2)
    spots = spotter(random.Random(9), spot, 7, 10)

    s = c.leg("leg-ff", 290, 440, 34, far, "paw", decor=spots((270, 440, 310, 600), 4, 4, 6))
    s += c.leg("leg-fh", 420, 446, 32, far, "paw", decor=spots((400, 446, 440, 600), 4, 4, 6))
    s += P("tail", (476, 424), stroke(d("M", 476, 424, "C", 498, 440, 504, 472, 500, 500), shade, 10), petal_ring(500, 514, 22, 8, 7, spot, -1.57, 1.3))
    s += c.leg("leg-nf", 252, 446, 36, near, "paw", decor=spots((232, 446, 272, 600), 4, 4, 6))
    s += c.leg("leg-nh", 450, 448, 36, near, "paw", decor=spots((430, 448, 470, 600), 4, 4, 6))
    s += P("crest", (330, 350), petal_row((226, 360), (270, 316), (360, 326), (440, 372), 13, 26, 14, spot, 1, -.25, grow=lambda t: 1.2 - .6 * t))
    body = "M214 384 C236 338 300 332 360 350 C420 368 470 392 480 432 C486 462 470 482 440 484 C390 482 320 480 270 488 C230 490 204 442 214 384 Z"
    deco = (spots((220, 350, 480, 480), 16, 6, 10) + dot_row((300, 362), (350, 364), (410, 382), (460, 410), 7, cream, 3)
            + arcs(446, 440, [14, 26, 38], 200, 330, dd, 4, .45))
    s += P("body", (350, 486), c.shape(body, near, deco))
    hx, hy = 190, 372
    h = ""
    for k, sx in (("ear-l", -1), ("ear-r", 1)):
        h += ear(k, hx + sx * 46, hy - 50, 24, 26, sx * 22, base, dd, .6, dot_ring(hx + sx * 46, hy - 50, 25, 6, cream, 2, a_from=210, a_to=330))
    h += c.ellipse(hx, hy, 62, 56, c.rgrad("face", light, shade), spots((hx - 50, hy - 50, hx + 50, hy - 20), 5, 3, 5) + arcs(hx, hy + 8, [44], 210, 330, dd, 3, .4))
    h += f'<ellipse cx="{hx}" cy="{hy + 32}" rx="34" ry="26" fill="{muzzle}"/>'
    h += f'<ellipse cx="{hx}" cy="{hy + 18}" rx="14" ry="9" fill="#2A2018"/><ellipse cx="{hx - 4}" cy="{hy + 15}" rx="4" ry="2" fill="#fff" opacity=".3"/>'
    h += stroke(d("M", hx - 12, hy + 40, "Q", hx, hy + 48, hx + 12, hy + 40), "#2A2018", 3)
    h += eyes(hx - 22, hx + 22, hy - 10, 8)
    s += P("head", (236, 412), h)
    return tall_wrap("spotted-hyena", c, s, (330, 205))


# ------------------------------------------------------------------ plains zebra
def zebra():
    begin("plains-zebra", 1.0)
    c = Ctx("zebra")
    base, light, shade = "#F4F0E8", "#FFFDF8", "#D2CCC2"
    ink, muzzle, hoof, accent = "#24212A", "#2F2B33", "#2A2629", "#B9532A"
    near = c.grad("near", [(0, light), (.5, base), (1, shade)], 340, G2)
    far = c.grad("far", [(0, shade), (1, "#B4ADA2")], 340, G2)
    bands = lambda y0: "".join(f'<rect x="0" y="{y}" width="600" height="8" fill="{ink}"/>' for y in range(y0, G2 - 24, 18))

    s = c.leg("leg-ff", 300, 450, 30, far, "hoof", hoof, bands(470))
    s += c.leg("leg-fh", 432, 440, 30, far, "hoof", hoof, bands(478))
    s += P("tail", (500, 402), stroke(d("M", 500, 402, "C", 518, 430, 524, 470, 520, 500), shade, 7), petal_ring(520, 512, 18, 6, 6, ink, -1.57, 1.5))
    s += c.leg("leg-nf", 258, 456, 34, near, "hoof", hoof, bands(476))
    s += c.leg("leg-nh", 464, 436, 34, near, "hoof", hoof, bands(470))
    body = "M222 394 C238 350 420 344 472 368 C506 386 508 460 478 480 C420 488 330 486 272 492 C232 492 208 444 222 394 Z"
    stripes = "".join(stroke(d("M", x, 330, "Q", x + 16, 420, x - 6, 510), ink, 11) for x in range(256, 420, 26))
    stripes += arcs(486, 430, [22, 40, 58, 76], 150, 300, ink, 10, 1)
    s += P("body", (350, 490), c.shape(body, near, stripes))
    n = P("mane", (270, 340), "".join(leaf(x, y, math.atan2(-tx, ty), 30, 14, ink if i % 2 == 0 else base)
                                      for i, (x, y, tx, ty) in enumerate(curve_pts((246, 262), (268, 320), (288, 374), (306, 424), 11))))
    neck = "M224 438 C204 384 192 330 196 296 C210 272 250 272 262 296 C272 340 288 384 304 424 Z"
    n += c.shape(neck, near, "".join(stroke(d("M", 180, y, "L", 320, y + 30), ink, 10) for y in range(290, 440, 24)))
    hx, hy = 218, 246
    h = ear("ear-l", hx - 32, hy - 66, 14, 32, -24, base, ink, .45) + ear("ear-r", hx + 32, hy - 66, 14, 32, 24, base, ink, .45)
    h += petal_ring(hx, hy - 64, 18, 6, 6, ink, -1.57)
    hpath = d("M", hx, hy - 70, "C", hx + 46, hy - 70, hx + 60, hy - 32, hx + 56, hy + 10, "C", hx + 54, hy + 44, hx + 50, hy + 66, hx + 44, hy + 84,
              "L", hx - 44, hy + 84, "C", hx - 50, hy + 66, hx - 54, hy + 44, hx - 56, hy + 10, "C", hx - 60, hy - 32, hx - 46, hy - 70, hx, hy - 70, "Z")
    hstr = arcs(hx, hy - 150, range(118, 230, 16), 55, 125, ink, 7, 1)
    hstr += "".join(stroke(d("M", hx + o, hy - 72, "Q", hx + o * .5, hy - 40, hx, hy - 16), ink, 5) for o in (-30, -16, 16, 30))
    h += c.shape(hpath, near, hstr)
    h += f'<ellipse cx="{hx}" cy="{hy + 76}" rx="46" ry="32" fill="{muzzle}"/>'
    h += f'<ellipse cx="{hx - 17}" cy="{hy + 68}" rx="7" ry="5" fill="#15131A"/><ellipse cx="{hx + 17}" cy="{hy + 68}" rx="7" ry="5" fill="#15131A"/>'
    h += stroke(d("M", hx - 14, hy + 90, "Q", hx, hy + 96, hx + 14, hy + 90), "#15131A", 3)
    h += dot_ring(hx, hy + 76, 40, 7, accent, 2.4, a_from=200, a_to=340)
    h += eyes(hx - 24, hx + 24, hy + 4, 9)
    n += P("head", (226, 326), h)
    s += P("neck", (262, 430), n)
    return tall_wrap("plains-zebra", c, s, (335, 205))


# ------------------------------------------------------------------ blue wildebeest
def wildebeest():
    begin("blue-wildebeest", 1.0)
    c = Ctx("wildebeest")
    base, light, shade, dd = "#6E7688", "#8E96A6", "#535A6A", "#3B404C"
    face, beard, horn, horn_d, hoof, bead = "#3A3A44", "#22222A", "#CFC6B6", "#9E9584", "#2A2A30", "#D9C9A6"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 330, G2)
    far = c.grad("far", [(0, shade), (1, "#2E323C")], 330, G2)

    s = c.leg("leg-ff", 296, 450, 28, far, "cloven", hoof)
    s += c.leg("leg-fh", 430, 440, 26, far, "cloven", hoof)
    s += P("tail", (496, 404), stroke(d("M", 496, 404, "C", 512, 440, 516, 490, 512, 522), shade, 6),
           "".join(leaf(512, 520, math.pi / 2 + a, 46, 12, beard) for a in (-.25, 0, .25)))
    s += c.leg("leg-nf", 256, 456, 32, near, "cloven", hoof)
    s += c.leg("leg-nh", 460, 436, 30, near, "cloven", hoof)
    s += P("mane", (290, 340), petal_row((222, 372), (250, 328), (300, 318), (360, 330), 10, 26, 13, beard, 1, -.3))
    body = "M214 386 C226 330 300 318 380 334 C450 348 494 370 498 420 C500 456 482 480 452 484 C400 480 330 478 276 486 C236 488 204 440 214 386 Z"
    deco = "".join(stroke(d("M", x, 330, "Q", x + 10, 400, x - 4, 470), dd, 9, .6) for x in range(250, 390, 22))
    deco += dot_row((380, 352), (420, 358), (460, 372), (486, 400), 6, bead, 3) + arcs(450, 430, [14, 26, 38], 200, 330, dd, 4, .5)
    s += P("body", (355, 484), c.shape(body, near, deco))
    hx, hy = 196, 362
    horn_l = d("M", hx - 20, hy - 56, "C", hx - 50, hy - 60, hx - 86, hy - 56, hx - 96, hy - 86,
               "C", hx - 100, hy - 100, hx - 90, hy - 108, hx - 82, hy - 100, "C", hx - 78, hy - 80, hx - 54, hy - 72, hx - 18, hy - 72, "Z")
    hornsvg = f'<path d="{horn_l}" fill="{c.grad("horn", [(0, horn), (1, horn_d)])}"/>'
    h = ear("ear-l", hx - 58, hy - 30, 9, 22, -70, base, dd, .5) + ear("ear-r", hx + 58, hy - 30, 9, 22, 70, base, dd, .5)
    h += hornsvg + mirror(hx, hornsvg)
    h += petal_row((hx - 30, hy + 74), (hx - 14, hy + 82), (hx + 14, hy + 82), (hx + 30, hy + 74), 6, 34, 12, beard, -1)
    hpath = d("M", hx, hy - 70, "C", hx + 42, hy - 70, hx + 54, hy - 36, hx + 50, hy + 4, "C", hx + 48, hy + 38, hx + 44, hy + 60, hx + 40, hy + 72,
              "L", hx - 40, hy + 72, "C", hx - 44, hy + 60, hx - 48, hy + 38, hx - 50, hy + 4, "C", hx - 54, hy - 36, hx - 42, hy - 70, hx, hy - 70, "Z")
    h += c.shape(hpath, c.rgrad("face", "#55555F", face), dot_ring(hx, hy - 4, 40, 7, bead, 2.4, a_from=225, a_to=315))
    h += f'<rect x="{hx - 40}" y="{hy - 80}" width="80" height="20" rx="10" fill="{horn}"/>'
    h += f'<ellipse cx="{hx}" cy="{hy + 66}" rx="44" ry="28" fill="#4A4A54"/>'
    h += f'<ellipse cx="{hx - 16}" cy="{hy + 62}" rx="7" ry="5" fill="#1C1C22"/><ellipse cx="{hx + 16}" cy="{hy + 62}" rx="7" ry="5" fill="#1C1C22"/>'
    h += stroke(d("M", hx - 14, hy + 80, "Q", hx, hy + 86, hx + 14, hy + 80), "#1C1C22", 3)
    h += eyes(hx - 24, hx + 24, hy - 4, 8.5)
    s += P("head", (244, 420), h)
    return tall_wrap("blue-wildebeest", c, s, (335, 205))


# ------------------------------------------------------------------ springbok
def springbok():
    begin("springbok", 1.0)
    c = Ctx("springbok")
    base, light, shade, dd = "#C98A4E", "#DDA56C", "#A86E38", "#7E4E26"
    band, white, hoof, horn = "#5E2E1A", "#F5EEE2", "#3A2A22", "#4A3A30"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 350, G2)
    far = c.grad("far", [(0, shade), (1, "#6A4020")], 350, G2)

    s = c.leg("leg-ff", 302, 440, 22, far, "cloven", hoof)
    s += c.leg("leg-fh", 432, 428, 21, far, "cloven", hoof)
    s += P("tail", (488, 408), stroke(d("M", 488, 408, "C", 500, 422, 502, 442, 498, 458), shade, 6), f'<ellipse cx="498" cy="462" rx="5" ry="9" fill="{band}"/>')
    s += c.leg("leg-nf", 264, 446, 24, near, "cloven", hoof)
    s += c.leg("leg-nh", 458, 422, 23, near, "cloven", hoof)
    body = "M232 412 C246 372 330 362 410 364 C462 366 492 386 490 418 C488 444 470 458 444 458 C400 456 340 456 290 460 C254 462 222 446 232 412 Z"
    deco = (f'<path d="M200 434 C300 424 400 424 520 430 L520 520 L200 520 Z" fill="{white}"/>' + stroke("M226 432 C320 420 400 420 494 428", band, 14)
            + dot_row((280, 380), (330, 368), (410, 368), (464, 380), 8, white, 2.8) + arcs(450, 410, [12, 22, 32], 200, 330, dd, 3.5, .5))
    s += P("body", (360, 458), c.shape(body, near, deco))
    hx, hy = 230, 296
    h = c.shape("M240 432 C228 392 218 356 214 326 L256 322 C262 354 274 392 292 416 Z", near)
    h += ear("ear-l", hx - 44, hy - 30, 10, 28, -62, base, white) + ear("ear-r", hx + 44, hy - 30, 10, 28, 62, base, white)
    horn_l = d("M", hx - 10, hy - 44, "C", hx - 26, hy - 70, hx - 14, hy - 96, hx - 26, hy - 122, "C", hx - 12, hy - 106, hx - 2, hy - 80, hx - 2, hy - 46, "Z")
    hornsvg = c.shape(horn_l, horn, "".join(stroke(d("M", hx - 26, y, "L", hx, y - 4), "#2A1E18", 2.5, .7) for y in range(hy - 92, hy - 46, 9)))
    h += hornsvg + mirror(hx, hornsvg)
    hpath = d("M", hx, hy - 50, "C", hx + 32, hy - 50, hx + 40, hy - 18, hx + 36, hy + 10, "C", hx + 32, hy + 36, hx + 18, hy + 54, hx, hy + 56,
              "C", hx - 18, hy + 54, hx - 32, hy + 36, hx - 36, hy + 10, "C", hx - 40, hy - 18, hx - 32, hy - 50, hx, hy - 50, "Z")
    hdeco = (f'<ellipse cx="{hx}" cy="{hy - 40}" rx="44" ry="26" fill="{base}"/>'
             + "".join(stroke(d("M", hx + sx * 16, hy - 6, "C", hx + sx * 18, hy + 14, hx + sx * 14, hy + 30, hx + sx * 8, hy + 46), band, 7) for sx in (-1, 1)))
    h += c.shape(hpath, white, hdeco)
    h += f'<path d="{d("M", hx - 8, hy + 40, "Q", hx, hy + 36, hx + 8, hy + 40, "Q", hx + 4, hy + 48, hx, hy + 49, "Q", hx - 4, hy + 48, hx - 8, hy + 40, "Z")}" fill="{hoof}"/>'
    h += eyes(hx - 16, hx + 16, hy - 6, 7.5)
    s += P("head", (262, 420), h)
    return tall_wrap("springbok", c, s, (340, 190))


# ------------------------------------------------------------------ Masai giraffe
def giraffe():
    begin("masai-giraffe", .88)
    c = Ctx("giraffe")
    base, light, shade, dd = "#EAC17B", "#F5D9A2", "#C9994F", "#9E6C34"
    patch, cream, hoof, mane, accent = "#9A532A", "#F7E6C4", "#5A3A26", "#7A3E1E", "#5A2A14"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 60, G2)
    far = c.grad("far", [(0, shade), (1, "#8A5A2A")], 300, G2)
    rng = random.Random(21)

    def patches(box, n, rmin, rmax, gap=3, col=patch):
        out = ""
        for x, y, r in scatter(rng, box, n, rmin, rmax, gap):
            out += blob(x, y, r, rng, col, 10, .3) + f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r * .16:.1f}" fill="{accent}" opacity=".7"/>'
        return out

    s = c.leg("leg-ff", 300, 360, 24, far, "cloven", hoof, patches((285, 360, 315, 560), 7, 6, 9, 3, "#7E4422"))
    s += c.leg("leg-fh", 430, 350, 24, far, "cloven", hoof, patches((415, 350, 445, 560), 7, 6, 9, 3, "#7E4422"))
    s += P("tail", (466, 322), stroke(d("M", 466, 322, "C", 484, 352, 488, 402, 486, 446), shade, 6),
           "".join(leaf(486, 446, math.pi / 2 + a, 30, 10, mane) for a in (-.25, 0, .25)))
    s += c.leg("leg-nf", 268, 366, 26, near, "cloven", hoof, patches((252, 366, 284, 560), 8, 7, 10))
    s += c.leg("leg-nh", 456, 348, 26, near, "cloven", hoof, patches((440, 348, 472, 560), 8, 7, 10))
    body = "M258 302 C290 268 420 280 466 308 C492 326 488 372 458 386 C420 390 330 388 286 394 C250 392 240 338 258 302 Z"
    s += P("body", (370, 392), c.shape(body, near, patches((230, 260, 510, 410), 30, 20, 28) + arcs(450, 350, [12, 24], 200, 330, cream, 4, .7)))
    n = P("mane", (280, 240), "".join(leaf(x, y, math.atan2(-tx, ty), 16, 10, mane) for x, y, tx, ty in curve_pts((238, 120), (256, 190), (290, 270), (318, 330), 14)))
    n += c.shape("M262 352 C240 282 210 192 196 130 C196 108 230 100 240 118 C256 190 292 272 318 332 Z", near, patches((180, 100, 330, 360), 22, 13, 19))
    hx, hy = 208, 100
    h = ""
    for sx in (-1, 1):
        ox = hx + sx * 14
        h += f'<rect x="{ox - 4}" y="{hy - 52}" width="8" height="30" rx="4" fill="{dd}"/><circle cx="{ox}" cy="{hy - 52}" r="8" fill="{mane}"/>'
    h += ear("ear-l", hx - 36, hy - 14, 9, 20, -66, base, shade, .5) + ear("ear-r", hx + 36, hy - 14, 9, 20, 66, base, shade, .5)
    h += c.ellipse(hx, hy, 32, 38, c.rgrad("face", light, base), patches((hx - 30, hy - 40, hx + 30, hy - 14), 3, 4, 6))
    h += f'<ellipse cx="{hx}" cy="{hy + 28}" rx="25" ry="17" fill="{cream}"/>'
    h += f'<circle cx="{hx - 8}" cy="{hy + 28}" r="3.2" fill="{dd}"/><circle cx="{hx + 8}" cy="{hy + 28}" r="3.2" fill="{dd}"/>'
    h += stroke(d("M", hx - 8, hy + 37, "Q", hx, hy + 41, hx + 8, hy + 37), dd, 2.5)
    h += eyes(hx - 13, hx + 13, hy - 4, 7.5)
    n += P("head", (220, 132), h)
    s += P("neck", (290, 340), n)
    return tall_wrap("masai-giraffe", c, s, (350, 175))


# ------------------------------------------------------------------ hippo
def hippo():
    begin("hippopotamus", 1.0)
    c = Ctx("hippo")
    base, light, shade, dd = "#8C7380", "#AE96A0", "#6E5864", "#544250"
    belly, mouth, bead = "#C99A96", "#D9A7A0", "#E8C4A8"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 330, G2)
    far = c.grad("far", [(0, shade), (1, "#45343F")], 330, G2)

    s = c.leg("leg-ff", 304, 480, 50, far, "pillar", nails=belly, nail_n=4, bands=dd)
    s += c.leg("leg-fh", 452, 476, 50, far, "pillar", nails=belly, nail_n=4, bands=dd)
    s += P("tail", (522, 414), stroke(d("M", 522, 414, "C", 536, 424, 544, 438, 544, 452), shade, 10),
           "".join(leaf(544, 452, math.pi / 2 + a, 16, 7, dd) for a in (-.4, 0, .4)))
    s += c.leg("leg-nf", 264, 486, 54, near, "pillar", nails=bead, nail_n=4, bands=dd)
    s += c.leg("leg-nh", 478, 472, 54, near, "pillar", nails=bead, nail_n=4, bands=dd)
    body = "M220 402 C232 340 340 322 430 334 C500 344 532 390 526 452 C522 494 496 514 458 516 C400 514 330 512 270 516 C232 514 210 462 220 402 Z"
    deco = (f'<ellipse cx="370" cy="522" rx="170" ry="38" fill="{belly}" opacity=".6"/>' + arcs(300, 420, [44, 60], 240, 330, dd, 4.5, .4)
            + dot_row((300, 354), (360, 338), (440, 342), (500, 372), 10, bead, 3.2) + arcs(470, 440, [16, 30, 44], 200, 330, dd, 4.5, .45))
    s += P("body", (370, 516), c.shape(body, near, deco))
    hx, hy = 190, 400
    h = ear("ear-l", hx - 46, hy - 80, 12, 14, -25, base, dd) + ear("ear-r", hx + 46, hy - 80, 12, 14, 25, base, dd)
    for sx in (-1, 1):
        h += f'<ellipse cx="{hx + sx * 30}" cy="{hy - 62}" rx="22" ry="20" fill="{base}"/>'
    h += c.ellipse(hx, hy - 24, 64, 54, c.rgrad("face", light, shade), arcs(hx, hy - 14, [40], 215, 325, dd, 3, .4))
    h += c.ellipse(hx, hy + 40, 86, 56, c.rgrad("muz", "#C4ADB4", base), f'<ellipse cx="{hx}" cy="{hy + 90}" rx="80" ry="22" fill="{mouth}" opacity=".7"/>')
    for sx in (-1, 1):
        h += f'<ellipse cx="{hx + sx * 26}" cy="{hy + 10}" rx="9" ry="6" fill="{dd}"/>'
        h += "".join(f'<circle cx="{hx + sx * (34 + 11 * k)}" cy="{hy + 44 + j * 10 + k * 2}" r="2.4" fill="{bead}"/>' for k in range(3) for j in range(2))
        h += f'<ellipse cx="{hx + sx * 58}" cy="{hy + 50}" rx="14" ry="9" fill="{mouth}" opacity=".7"/>'
    h += stroke(d("M", hx - 36, hy + 62, "Q", hx, hy + 80, hx + 36, hy + 62), dd, 4)
    h += eyes(hx - 30, hx + 30, hy - 64, 8)
    s += P("head", (246, 452), h)
    return tall_wrap("hippopotamus", c, s, (360, 230))


# ------------------------------------------------------------------ warthog
def warthog():
    begin("warthog", 1.0)
    c = Ctx("warthog")
    base, light, shade, dd = "#7E5E4E", "#9C7A66", "#634636", "#3E2A22"
    mane, snout, tusk, hoof, cream = "#3A2620", "#B98A78", "#F1E6CF", "#2E2220", "#E9D6B8"
    near = c.grad("near", [(0, light), (.35, base), (.75, shade), (1, dd)], 340, G2)
    far = c.grad("far", [(0, shade), (1, "#3A2A22")], 340, G2)
    tuskf = c.grad("tusk", [(0, tusk), (1, "#CDBB97")])

    s = c.leg("leg-ff", 296, 460, 30, far, "cloven", hoof)
    s += c.leg("leg-fh", 430, 450, 30, far, "cloven", hoof)
    s += P("tail", (504, 404), stroke(d("M", 504, 404, "C", 520, 380, 524, 340, 522, 296), dd, 5),
           "".join(leaf(522, 292, -math.pi / 2 + a, 26, 9, mane) for a in (-.35, 0, .35)))
    s += c.leg("leg-nf", 258, 464, 34, near, "cloven", hoof)
    s += c.leg("leg-nh", 460, 446, 34, near, "cloven", hoof)
    s += P("crest", (340, 350), petal_row((214, 380), (240, 330), (360, 330), (470, 360), 16, 34, 12, mane, 1, -.35, grow=lambda t: 1.2 - .5 * t))
    body = "M220 402 C234 356 330 344 420 350 C480 354 508 384 506 430 C504 466 484 488 452 490 C400 486 330 486 276 492 C236 494 208 450 220 402 Z"
    deco = (arcs(300, 420, [40, 56], 250, 330, dd, 4.5, .4) + dot_row((300, 368), (360, 358), (430, 360), (486, 382), 8, cream, 3)
            + arcs(456, 440, [14, 26, 38], 200, 330, dd, 4, .5))
    s += P("body", (360, 490), c.shape(body, near, deco))
    hx, hy = 186, 404
    h = ear("ear-l", hx - 52, hy - 60, 15, 26, -40, base, dd) + ear("ear-r", hx + 52, hy - 60, 15, 26, 40, base, dd)
    h += petal_ring(hx, hy - 62, 26, 8, 7, mane, -1.57, .8)
    hpath = d("M", hx, hy - 66, "C", hx + 48, hy - 66, hx + 72, hy - 36, hx + 70, hy + 2, "C", hx + 68, hy + 40, hx + 48, hy + 70, hx, hy + 72,
              "C", hx - 48, hy + 70, hx - 68, hy + 40, hx - 70, hy + 2, "C", hx - 72, hy - 36, hx - 48, hy - 66, hx, hy - 66, "Z")
    h += c.shape(hpath, c.rgrad("face", light, shade), arcs(hx, hy - 8, [50], 215, 325, dd, 3, .4))
    for sx in (-1, 1):
        h += f'<ellipse cx="{hx + sx * 62}" cy="{hy + 4}" rx="13" ry="18" fill="{base}"/><ellipse cx="{hx + sx * 44}" cy="{hy + 22}" rx="9" ry="12" fill="{light}"/>'
        h += "".join(leaf(hx + sx * 58, hy + 40, math.pi / 2 + sx * a, 26, 8, cream, .9) for a in (.3, .7))
        h += f'<path d="{d("M", hx + sx * 26, hy + 50, "C", hx + sx * 56, hy + 48, hx + sx * 72, hy + 26, hx + sx * 66, hy - 4, "C", hx + sx * 62, hy + 18, hx + sx * 48, hy + 32, hx + sx * 24, hy + 36, "Z")}" fill="{tuskf}"/>'
    h += f'<ellipse cx="{hx}" cy="{hy + 48}" rx="38" ry="28" fill="{snout}"/>'
    h += f'<ellipse cx="{hx - 13}" cy="{hy + 48}" rx="6" ry="9" fill="{dd}"/><ellipse cx="{hx + 13}" cy="{hy + 48}" rx="6" ry="9" fill="{dd}"/>'
    h += eyes(hx - 24, hx + 24, hy - 14, 8)
    s += P("head", (240, 446), h)
    return tall_wrap("warthog", c, s, (335, 205))


# ------------------------------------------------------------------ ostrich
def ostrich():
    begin("ostrich", .92)
    c = Ctx("ostrich")
    plume, plume_l, white = "#2E2622", "#4A3E38", "#F2EDE4"
    skin, skin_d, beak, accent = "#D9A69A", "#B9837A", "#C99A6A", "#E8B04A"
    skinf = c.grad("skin", [(0, skin), (1, skin_d)])
    skin_far = c.grad("skinfar", [(0, skin_d), (1, "#94645C")])

    def bird_leg(k, x, fill):
        p = d("M", x - 17, 330, "C", x - 20, 392, x - 6, 446, x + 1, 470, "C", x - 3, 520, x - 7, 560, x - 7, G2 - 10,
              "L", x - 36, G2 - 6, "Q", x - 42, G2, x - 32, G2, "L", x + 12, G2, "Q", x + 16, G2, x + 9, G2 - 10,
              "C", x + 9, 560, x + 13, 520, x + 17, 470, "C", x + 22, 440, x + 22, 390, x + 19, 330, "Z")
        return P(k, (x, 330), f'<path d="{p}" fill="{fill}"/><circle cx="{x + 8}" cy="470" r="10" fill="{fill}"/>')

    s = bird_leg("leg-fh", 392, skin_far)
    s += P("plume", (478, 262), petal_ring(504, 258, 46, 18, 11, white, 0, .9) + petal_ring(504, 258, 28, 10, 9, "#E2DACC", .3, .9))
    s += bird_leg("leg-nh", 356, skinf)
    body = "M258 262 C298 202 440 202 480 250 C510 290 492 340 442 352 C380 366 300 358 268 332 C246 314 240 288 258 262 Z"
    bdeco = "".join(petal_row((250 + i * 6, 300 + i * 18), (300, 280 + i * 18), (400, 280 + i * 18), (500, 300 + i * 18), 12, 22, 20, plume_l, -1) for i in range(3))
    s += P("body", (370, 350), c.shape(body, c.grad("body", [(0, plume_l), (1, plume)]), bdeco))
    wing = "M286 252 C320 224 420 228 452 262 C470 284 452 312 420 314 C370 318 312 302 290 284 C278 274 278 262 286 252 Z"
    s += P("wing", (300, 262), c.shape(wing, "#3A302C", petal_row((290, 300), (330, 316), (400, 324), (450, 300), 9, 30, 22, white, -1)
                                       + dot_row((300, 262), (340, 246), (400, 246), (440, 262), 7, accent, 3)))
    n = c.shape("M262 286 C244 236 240 186 240 148 C242 128 266 126 270 142 C274 186 284 234 308 270 Z", skinf,
                stroke(d("M", 252, 150, "C", 254, 196, 264, 236, 284, 280), skin_d, 10, .35))
    n += petal_row((258, 282), (272, 296), (296, 296), (312, 272), 7, 20, 16, white, -1)
    hx, hy = 250, 124
    h = c.ellipse(hx, hy, 34, 31, c.rgrad("face", "#E8D2CA", skin))
    h += petal_ring(hx, hy - 22, 12, 4, 7, "#8A7A72", -1.57, .8)
    h += f'<path d="{d("M", hx - 14, hy + 8, "C", hx - 42, hy + 8, hx - 64, hy + 14, hx - 72, hy + 22, "C", hx - 54, hy + 28, hx - 26, hy + 26, hx - 10, hy + 20, "Z")}" fill="{beak}"/>'
    h += stroke(d("M", hx - 68, hy + 21, "L", hx - 18, hy + 16), "#8E6A44", 2, .7)
    for ex in (hx - 11, hx + 14):
        h += stroke(d("M", ex - 8, hy - 16, "L", ex - 10, hy - 22, "M", ex, hy - 17, "L", ex, hy - 24, "M", ex + 8, hy - 16, "L", ex + 10, hy - 22), plume, 2)
    h += eyes(hx - 11, hx + 14, hy - 6, 9.5)
    n += P("head", (254, 150), h)
    s += P("neck", (286, 280), n)
    return tall_wrap("ostrich", c, s, (345, 150))


# ------------------------------------------------------------------ vervet monkey
def vervet():
    begin("vervet-monkey", 1.0)
    c = Ctx("vervet")
    fur, light, shade, dd = "#8F8B74", "#ADA992", "#6F6B58", "#4E4B3E"
    ruff, hand, accent = "#EDE8DA", "#2E2A27", "#C9A65A"
    near = c.grad("near", [(0, light), (.35, fur), (.75, shade), (1, dd)], 350, G2)
    far = c.grad("far", [(0, shade), (1, "#45422F")], 350, G2)

    s = c.leg("leg-ff", 300, 420, 22, far, "hand", hand)
    s += c.leg("leg-fh", 436, 410, 24, far, "hand", hand)
    tail = d("M", 494, 398, "C", 548, 392, 566, 330, 552, 278, "C", 542, 242, 506, 240, 504, 268, "C", 502, 290, 526, 296, 534, 280)
    s += P("tail", (494, 398), stroke(tail, fur, 10), stroke(d("M", 504, 268, "C", 502, 290, 526, 296, 534, 280), dd, 10))
    s += c.leg("leg-nf", 266, 426, 24, near, "hand", hand)
    s += c.leg("leg-nh", 462, 406, 26, near, "hand", hand)
    body = "M240 404 C260 360 400 350 460 366 C496 376 506 410 486 434 C460 446 400 442 340 446 C290 450 236 446 240 404 Z"
    deco = (f'<ellipse cx="360" cy="450" rx="130" ry="22" fill="{ruff}" opacity=".35"/>' + dot_row((280, 380), (330, 364), (410, 362), (470, 376), 8, ruff, 3)
            + arcs(450, 410, [12, 22, 32], 200, 330, dd, 4, .45))
    s += P("body", (360, 446), c.shape(body, near, deco))
    hx, hy = 206, 372
    h = ear("ear-l", hx - 58, hy - 4, 12, 14, -30, fur, dd, .5) + ear("ear-r", hx + 58, hy - 4, 12, 14, 30, fur, dd, .5)
    h += P("mane", (hx, hy + 4), petal_ring(hx, hy + 4, 66, 48, 18, ruff) + dot_ring(hx, hy + 4, 56, 18, accent, 2.6))
    h += f'<ellipse cx="{hx}" cy="{hy - 6}" rx="48" ry="42" fill="{fur}"/><ellipse cx="{hx}" cy="{hy + 10}" rx="36" ry="40" fill="#2A2624"/>'
    h += stroke(d("M", hx - 34, hy - 18, "Q", hx, hy - 34, hx + 34, hy - 18), ruff, 7)
    h += f'<ellipse cx="{hx}" cy="{hy + 30}" rx="18" ry="14" fill="#3E3836"/>'
    h += f'<ellipse cx="{hx - 5}" cy="{hy + 24}" rx="2.5" ry="2" fill="#15110F"/><ellipse cx="{hx + 5}" cy="{hy + 24}" rx="2.5" ry="2" fill="#15110F"/>'
    h += stroke(d("M", hx - 9, hy + 36, "Q", hx, hy + 40, hx + 9, hy + 36), "#15110F", 2.5)
    h += eyes(hx - 15, hx + 15, hy + 2, 7.5, "#7A5A3A")
    s += P("head", (246, 412), h)
    return tall_wrap("vervet-monkey", c, s, (350, 190))


# ------------------------------------------------------------------ export
ANIMALS = [lion, rhino, elephant, cheetah, hyena, zebra, wildebeest, springbok, giraffe, hippo, warthog, ostrich, vervet]


def render_png(svg, png):
    html = png.with_suffix(".tmp.html")
    html.write_text(f'<html><body style="margin:0;background:transparent">{svg}</body></html>')
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                    "--default-background-color=00000000", "--force-device-scale-factor=2",
                    "--window-size=600,600", f"--screenshot={png}", html.as_uri()],
                   check=True, capture_output=True)
    html.unlink()


def write_preview(svgs):
    from build_african_animals import PREVIEW_CSS, PREVIEW_JS
    cards = "".join(f'<figure style="--d:-{i * .37:.2f}s">{svg}<figcaption>{name.replace("-", " ")}</figcaption></figure>'
                    for i, (name, svg) in enumerate(svgs))
    (OUT / "preview.html").write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Serengeti Animal Rigs</title>
<style>{PREVIEW_CSS}</style></head><body>
<header><div><h1>Serengeti animals, African style</h1>
<p>Each animal is a layered rig. Legs turn at the hip or shoulder, heads at the neck, ears at their base, tails at the root. These loops are test motion only.</p></div>
<div class="controls"><button data-mode="idle" aria-pressed="true">Idle</button><button data-mode="walk" aria-pressed="false">Walk</button><button data-mode="still" aria-pressed="false">Still</button></div></header>
<main class="anim">{cards}</main><script>{PREVIEW_JS}</script></body></html>''')


def write_sheet(names):
    from PIL import Image
    cols = 5
    sheet = Image.new("RGB", (cols * 600, ((len(names) + cols - 1) // cols) * 600), "#FBF7F0")
    for i, n in enumerate(names):
        im = Image.open(OUT / f"{n}.png").convert("RGBA").resize((600, 600))
        sheet.paste(im, ((i % cols) * 600, (i // cols) * 600), im)
    sheet.save(OUT / "sheet.png")


def main():
    OUT.mkdir(exist_ok=True)
    manifest, svgs = {}, []
    for fn in ANIMALS:
        svg = fn()
        name = RIG["name"]
        (OUT / f"{name}.svg").write_text(svg)
        render_png(svg, OUT / f"{name}.png")
        manifest[name] = {"viewBox": [0, 0, 600, 600], "ground": GROUND, "parts": list(RIG["parts"])}
        svgs.append((name, svg))
    (OUT / "rig.json").write_text(json.dumps(manifest, indent=1))
    write_preview(svgs)
    write_sheet([n for n, _ in svgs])
    print("wrote", len(svgs), "rigged animals, rig.json, preview.html, sheet.png ->", OUT)


if __name__ == "__main__":
    main()
