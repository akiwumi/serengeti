"""The Serengeti map, drawn from real geography in the African 2.5D style.

Every boundary, river, lake and landmark is placed from its latitude and
longitude (data/serengeti-geo.json, from OpenStreetMap and Natural Earth),
on a plain equirectangular projection at 560 px per degree (~5 px per km).
Game regions are cut from the real park outline; Seronera is open, the rest
sit under cloud and drained of colour until the warden is promoted.

Run: python3 build_map.py   (needs Google Chrome for PNG export)
"""
import json
import math
import random

from build_world import (BARK, BARK_D, GRANITE_D, GRANITE_L, HERE, OCHRE_D, SAGE, SAGE_D, SAGE_L, TERRA, TERRA_D, UMBER,
                         WATER, WATER_D, WATER_L, cloud, d, dot_row, ell, grain, leaf, lg, petal_ring, render, rg, stroke)

GEO = json.load(open(HERE / "data" / "serengeti-geo.json"))
J = ' stroke-linejoin="round"'
LON0, LAT0, LON1, LAT1 = 33.72, -1.22, 36.02, -3.72
K, X0, Y0 = 560, 150, 190
W, H = 1600, 1660


def pr(lon, lat):
    return X0 + (lon - LON0) * K, Y0 + (LAT0 - lat) * K


def ring_d(ring, close=True):
    pts = [pr(*p) for p in ring]
    return "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts) + (" Z" if close else "")


def pip(x, y, poly):
    inside, j = False, len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi:
            inside = not inside
        j = i
    return inside


def clip_half(poly, a, b):
    """Keep the part of poly closer to point a than to point b (Sutherland-Hodgman)."""
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    nx, ny = b[0] - a[0], b[1] - a[1]
    side = lambda p: (p[0] - mx) * nx + (p[1] - my) * ny
    out = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        sp, sq = side(p), side(q)
        if sp <= 0:
            out.append(p)
        if (sp <= 0) != (sq <= 0):
            t = sp / (sp - sq)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


BX0, BY0 = pr(LON0, LAT0)
BX1, BY1 = pr(LON1, LAT1)
PARK = [pr(*p) for p in GEO["park"][0]]
NCAA = [pr(*p) for p in GEO["ncaa"][0]]

# n, key, name, seed (lon, lat), label anchor (lon, lat), open, opens at, biome
REGIONS = [
    (1, "seronera", "Seronera Valley", (34.84, -2.42), (35.04, -2.447), True, "", "seronera"),
    (2, "moru", "Moru Kopjes", (34.66, -2.70), (34.7324, -2.705), False, "Ranger", "kopjes"),
    (3, "south", "Southern Plains & Ndutu", (35.12, -2.84), (35.12, -2.78), False, "Senior Ranger", "plains"),
    (4, "west", "Western Corridor", (34.22, -2.30), (34.12, -2.47), False, "Head Ranger", "woodland"),
    (5, "lobo", "Lobo Valley", (35.15, -2.04), (35.16808, -2.085), False, "Assistant Warden", "hills"),
    (6, "north", "Northern Serengeti & Mara", (34.85, -1.66), (34.62, -1.80), False, "Park Warden", "riverine"),
]
BIOME_FILL = {"seronera": ("#DDB46C", "#C99A52"), "kopjes": ("#D8B172", "#C29A5A"), "plains": ("#E9D49C", "#D6BC7C"),
              "woodland": ("#AEB07E", "#8F9762"), "hills": ("#A9B27A", "#8A9660"), "riverine": ("#9EAC72", "#7F915C")}


def cells():
    seeds = [pr(*r[3]) for r in REGIONS]
    box = [(BX0, BY0), (BX1, BY0), (BX1, BY1), (BX0, BY1)]
    out = []
    for i, a in enumerate(seeds):
        poly = box
        for j, b in enumerate(seeds):
            if i != j:
                poly = clip_half(poly, a, b)
        out.append(poly)
    return out


