"""Drawing kit for the African-style 2.5D Serengeti animals.

Every animal is built as a rig: a stack of named parts, each an SVG <g> with
its own pivot, so it can be animated in Rive, Lottie or CSS without redrawing.

Rules kept from the 2.5D set: rounded forms, soft gradient shading, no
outlines, dot eyes with a white catchlight, faint paper grain.

African layer (Tingatinga + kanga/kitenge), shared by every species:
  flame petals - stacked, alternating-colour petals (manes, crests, tufts, ruffs)
  arc bands    - concentric arcs on the near hip and shoulder
  dot rows     - pale bead-like dots following a body line
  earth colour - ochre, terracotta, umber, indigo-slate, red dust on feet

Part naming (also the CSS class `part-<name>`):
  body, head, neck, mane, crest, tail, trunk, wing, plume, bird
  leg-ff / leg-fh  far front / far hind      (drawn behind the body)
  leg-nf / leg-nh  near front / near hind    (drawn over the body)
  ear-l / ear-r, eye-l / eye-r              (children of head)
Pivots sit at the joint the part turns on (hip, shoulder, neck, ear base,
tail root, eye centre), stored as data-pivot and as CSS transform-origin.
Part groups never carry a transform attribute, so an animation transform
never fights a drawing transform.
"""
import math

W, H, G = 600, 640, 600          # canvas, ground line
EYE = "#241A16"


def d(*tokens):
    """Path builder: d("M", x, y, "C", ...) with floats rounded."""
    return " ".join(f"{t:.1f}" if isinstance(t, float) else str(t) for t in tokens)


def smooth_closed(points):
    """Closed smooth path through the midpoints of a polygon."""
    n = len(points)
    mids = [((points[i][0] + points[(i + 1) % n][0]) / 2, (points[i][1] + points[(i + 1) % n][1]) / 2)
            for i in range(n)]
    out = d("M", mids[-1][0], mids[-1][1])
    for i in range(n):
        out += " " + d("Q", points[i][0], points[i][1], mids[i][0], mids[i][1])
    return out + " Z"


def bez(p0, p1, p2, p3, t):
    u = 1 - t
    x = u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0]
    y = u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]
    dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
    dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
    m = math.hypot(dx, dy) or 1
    return x, y, dx / m, dy / m


def curve_pts(p0, p1, p2, p3, n):
    return [bez(p0, p1, p2, p3, (i + .5) / n) for i in range(n)]


# ------------------------------------------------------------ motifs
def leaf(x, y, ang, length, width, color, opacity=1):
    c, s = math.cos(ang), math.sin(ang)
    px, py = -s, c
    tx, ty = x + c * length, y + s * length
    b1 = (x + px * width / 2, y + py * width / 2)
    b2 = (x - px * width / 2, y - py * width / 2)
    m1 = (x + c * length * .45 + px * width * .62, y + s * length * .45 + py * width * .62)
    m2 = (x + c * length * .45 - px * width * .62, y + s * length * .45 - py * width * .62)
    op = f' opacity="{opacity}"' if opacity != 1 else ""
    return (f'<path d="{d("M", b1[0], b1[1], "Q", m1[0], m1[1], tx, ty, "Q", m2[0], m2[1], b2[0], b2[1], "Z")}" '
            f'fill="{color}"{op}/>')


def petal_row(p0, p1, p2, p3, n, length, width, color, side=1, lean=0.0, grow=None):
    """Flame petals standing out from a curve (crests, manes, beards)."""
    out = []
    for i, (x, y, tx, ty) in enumerate(curve_pts(p0, p1, p2, p3, n)):
        nx, ny = ty * side, -tx * side
        ang = math.atan2(ny, nx) + lean
        ln = length * (grow(i / max(n - 1, 1)) if grow else 1)
        out.append(leaf(x, y, ang, ln, width, color))
    return "".join(out)


