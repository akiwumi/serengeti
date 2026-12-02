"""Capture screenshots of the prototype with headless Chrome (server must be running).
Run from Prototype/: python3 tools/shots.py"""
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT = Path(__file__).resolve().parents[2] / "Screenshots"
ME = "avatar=male&name=Juma&hidehint&shot"
SHOTS = [
    ("01-map-overview", f"?{ME}&dist=300&pitch=.8&time=day&weather=clear", (1600, 1000)),
    ("02-map-tilted-3d", f"?{ME}&dist=170&pitch=.42&az=.6&time=golden&weather=cloudy", (1600, 1000)),
    *[(f"03-map-closeup-{k}", f"?{ME}&focus={k}&dist=58&pitch=.55&az=.3&time=day&weather=clear", (1600, 1000)) for k in ["seronera", "moru", "south", "west", "lobo", "north"]],
    ("04-region-seronera-golden", f"?{ME}&scene=seronera&time=golden&weather=clear", (1600, 1000)),
    ("04-region-moru-day", f"?{ME}&scene=moru&time=day&weather=clear", (1600, 1000)),
    ("04-region-south-dust", f"?{ME}&scene=south&time=day&weather=dust", (1600, 1000)),
    ("04-region-west-rain", f"?{ME}&scene=west&time=day&weather=rain", (1600, 1000)),
    ("04-region-lobo-mist", f"?{ME}&scene=lobo&time=dawn&weather=mist", (1600, 1000)),
    ("04-region-north-storm-night", f"?{ME}&scene=north&time=night&weather=storm", (1600, 1000)),
    ("05-timer", f"?{ME}&panel=timer&time=day", (1600, 1000)),
    ("06-planner", f"?{ME}&panel=planner&demo&time=day", (1600, 1000)),
    ("07-stats", f"?{ME}&panel=stats&demo&time=day", (1600, 1000)),
    ("08-badges", f"?{ME}&panel=badges&demo&time=day", (1600, 1000)),
    ("09-settings", f"?{ME}&panel=settings&time=day", (1600, 1000)),
    ("10-friend-chat", f"?{ME}&chat=Amani&dist=120&time=day", (1600, 1000)),
    ("11-choose-ranger", "?hidehint&shot&time=day", (1600, 1000)),
    ("12-phone-region", f"?{ME}&scene=seronera&time=golden", (430, 932)),
]


def shoot(item):
    name, q, (w, h) = item
    if (OUT / (name + '.png')).exists() and '--force' not in __import__('sys').argv:
        return name + ' (kept)'
    subprocess.run([CHROME, "--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars",
                    f"--user-data-dir=/tmp/serengeti-shot-{name}", f"--window-size={w},{h}", "--virtual-time-budget=30000",
                    f"--screenshot={OUT / (name + '.png')}", f"http://localhost:5174/{q}"], capture_output=True, timeout=420)
    return name


OUT.mkdir(exist_ok=True)
with ThreadPoolExecutor(1) as ex:
    for n in ex.map(shoot, SHOTS):
        print("shot", n, flush=True)