# ------------------------------------------------------------------ small map props
def m_tree(x, y, s=1.0, c=SAGE, cl=SAGE_L):
    return (ell(x + 3 * s, y + 2 * s, 11 * s, 3 * s, "#3A2418", .2) + stroke(d("M", x, y, "L", x, y - 8 * s), BARK, 2.4 * s)
            + ell(x, y - 10 * s, 12 * s, 4.6 * s, c) + ell(x - 2 * s, y - 12 * s, 8 * s, 2.6 * s, cl))


def m_round_tree(x, y, s=1.0):
    return (ell(x + 3 * s, y + 2 * s, 10 * s, 3 * s, "#3A2418", .2) + stroke(d("M", x, y, "L", x, y - 7 * s), BARK, 2.6 * s)
            + ell(x, y - 13 * s, 9 * s, 8 * s, SAGE_D) + ell(x - 2 * s, y - 15 * s, 5 * s, 4 * s, SAGE))


def m_kopje(x, y, s=1.0):
    return (ell(x, y + 2 * s, 20 * s, 5 * s, "#3A2418", .22) + ell(x - 8 * s, y - 5 * s, 11 * s, 8 * s, "url(#granite)")
            + ell(x + 8 * s, y - 4 * s, 10 * s, 7 * s, "url(#granite)") + ell(x, y - 13 * s, 9 * s, 7 * s, "url(#granite)"))


def m_hill(x, y, s, c):
    return (ell(x + 4 * s, y + 2 * s, 34 * s, 7 * s, "#3A2418", .14)
            + f'<path d="{d("M", x - 36 * s, y, "C", x - 24 * s, y - 32 * s, x + 24 * s, y - 32 * s, x + 36 * s, y, "Z")}" fill="{c}"/>'
            + f'<path d="{d("M", x - 20 * s, y - 16 * s, "C", x - 10 * s, y - 26 * s, x + 6 * s, y - 27 * s, x + 14 * s, y - 22 * s)}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="{3 * s:.1f}" stroke-linecap="round"/>')


def m_tuft(x, y, s=1.0, c=OCHRE_D, op=.55):
    return "".join(leaf(x + i * 2.5 * s, y, -math.pi / 2 + i * .35, 9 * s, 3.5 * s, c, op) for i in (-1, 0, 1))


def points_in(poly_a, poly_b, n, gap, rng):
    xs, ys = [p[0] for p in poly_a], [p[1] for p in poly_a]
    out, tries = [], 0
    while len(out) < n and tries < n * 60:
        tries += 1
        x, y = rng.uniform(min(xs), max(xs)), rng.uniform(min(ys), max(ys))
        if pip(x, y, poly_a) and (poly_b is None or pip(x, y, poly_b)) and all(math.hypot(x - a, y - b) > gap for a, b in out):
            out.append((x, y))
    return out


def biome(kind, cell, rng):
    out = ""
    pts = lambda n, gap: sorted(points_in(cell, PARK, n, gap, rng), key=lambda p: p[1])
    if kind in ("seronera", "plains", "kopjes"):
        out += "".join(m_tuft(x, y) for x, y in pts(160, 14))
    if kind == "seronera":
        out += "".join((m_round_tree if i % 4 == 0 else m_tree)(x, y) for i, (x, y) in enumerate(pts(36, 26)))
    elif kind == "kopjes":
        out += "".join(m_kopje(x, y, .9) for x, y in pts(10, 40)) + "".join(m_tree(x, y, .9) for x, y in pts(10, 40))
    elif kind == "plains":
        herd = [(x, y) for x, y in pts(260, 5)]
        out += "".join(ell(x, y, 2.6, 1.8, UMBER, .55) for x, y in herd[::2])
    elif kind == "woodland":
        out += "".join(m_tree(x, y, 1.0, SAGE_D, SAGE) for x, y in pts(140, 15))
    elif kind == "hills":
        out += "".join(m_hill(x, y, .7, rng.choice(("#98A46C", "#8C9A62", "#A7AF78"))) for x, y in pts(16, 44))
        out += "".join(m_kopje(x, y, .8) for x, y in pts(6, 50))
    elif kind == "riverine":
        out += "".join(m_hill(x, y, .6, "#8C9A62") for x, y in pts(10, 60))
        out += "".join(m_tree(x, y, 1.0, SAGE_D, SAGE) for x, y in pts(90, 16))
    return out