def petal_ring(cx, cy, r_out, r_in, n, color, rot=0.0, sy=1.0):
    parts, step = [], 2 * math.pi / n
    for i in range(n):
        a0 = rot + i * step
        p = lambda a, r: (cx + r * math.cos(a), cy + r * math.sin(a) * sy)
        x0, y0 = p(a0, r_in)
        tx, ty = p(a0 + step / 2, r_out)
        x1, y1 = p(a0 + step, r_in)
        c1x, c1y = p(a0 + step * .18, (r_in + r_out) / 2 * 1.12)
        c2x, c2y = p(a0 + step * .95, (r_in + r_out) / 2 * .98)
        parts.append(d("M", x0, y0, "Q", c1x, c1y, tx, ty, "Q", c2x, c2y, x1, y1))
    return (f'<ellipse cx="{cx}" cy="{cy}" rx="{r_in + 2}" ry="{(r_in + 2) * sy:.1f}" fill="{color}"/>'
            f'<path d="{" ".join(parts)} Z" fill="{color}"/>')


def dot_ring(cx, cy, r, n, color, size, a_from=0, a_to=360, sy=1.0):
    out = []
    for i in range(n):
        a = math.radians(a_from + (a_to - a_from) * i / max(n - 1, 1))
        out.append(f'<circle cx="{cx + r * math.cos(a):.1f}" cy="{cy + r * math.sin(a) * sy:.1f}" r="{size}" fill="{color}"/>')
    return "".join(out)


def dot_row(p0, p1, p2, p3, n, color, size):
    return "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size}" fill="{color}"/>'
                   for x, y, _, _ in curve_pts(p0, p1, p2, p3, n))


def arcs(cx, cy, radii, a_from, a_to, color, width=4, opacity=.5):
    out = []
    for r in radii:
        a0, a1 = math.radians(a_from), math.radians(a_to)
        large = 1 if (a_to - a_from) > 180 else 0
        out.append(f'<path d="{d("M", cx + r * math.cos(a0), cy + r * math.sin(a0), "A", r, r, 0, large, 1, cx + r * math.cos(a1), cy + r * math.sin(a1))}" '
                   f'fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" opacity="{opacity}"/>')
    return "".join(out)


def blob(x, y, r, rng, color, points=7, jag=0.0):
    pts = []
    rot = rng.uniform(0, math.tau)
    for i in range(points):
        a = rot + i * math.tau / points
        rr = r * rng.uniform(.78, 1.15) * ((1 - jag) if (jag and i % 2) else 1)
        pts.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    return f'<path d="{smooth_closed(pts)}" fill="{color}"/>'


def scatter(rng, box, n, rmin, rmax, gap):
    x0, y0, x1, y1 = box
    pts, tries = [], 0
    while len(pts) < n and tries < n * 80:
        tries += 1
        x, y, r = rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(rmin, rmax)
        if all(math.hypot(x - a, y - b) > r + c + gap for a, b, c in pts):
            pts.append((x, y, r))
    return pts


def stroke(path, color, width, opacity=1, cap="round", extra=""):
    op = f' opacity="{opacity}"' if opacity != 1 else ""
    return f'<path d="{path}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="{cap}"{op}{extra}/>'


def mirror(cx, svg):
    return f'<g transform="translate({2 * cx} 0) scale(-1 1)">{svg}</g>'


