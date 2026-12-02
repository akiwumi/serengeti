"""Export the real Serengeti geography into game units for the 3D prototype.

Reads  ../World/data/serengeti-geo.json  (OpenStreetMap + Natural Earth, lon/lat)
Writes ../data/map.json                  (1 unit = 1 km, x east, z south, origin Seronera)
Also copies the animal and ranger sprites into ../assets at game size.
Run: python3 export_data.py
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SER = ROOT.parent
GEO = json.loads((SER / "World" / "data" / "serengeti-geo.json").read_text())
LON0, LAT0 = 34.81909, -2.44672          # Seronera
KX, KZ = 111.32 * math.cos(math.radians(2.45)), 110.57


def km(lon, lat):
    return [round((lon - LON0) * KX, 2), round(-(lat - LAT0) * KZ, 2)]


def dp(pts, tol):
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    dx, dy = x1 - x0, y1 - y0
    n = math.hypot(dx, dy) or 1e-12
    far, idx = -1, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        dd = abs(dy * x - dx * y + x1 * y0 - y1 * x0) / n
        if dd > far:
            far, idx = dd, i
    if far > tol:
        return dp(pts[:idx + 1], tol)[:-1] + dp(pts[idx:], tol)
    return [pts[0], pts[-1]]


def ring(r, tol=.4):
    pts = [km(*p) for p in r]
    if pts[0] == pts[-1]:
        pts = pts[:-1]
    h = len(pts) // 2
    return dp(pts[:h + 1], tol)[:-1] + dp(pts[h:] + [pts[0]], tol)[:-1]


def line(r, tol=.35):
    return dp([km(*p) for p in r], tol)


def clip_half(poly, a, b):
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
            out.append([round(p[0] + (q[0] - p[0]) * t, 2), round(p[1] + (q[1] - p[1]) * t, 2)])
    return out


def clip_rect(poly, x0, z0, x1, z1):
    out = poly
    for edge in ("l", "r", "t", "b"):
        res = []
        for i in range(len(out)):
            p, q = out[i], out[(i + 1) % len(out)]
            ins = {"l": lambda v: v[0] >= x0, "r": lambda v: v[0] <= x1, "t": lambda v: v[1] >= z0, "b": lambda v: v[1] <= z1}[edge]
            if ins(p):
                res.append(p)
            if ins(p) != ins(q):
                if edge in "lr":
                    xe = x0 if edge == "l" else x1
                    t = (xe - p[0]) / (q[0] - p[0])
                else:
                    ze = z0 if edge == "t" else z1
                    t = (ze - p[1]) / (q[1] - p[1])
                res.append([round(p[0] + (q[0] - p[0]) * t, 2), round(p[1] + (q[1] - p[1]) * t, 2)])
        out = res
    return out


# Game regions: seed points cut the real park outline into areas (Voronoi cells).
REGIONS = [
    dict(key="seronera", name="Seronera Valley", seed=(34.84, -2.42), rank=0, biome="seronera", height=1.6,
         families=["plains-zebra", "masai-giraffe", "warthog", "vervet-monkey"], spawn=[(34.86, -2.39), (34.75, -2.36), (34.92, -2.47), (34.80, -2.31)],
         blurb="The heart of the park. A slow river lined with sausage trees, open grass and your first outpost."),
    dict(key="moru", name="Moru Kopjes", seed=(34.66, -2.70), rank=1, biome="kopjes", height=2.0,
         families=["lion", "rhino"], spawn=[(34.74, -2.64), (34.68, -2.70)],
         blurb="Great granite outcrops rising from the grass, with shade and hidden pools."),
    dict(key="south", name="Southern Plains & Ndutu", seed=(35.12, -2.84), rank=2, biome="plains", height=1.2,
         families=["blue-wildebeest", "cheetah", "spotted-hyena", "ostrich", "springbok"],
         spawn=[(35.10, -2.80), (35.22, -2.70), (35.02, -2.92), (35.18, -2.88), (35.30, -2.78)],
         blurb="A vast short-grass plain by Lake Ndutu, where the herds give birth in the rains."),
    dict(key="west", name="Western Corridor", seed=(34.22, -2.30), rank=3, biome="woodland", height=1.3,
         families=["hippopotamus", "elephant"], spawn=[(34.25, -2.12), (34.40, -2.30)],
         blurb="The Grumeti River winding through woodland towards Lake Victoria, with deep hippo pools."),
    dict(key="lobo", name="Lobo Valley", seed=(35.15, -2.04), rank=4, biome="hills", height=2.6,
         families=["elephant", "masai-giraffe", "lion"], spawn=[(35.17, -2.02), (35.10, -2.10), (35.24, -1.95)],
         blurb="Rolling hills and the great Lobo kopje in the north-east, cooler and greener."),
    dict(key="north", name="Northern Serengeti & Mara", seed=(34.85, -1.66), rank=5, biome="riverine", height=2.2,
         families=["blue-wildebeest", "plains-zebra"], spawn=[(34.88, -1.60), (34.96, -1.56)],
         blurb="Steep banks on the Mara River, where the herds make their crossing."),
]
RANKS = [("Trainee Ranger", 0), ("Ranger", 120), ("Senior Ranger", 300), ("Head Ranger", 520),
         ("Assistant Warden", 780), ("Park Warden", 1080), ("Chief Park Warden", 1450)]

park = ring(GEO["park"][0])
xs, zs = [p[0] for p in park], [p[1] for p in park]
box = [[min(xs) - 5, min(zs) - 5], [max(xs) + 5, min(zs) - 5], [max(xs) + 5, max(zs) + 5], [min(xs) - 5, max(zs) + 5]]
seeds = [km(*r["seed"]) for r in REGIONS]
regions = []
for i, r in enumerate(REGIONS):
    cell = box
    for j, b in enumerate(seeds):
        if i != j:
            cell = clip_half(cell, seeds[i], b)
    poly = park
    # clip the (concave) park outline by the (convex) cell, edge by edge
    for k in range(len(cell)):
        a, b = cell[k], cell[(k + 1) % len(cell)]
        nx, nz = b[1] - a[1], -(b[0] - a[0])
        cx, cz = sum(p[0] for p in cell) / len(cell), sum(p[1] for p in cell) / len(cell)
        if (cx - a[0]) * nx + (cz - a[1]) * nz > 0:
            nx, nz = -nx, -nz
        res = []
        for m in range(len(poly)):
            p, q = poly[m], poly[(m + 1) % len(poly)]
            sp = (p[0] - a[0]) * nx + (p[1] - a[1]) * nz
            sq = (q[0] - a[0]) * nx + (q[1] - a[1]) * nz
            if sp <= 0:
                res.append(p)
            if (sp <= 0) != (sq <= 0):
                t = sp / (sp - sq)
                res.append([round(p[0] + (q[0] - p[0]) * t, 2), round(p[1] + (q[1] - p[1]) * t, 2)])
        poly = res
    regions.append(dict(key=r["key"], name=r["name"], rank=r["rank"], biome=r["biome"], height=r["height"], blurb=r["blurb"],
                        families=r["families"], spawn=[km(*p) for p in r["spawn"]], poly=poly))

all_pts = park + ring(GEO["ncaa"][0])
bx0, bx1 = min(p[0] for p in all_pts) - 30, max(p[0] for p in all_pts) + 25
bz0, bz1 = min(p[1] for p in all_pts) - 25, max(p[1] for p in all_pts) + 20
out = {
    "units": "km", "origin": "Seronera (34.819E, 2.447S)", "board": [bx0, bz0, bx1, bz1],
    "attribution": GEO["attribution"],
    "park": park, "ncaa": ring(GEO["ncaa"][0]), "crater": ring(GEO["crater"][0], .2),
    "olduvai": [line(l, .25) for l in GEO["olduvai"]],
    "rivers": {k: [line(l) for l in v] for k, v in GEO["rivers"].items()},
    "victoria": clip_rect(ring(GEO["victoria"][0], .8), bx0, bz0, bx1, bz1),
    "lakes": {k: [km((v[0] + v[2]) / 2, (v[1] + v[3]) / 2), abs(v[2] - v[0]) * KX / 2, abs(v[3] - v[1]) * KZ / 2] for k, v in GEO["lakes"].items()},
    "landmarks": {k: km(*v) for k, v in GEO["points"].items()},
    "regions": regions,
    "ranks": [{"name": n, "xp": x} for n, x in RANKS],
}
(ROOT / "data").mkdir(exist_ok=True)
(ROOT / "data" / "map.json").write_text(json.dumps(out, separators=(",", ":")))
print("board", [round(v) for v in out["board"]], "park pts", len(park), "regions", [(r["key"], len(r["poly"])) for r in regions],
      "rivers", {k: sum(len(l) for l in v) for k, v in out["rivers"].items()}, "victoria", len(out["victoria"]),
      "kB", round((ROOT / "data" / "map.json").stat().st_size / 1024))

# ---- sprites at game size
from PIL import Image  # noqa: E402
assets = ROOT / "assets"
assets.mkdir(exist_ok=True)
for png in sorted((SER / "Animals" / "serengeti-animals-african").glob("*.png")):
    if png.stem in ("sheet", "before-after"):
        continue
    Image.open(png).convert("RGBA").resize((512, 512), Image.LANCZOS).save(assets / f"{png.stem}.png", optimize=True)
w = Image.open(SER / "Characters" / "serengeti-game-warden.png").convert("RGBA")
w.save(assets / "ranger.png", optimize=True)
print("sprites", len(list(assets.glob("*.png"))))