# ------------------------------------------------------------------ landmark icons
def pill(x, y, text, size=13, bold=False, bg="#FFF8EC", fg=UMBER, op=.95):
    w = len(text) * size * .56 + 20
    return (f'<g transform="translate({x - w / 2:.1f} {y - 12:.1f})"><rect y="2" width="{w:.0f}" height="24" rx="12" fill="#3A2418" opacity=".15"/>'
            f'<rect width="{w:.0f}" height="24" rx="12" fill="{bg}" opacity="{op}"/>'
            f'<text x="{w / 2:.0f}" y="16.5" font-size="{size}" font-weight="{700 if bold else 500}" fill="{fg}" text-anchor="middle">{text}</text></g>')


def icon_outpost(x, y):
    return (ell(x, y + 6, 26, 7, "#3A2418", .25) + f'<rect x="{x - 16}" y="{y - 18}" width="32" height="22" rx="4" fill="#C98A5E"/>'
            + f'<path d="M{x - 24} {y - 16} L{x} {y - 40} L{x + 24} {y - 16} Z" fill="#D9B062"/>'
            + f'<rect x="{x - 5}" y="{y - 10}" width="10" height="14" rx="5" fill="#4A3426"/>'
            + stroke(d("M", x + 30, y + 2, "L", x + 30, y - 48), BARK_D, 2.5)
            + f'<path d="M{x + 31} {y - 48} L{x + 50} {y - 42} L{x + 31} {y - 36} Z" fill="{TERRA}"/>')


def icon_hippo_pool(x, y):
    return (ell(x, y, 26, 11, "url(#lake)") + ell(x, y, 26, 11, "none", 1, f' stroke="{WATER_D}" stroke-width="2"')
            + ell(x - 2, y - 3, 11, 6, "#8C7380") + ell(x - 9, y - 9, 3, 3, "#8C7380") + ell(x + 5, y - 9, 3, 3, "#8C7380")
            + ell(x - 6, y - 5, 1.6, 1.6, "#241A16") + ell(x + 2, y - 5, 1.6, 1.6, "#241A16")
            + stroke(d("M", x + 12, y + 2, "Q", x + 18, y - 1, x + 22, y + 2), WATER_L, 2))


def icon_kopje(x, y, s=1.4):
    return m_kopje(x, y, s)


def icon_crater(ring):
    pts = [pr(*p) for p in ring]
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    rim = ring_d(ring)
    floor = "M" + " L".join(f"{cx + (x - cx) * .74:.1f} {cy + (y - cy) * .74:.1f}" for x, y in pts) + " Z"
    return (f'<path d="{rim}" fill="#7C8A56" transform="translate(0 6)" opacity=".5"/><path d="{rim}" fill="url(#rim)"/>'
            f'<path d="{floor}" fill="url(#floor)"/>' + ell(cx - 6, cy + 2, 12, 7, "url(#lake)")
            + "".join(m_tree(cx + dx, cy + dy, .6, SAGE_D, SAGE) for dx, dy in ((18, -8), (24, 6), (-22, -12))), (cx, cy))


def river_label(name, lon, lat, rivers):
    x, y = pr(lon, lat)
    best = None
    for line in rivers:
        pts = [pr(*p) for p in line]
        for i in range(len(pts) - 1):
            dd = math.hypot(pts[i][0] - x, pts[i][1] - y)
            if best is None or dd < best[0]:
                best = (dd, pts[i], pts[i + 1])
    _, a, b = best
    ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    if ang > 90:
        ang -= 180
    if ang < -90:
        ang += 180
    return (f'<text x="{a[0]:.1f}" y="{a[1] - 9:.1f}" transform="rotate({ang:.1f} {a[0]:.1f} {a[1]:.1f})" font-family="Georgia, serif" '
            f'font-style="italic" font-size="17" fill="#3E6472" text-anchor="middle" stroke="#F4EAD6" stroke-width="4" paint-order="stroke">{name}</text>')