# ------------------------------------------------------------ rig
class Rig:
    def __init__(self, name, shadow=(320, 200)):
        self.name, self.shadow = name, shadow
        self.defs, self.n, self.parts = [], 0, []
        self.defs.append(
            f'<radialGradient id="{self.id("vol")}" cx=".36" cy=".28" r=".85">'
            '<stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/>'
            '<stop offset=".72" stop-color="#2A160C" stop-opacity="0"/><stop offset="1" stop-color="#2A160C" stop-opacity=".2"/>'
            '</radialGradient>')

    def id(self, k):
        return f"{self.name}-{k}"

    def uid(self, k):
        self.n += 1
        return f"{self.name}-{k}{self.n}"

    def vgrad(self, k, stops, y1=None, y2=None):
        gid = self.id(k)
        attrs = ('x1="0" y1="0" x2="0" y2="1"' if y1 is None else
                 f'gradientUnits="userSpaceOnUse" x1="0" y1="{y1}" x2="0" y2="{y2}"')
        self.defs.append(f'<linearGradient id="{gid}" {attrs}>' +
                         "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>')
        return f"url(#{gid})"

    def rgrad(self, k, inner, outer, cx=.42, cy=.32, r=.8):
        gid = self.id(k)
        self.defs.append(f'<radialGradient id="{gid}" cx="{cx}" cy="{cy}" r="{r}">'
                         f'<stop offset="0" stop-color="{inner}"/><stop offset="1" stop-color="{outer}"/></radialGradient>')
        return f"url(#{gid})"

    def pattern(self, k, w, h, svg):
        gid = self.id(k)
        self.defs.append(f'<pattern id="{gid}" width="{w}" height="{h}" patternUnits="userSpaceOnUse">{svg}</pattern>')
        return f"url(#{gid})"

    def shape(self, path, fill, decor="", vol=True):
        """Filled shape + decoration clipped to it + soft 2.5D volume."""
        out = f'<path d="{path}" fill="{fill}"/>'
        if decor:
            cid = self.uid("clip")
            self.defs.append(f'<clipPath id="{cid}"><path d="{path}"/></clipPath>')
            out += f'<g clip-path="url(#{cid})">{decor}</g>'
        if vol:
            out += f'<path d="{path}" fill="url(#{self.id("vol")})"/>'
        return out

    def ellipse(self, cx, cy, rx, ry, fill, decor="", vol=True):
        k = .5523
        p = d("M", cx - rx, cy, "C", cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry,
              "C", cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy,
              "C", cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry,
              "C", cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy, "Z")
        return self.shape(p, fill, decor, vol)

    def part(self, k, pivot, *content, cls=""):
        x, y = pivot
        self.parts.append({"part": k, "pivot": [round(x), round(y)]})
        base = k.split("-")[0] if k.startswith(("eye", "ear")) else k
        extra = f" part-{base}" if base != k else ""
        return (f'<g id="{self.id(k)}" class="part part-{k}{extra}{(" " + cls) if cls else ""}" data-part="{k}" '
                f'data-pivot="{x:.0f} {y:.0f}" style="transform-origin:{x:.0f}px {y:.0f}px">' + "".join(content) + '</g>')

    # ---- reusable pieces
    def eye(self, k, x, y, r=8.5, ring=None):
        ring_svg = f'<circle cx="{x}" cy="{y}" r="{r * 1.45:.1f}" fill="{ring}" opacity=".6"/>' if ring else ""
        return self.part(k, (x, y), ring_svg,
                         f'<circle cx="{x}" cy="{y}" r="{r}" fill="{EYE}"/>'
                         f'<circle cx="{x + r * .38:.1f}" cy="{y - r * .38:.1f}" r="{r * .36:.1f}" fill="#fff"/>')

    def eyes(self, xl, xr, y, r=8.5, ring=None):
        return self.eye("eye-l", xl, y, r, ring) + self.eye("eye-r", xr, y, r, ring)

    def ear(self, k, x, y, rx, ry, rot, outer, inner, scale=.55, decor=""):
        a = math.radians(rot)
        bx, by = x - math.sin(a) * ry * .8, y + math.cos(a) * ry * .8
        t = f'transform="rotate({rot} {x} {y})"'
        return self.part(k, (bx, by),
                         f'<g {t}>{self.ellipse(x, y, rx, ry, outer)}'
                         f'<ellipse cx="{x}" cy="{y + ry * (1 - scale) * .5:.1f}" rx="{rx * scale:.1f}" ry="{ry * scale:.1f}" fill="{inner}"/>'
                         f'{decor}</g>')

    def leg(self, k, kind, hx, hy, tw, lw, fill, foot="paw", foot_col="#2A2220", fx=None,
            hock=.75, nails=None, nail_n=3, decor="", bands=None, toe_col=None):
        """Organic leg: rounded shoulder/haunch cap, knee or hock, shaped foot.
        Pivot at (hx, hy) - the hip or shoulder joint."""
        if fx is None:
            fx = hx if kind == "front" else hx - tw * .2
        ay = {"paw": G - 16, "hoof": G - 22, "cloven": G - 22, "pillar": G - 14, "hand": G - 14}[foot]
        hh = ay - hy
        L, R = fx - lw / 2, fx + lw / 2
        if foot == "paw":
            fd = d("Q", R + 3, G, R - 6, G, "L", L - 8, G, "Q", L - 17, G, L - 6, ay + 2, "L", L, ay)
        elif foot in ("pillar", "hand"):
            fd = d("Q", R + 4, G, R - 8, G, "L", L + 6, G, "Q", L - 4, G, L, ay)
        else:
            fd = d("L", R, ay + 4, "L", L, ay + 4, "L", L, ay)
        if kind == "front":
            path = (d("M", hx - tw, hy, "C", hx - tw, hy - tw * .9, hx + tw, hy - tw * .9, hx + tw, hy,
                      "C", hx + tw, hy + hh * .3, R + lw * .1, hy + hh * .38, R, hy + hh * .55,
                      "C", R - lw * .05, hy + hh * .7, R, ay - hh * .12, R, ay) + " " + fd + " " +
                    d("C", L, ay - hh * .15, L - lw * .12, hy + hh * .62, L - lw * .06, hy + hh * .5,
                      "C", L, hy + hh * .38, hx - tw * 1.05, hy + hh * .2, hx - tw, hy, "Z"))
        else:
            hky, hkx = hy + hh * .6, fx + lw * hock
            path = (d("M", hx - tw, hy, "C", hx - tw, hy - tw, hx + tw, hy - tw, hx + tw, hy,
                      "C", hx + tw * 1.02, hy + hh * .28, hkx + lw * .25, hky - hh * .18, hkx, hky,
                      "C", hkx - lw * .15, hky + hh * .1, R, ay - hh * .14, R, ay) + " " + fd + " " +
                    d("C", L, ay - hh * .18, hkx - lw * (hock + .4), hky + hh * .02, hkx - lw * (hock + .3), hky - hh * .06,
                      "C", hkx - lw * (hock + .25), hky - hh * .2, hx - tw * 1.15, hy + hh * .3, hx - tw, hy, "Z"))
        inner = decor
        if foot == "paw":
            tc = toe_col or "rgba(60,30,10,.35)"
            inner += "".join(stroke(d("M", L - 2 + (lw + 6) * f, G - 11, "L", L - 2 + (lw + 6) * f, G - 1), tc, 2.5)
                             for f in (.25, .5, .75))
        if bands:
            for j in range(3):
                y = ay - 18 - j * 13
                inner += stroke(d("M", L + 2, y, "Q", fx, y + 6, R - 2, y), bands, 3, .55)
        out = self.shape(path, fill, inner)
        if foot in ("hoof", "cloven"):
            out += self.shape(d("M", L - 1, ay - 2, "L", R + 1, ay - 2, "L", R + lw * .08, G - 3, "Q", R + lw * .08, G, R - 3, G,
                                "L", L - lw * .25, G, "Q", L - lw * .4, G, L - lw * .25, G - 5, "Z"), foot_col, vol=False)
            if foot == "cloven":
                out += stroke(d("M", fx - lw * .1, ay + 4, "L", fx - lw * .22, G - 1), "rgba(255,255,255,.28)", 2)
        if foot == "hand":
            out += f'<ellipse cx="{fx - 4:.1f}" cy="{G - 8}" rx="{lw * .66:.1f}" ry="9" fill="{foot_col}"/>'
        if nails:
            gap = (lw + 4) / nail_n
            out += "".join(f'<ellipse cx="{L - 2 + gap * (j + .5):.1f}" cy="{G - 5}" rx="{gap * .32:.1f}" ry="5" fill="{nails}"/>'
                           for j in range(nail_n))
        return self.part(k, (hx, hy), out)

    def tail(self, root, path, color, width, tuft=""):
        return self.part("tail", root, stroke(path, color, width), tuft)

    # ---- output
    def svg(self, body):
        gid = self.id("grain")
        sx, srx = self.shadow
        return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" class="animal" data-animal="{self.name}">
<style>.part{{transform-box:view-box}}</style>
<defs>
<filter id="{gid}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 .2  0 0 0 0 .13  0 0 0 0 .08  0 0 0 -1.6 1.1" result="g"/>
  <feComposite in="g" in2="SourceAlpha" operator="in" result="gm"/>
  <feComponentTransfer in="gm" result="gs"><feFuncA type="linear" slope=".2"/></feComponentTransfer>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gs"/></feMerge>
</filter>
<radialGradient id="{self.id("shadow")}" cx=".5" cy=".5" r=".5">
  <stop offset="0" stop-color="#3A2418" stop-opacity=".3"/><stop offset="1" stop-color="#3A2418" stop-opacity="0"/>
</radialGradient>
{"".join(self.defs)}
</defs>
<ellipse class="shadow" cx="{sx}" cy="{G + 4}" rx="{srx}" ry="18" fill="url(#{self.id("shadow")})"/>
<g id="{self.name}" class="rig" filter="url(#{gid})">{body}</g>
</svg>'''