def region_card(x, y, n, name, unlocked, opens):
    w = max(len(name) * 9.4 + 58, (len(opens) * 7.4 + 104) if opens else 0)
    hgt = 52 if opens else 36
    bg, fg = ("#FFF8EC", UMBER) if unlocked else ("#F6EEE2", "#6B5A4E")
    out = f'<g transform="translate({x - w / 2:.0f} {y - hgt / 2:.0f})">'
    out += f'<rect y="3" width="{w:.0f}" height="{hgt}" rx="12" fill="#3A2418" opacity=".18"/><rect width="{w:.0f}" height="{hgt}" rx="12" fill="{bg}"/>'
    out += f'<circle cx="20" cy="18" r="11" fill="{TERRA if unlocked else "#A89788"}"/><text x="20" y="22.5" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">{n}</text>'
    out += f'<text x="38" y="23" font-size="16" font-weight="600" fill="{fg}" font-family="Georgia, serif">{name}</text>'
    if opens:
        out += (f'<g transform="translate(38 32)"><rect x="0" y="5" width="11" height="9" rx="2" fill="#8E7E6E"/>'
                f'<path d="M2.5 5.5 V3.5 a3 3 0 0 1 6 0 V5.5" fill="none" stroke="#8E7E6E" stroke-width="2"/>'
                f'<text x="17" y="13.5" font-size="12.5" fill="#7A6A5E">Opens at {opens}</text></g>')
    return out + '</g>'


# ------------------------------------------------------------------ the map
def serengeti_map():
    rng = random.Random(8)
    board = f"M{BX0 + 30} {BY0} H{BX1 - 30} Q{BX1} {BY0} {BX1} {BY0 + 30} V{BY1 - 30} Q{BX1} {BY1} {BX1 - 30} {BY1} H{BX0 + 30} Q{BX0} {BY1} {BX0} {BY1 - 30} V{BY0 + 30} Q{BX0} {BY0} {BX0 + 30} {BY0} Z"
    park = ring_d(GEO["park"][0])
    ncaa = ring_d(GEO["ncaa"][0])
    defs = [grain("grain", .22), '<filter id="soft"><feGaussianBlur stdDeviation="14"/></filter>',
            '<filter id="cblur"><feGaussianBlur stdDeviation="1.6"/></filter>',
            '<filter id="locked" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".2"/>'
            '<feComponentTransfer><feFuncR type="linear" slope=".82" intercept=".15"/><feFuncG type="linear" slope=".82" intercept=".14"/>'
            '<feFuncB type="linear" slope=".82" intercept=".13"/></feComponentTransfer></filter>',
            rg("table", "#F3E7D3", "#E0CCAE", .5, .45, .8), lg("side", [(0, TERRA), (1, TERRA_D)]),
            rg("granite", GRANITE_L, GRANITE_D, .4, .3, .8), rg("lake", WATER_L, WATER, .4, .35, .8),
            lg("victoria", [(0, "#9DB7C0"), (1, "#86A2AE")], 1, 0),
            rg("land", "#E9DCC2", "#DCCBAA", .5, .4, .9), rg("ncaaf", "#D6C996", "#C2B27C", .6, .5, .9),
            rg("rim", "#7F915C", "#6A7A4A", .5, .4, .8), '<radialGradient id="cloudg" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#FFFCF6"/><stop offset="1" stop-color="#EDE2D2"/></radialGradient>', rg("floor", "#D2C48C", "#B9AE76", .5, .5, .7),
            f'<clipPath id="board"><path d="{board}"/></clipPath>', f'<clipPath id="park"><path d="{park}"/></clipPath>',
            f'<clipPath id="ncaa"><path d="{ncaa}"/></clipPath>']
    cs = cells()
    for (n, key, *_), cell in zip(REGIONS, cs):
        defs.append(f'<clipPath id="c-{key}"><path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in cell) + ' Z"/></clipPath>')
    for r in REGIONS:
        defs.append(rg(f"f-{r[1]}", *BIOME_FILL[r[7]], .45, .35, .9))

    s = f'<rect width="{W}" height="{H}" fill="url(#table)"/>'
    # ---- board on the table
    s += f'<path d="{board}" fill="#3A2418" opacity=".35" filter="url(#soft)" transform="translate(10 40)"/>'
    s += f'<path d="{board}" fill="url(#side)" transform="translate(0 26)"/>'
    m = f'<rect x="{BX0}" y="{BY0}" width="{BX1 - BX0}" height="{BY1 - BY0}" fill="url(#land)"/>'
    for x, y in points_in([(BX0, BY0), (BX1, BY0), (BX1, BY1), (BX0, BY1)], None, 260, 24, rng):
        if not pip(x, y, PARK) and not pip(x, y, NCAA):
            m += m_tuft(x, y, .9, "#B8A27E", .4)
    # Lake Victoria
    vic = ring_d(GEO["victoria"][0])
    m += f'<path d="{vic}" fill="{WATER_D}" transform="translate(0 5)" opacity=".5"/><path d="{vic}" fill="url(#victoria)"/>'
    # ---- Ngorongoro Conservation Area (neighbouring, always shown)
    m += f'<path d="{ncaa}" fill="#B5A270" transform="translate(0 6)" opacity=".45"/><path d="{ncaa}" fill="url(#ncaaf)"/>'
    nca_props = ""
    for x, y in sorted(points_in(NCAA, None, 120, 18, rng), key=lambda p: p[1]):
        lon = LON0 + (x - X0) / K
        lat = LAT0 - (y - Y0) / K
        if lon > 35.42 and lat < -2.95:
            nca_props += m_hill(x, y, .6, rng.choice(("#8E9A62", "#98A46C")))
        elif rng.random() < .5:
            nca_props += m_tuft(x, y, 1.0, "#A99660", .5)
    m += f'<g clip-path="url(#ncaa)">{nca_props}</g>'
    crater_svg, (ccx, ccy) = icon_crater(GEO["crater"][0])
    m += crater_svg
    # ---- park regions (locked ones drained of colour)
    m += f'<path d="{park}" fill="#9C8452" transform="translate(0 7)" opacity=".5"/>'
    reg = ""
    for r, cell in zip(REGIONS, cs):
        n, key, name, seed, anchor, unlocked, opens, kind = r
        body = f'<rect x="{BX0}" y="{BY0}" width="{BX1 - BX0}" height="{BY1 - BY0}" fill="url(#f-{key})"/>' + biome(kind, cell, rng)
        flt = "" if unlocked else ' filter="url(#locked)"'
        reg += f'<g clip-path="url(#c-{key})"><g{flt}>{body}</g></g>'
    m += f'<g clip-path="url(#park)">{reg}</g>'
    for cell in cs:   # soft seams between regions, inside the park only
        m += f'<g clip-path="url(#park)"><path d="M' + " L".join(f"{x:.1f} {y:.1f}" for x, y in cell) + ' Z" fill="none" stroke="#FBF3E6" stroke-width="4" opacity=".8"/></g>'
    m += f'<path d="{park}" fill="none" stroke="#FBF3E6" stroke-width="3" opacity=".9"/>'
    # ---- lakes, Olduvai Gorge, rivers (real courses)
    for name, (lo0, la0, lo1, la1) in GEO["lakes"].items():
        x0, y0 = pr(lo0, la1)
        x1, y1 = pr(lo1, la0)
        m += ell((x0 + x1) / 2, (y0 + y1) / 2, max((x1 - x0) / 2, 8), max((y1 - y0) / 2, 5), "url(#lake)")
    for line in GEO["olduvai"]:
        od = ring_d(line, False)
        m += stroke(od, "#8A4E30", 11, .85, extra=J) + stroke(od, "#C98A5E", 5, extra=J) + stroke(od, "#E6B58A", 1.6, .8, extra=J)
    widths = {"Mara": 7, "Grumeti": 6, "Mbalageti": 4, "Orangi": 4, "Seronera": 3.5}
    for name, lines in GEO["rivers"].items():
        w = widths.get(name, 4)
        for line in lines:
            rd = ring_d(line, False)
            m += stroke(rd, WATER_D, w + 3, .45, extra=J) + stroke(rd, WATER, w, extra=J)
        for line in lines:
            m += stroke(ring_d(line, False), WATER_L, max(w / 3, 1.2), .7, extra=J)
    # ---- roads from the Seronera outpost, fading into the cloud
    ox, oy = pr(*GEO["points"]["Seronera"])
    for r in REGIONS[1:]:
        cx, cy = pr(*r[4])
        mx, my = (ox + cx) / 2 + 24, (oy + cy) / 2 - 18
        m += stroke(d("M", ox, oy, "Q", mx, my, cx, cy), TERRA_D, 3.5, .65, extra=' stroke-dasharray="2 9"')
    # ---- clouds over locked regions (wispy, so the real geography still shows)
    for r, cell in zip(REGIONS, cs):
        if r[5]:
            continue
        cl = "".join(cloud(x, y, rng.uniform(.42, .62), op=.82) for x, y in points_in(cell, PARK, 7, 70, random.Random(r[0])))
        m += f'<g clip-path="url(#c-{r[1]})"><g clip-path="url(#park)" filter="url(#cblur)">{cl}</g></g>'
    # ---- landmarks
    P = GEO["points"]
    rx, ry = pr(*P["Retima Hippo Pool"])
    m += icon_hippo_pool(rx, ry) + pill(rx + 4, ry - 30, "Retima Hippo Pool", 12.5)
    mx_, my_ = pr(*P["Moru Kopjes"])
    m += icon_kopje(mx_, my_, 1.5)
    lx, ly = pr(*P["Lobo"])
    m += icon_kopje(lx, ly, 1.5)
    m += pill(ccx, ccy + 50, "Ngorongoro Crater", 12.5)
    ox_, oy_ = pr(*P["Olduvai Gorge"])
    m += pill(ox_ + 10, oy_ - 26, "Olduvai Gorge", 12.5)
    nx_, ny_ = pr(34.99, -3.01)
    m += pill(nx_ - 70, ny_ + 6, "Lake Ndutu", 11.5, op=.85)
    m += icon_outpost(ox, oy)
    m += (f'<g transform="translate({ox - 64:.0f} {oy + 18:.0f})"><rect width="128" height="28" rx="14" fill="{UMBER}"/>'
          f'<text x="64" y="19" font-size="13" font-weight="600" fill="#FFF8EC" text-anchor="middle">You are here</text></g>')
    m += river_label("Grumeti River", 34.12, -2.07, GEO["rivers"]["Grumeti"])
    m += river_label("Mara River", 34.62, -1.55, GEO["rivers"]["Mara"])
    # ---- region cards, the neighbouring area, countries, lake names
    for n, key, name, seed, anchor, unlocked, opens, kind in REGIONS:
        m += region_card(*pr(*anchor), n, name, unlocked, opens)
    m += pill(*pr(35.30, -3.36), "Ngorongoro Conservation Area", 13.5, True, "#F6EEE2", "#5E4A3E")
    m += pill(pr(35.30, -3.36)[0], pr(35.30, -3.36)[1] + 26, "Neighbouring · not part of the park", 11.5, False, "#F6EEE2", "#7A6A5E", .9)
    kx, ky = pr(35.55, -1.38)
    m += f'<text x="{kx:.0f}" y="{ky:.0f}" font-family="Georgia, serif" font-size="26" letter-spacing="8" fill="#9A876E" text-anchor="middle">KENYA</text>'
    m += f'<text x="{kx:.0f}" y="{ky + 24:.0f}" font-size="13" fill="#9A876E" text-anchor="middle">Maasai Mara</text>'
    tx, ty = pr(34.35, -3.45)
    m += f'<text x="{tx:.0f}" y="{ty:.0f}" font-family="Georgia, serif" font-size="26" letter-spacing="8" fill="#9A876E" text-anchor="middle">TANZANIA</text>'
    vx, vy = pr(33.80, -2.62)
    m += f'<text x="{vx:.0f}" y="{vy:.0f}" font-family="Georgia, serif" font-style="italic" font-size="18" fill="#F4EEE4" transform="rotate(-90 {vx:.0f} {vy:.0f})" text-anchor="middle">Lake Victoria</text>'
    # ---- compass, scale bar
    cx, cy = pr(35.80, -1.50)
    m += petal_ring(cx, cy, 54, 22, 8, "#C9A26A", -math.pi / 2) + petal_ring(cx, cy, 38, 15, 8, TERRA, -math.pi / 2 + math.pi / 8)
    m += ell(cx, cy, 13, 13, "#FFF8EC") + f'<text x="{cx:.0f}" y="{cy - 62:.0f}" font-size="16" font-weight="700" fill="{UMBER}" text-anchor="middle" font-family="Georgia, serif">N</text>'
    km50 = 50 / 111.32 * K
    sx, sy = pr(35.30, -3.58)
    m += (f'<rect x="{sx:.0f}" y="{sy:.0f}" width="{km50 / 2:.0f}" height="8" fill="{UMBER}"/>'
          f'<rect x="{sx + km50 / 2:.0f}" y="{sy:.0f}" width="{km50 / 2:.0f}" height="8" fill="#FFF8EC" stroke="{UMBER}" stroke-width="1.5"/>'
          f'<text x="{sx:.0f}" y="{sy - 8:.0f}" font-size="12" fill="{UMBER}">0</text>'
          f'<text x="{sx + km50:.0f}" y="{sy - 8:.0f}" font-size="12" fill="{UMBER}" text-anchor="end">50 km</text>')
    s += f'<g clip-path="url(#board)">{m}</g>'
    # ---- title, legend, credit
    s += (f'<text x="{BX0}" y="92" font-family="Georgia, serif" font-size="44" fill="{UMBER}">The Serengeti</text>'
          f'<text x="{BX0 + 2}" y="126" font-size="16" fill="#7A6A5E">Trainee Ranger · 1 of 6 regions open</text>')
    s += dot_row((BX0 + 2, 148), (BX0 + 100, 148), (BX0 + 200, 148), (BX0 + 300, 148), 14, TERRA, 2.6)
    lgx = BX1 - 360
    s += (f'<g transform="translate({lgx:.0f} 64)"><rect width="360" height="96" rx="14" fill="#FFF8EC" opacity=".9"/>'
          + cloud(36, 34, .3) + '<text x="70" y="38" font-size="14" fill="#5E4A3E">Locked: clears when you are promoted</text>'
          + stroke("M18 70 L52 70", TERRA_D, 3.5, .8, extra=' stroke-dasharray="2 9"') + '<text x="70" y="75" font-size="14" fill="#5E4A3E">Ranger roads between outposts</text></g>')
    s += (f'<text x="{BX0}" y="{BY1 + 62:.0f}" font-size="12" fill="#8A7A6E">{GEO["attribution"]} '
          f'Regions are game areas, not official park zones.</text>')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="system-ui, -apple-system, sans-serif">
<defs>{"".join(defs)}</defs><g filter="url(#grain)">{s}</g></svg>'''


if __name__ == "__main__":
    render(serengeti_map(), "serengeti-map", W, H)
    print("wrote serengeti-map ->", HERE)
