"""Cut the crew wallpaper into animatable layers.

Run from Prototype/:  python3 tools/rig_crew.py

Reads  assets/wallpaper.jpg (852 x 1846, the ranger and five animals) and
       assets/splash.jpg    (the same art with the "Serengeti" title).
Writes assets/crew/plate.jpg        the wallpaper with the space behind each character filled in,
       assets/crew/<name>.webp      one transparent layer per character,
       assets/crew/title.webp       the title strip from the splash art,
       assets/crew/rig.json         where each layer sits and the point it moves around
       src/crew-data.js             the same, for the app to import.

Each character is cut with GrabCut from hand-placed hints (a sure core, a likely
outline, and the cores of the other characters marked as not-this-one). The bottom
of every layer fades out above the leaves, so the leaves stay in front and the
moving parts join the still picture where they barely move.
"""
import json
import os

import cv2
import numpy as np

W, H = 852, 1846
OUT = 'assets/crew'

# name: rough outline (polygon, image px), sure core (ellipse cx, cy, rx, ry),
#       pivot (the point it sways around), fade (y where the layer starts fading, y where it is gone)
CREW = {
    'elephant': dict(poly=[(0, 690), (150, 680), (240, 700), (330, 745), (392, 800), (400, 900), (380, 1030),
                           (330, 1105), (230, 1110), (120, 1075), (0, 1070)],
                     core=(240, 900, 120, 120), pivot=(250, 1080), fade=(1040, 1110)),
    'giraffe': dict(poly=[(335, 730), (400, 705), (470, 690), (470, 650), (530, 645), (540, 700), (575, 700),
                          (585, 670), (628, 680), (628, 780), (615, 860), (600, 960), (560, 1040), (470, 1060), (390, 1030),
                          (365, 950), (368, 820), (340, 790)],
                    core=(480, 900, 85, 110), pivot=(490, 1050), fade=(1000, 1060),
                    more=[(500, 690, 10, 25), (595, 715, 10, 25)]),
    'zebra': dict(poly=[(600, 760), (640, 700), (700, 700), (740, 690), (800, 690), (852, 740), (852, 1150), (760, 1160),
                        (650, 1120), (585, 1050), (575, 950), (590, 850)],
                  core=(715, 960, 95, 140), pivot=(720, 1150), fade=(1090, 1160),
                  more=[(632, 770, 10, 22)]),
    'ranger': dict(poly=[(185, 1205), (240, 1160), (300, 1090), (340, 1040), (420, 1012), (540, 1022), (580, 1045), (640, 1090), (695, 1140),
                         (640, 1190), (600, 1240), (575, 1330), (560, 1430), (450, 1480), (330, 1460), (290, 1400), (262, 1300),
                         (240, 1220)],
                   core=(430, 1300, 120, 120), pivot=(440, 1470), fade=(1420, 1490),
                   more=[(282, 1245, 16, 50), (575, 1250, 14, 55), (450, 1060, 100, 25), (230, 1185, 40, 12), (300, 1150, 30, 14)]),
    'lion': dict(poly=[(0, 1060), (100, 1040), (200, 1070), (238, 1140), (258, 1200), (275, 1290), (330, 1320),
                       (345, 1450), (300, 1540), (200, 1570), (0, 1570)],
                 core=(180, 1330, 110, 110), pivot=(170, 1540), fade=(1480, 1560)),
    'hippo': dict(poly=[(520, 1250), (560, 1180), (620, 1140), (760, 1110), (852, 1130), (852, 1530), (760, 1540),
                        (620, 1530), (535, 1470), (512, 1370)],
                  core=(690, 1340, 120, 120), pivot=(690, 1520), fade=(1470, 1540)),
}
ORDER = ['elephant', 'giraffe', 'zebra', 'ranger', 'lion', 'hippo']   # back to front


def ellipse_mask(shape, e, value=1):
    m = np.zeros(shape, np.uint8)
    cv2.ellipse(m, (e[0], e[1]), (e[2], e[3]), 0, 0, 360, value, -1)
    return m


def cut(img, name):
    c = CREW[name]
    mask = np.full((H, W), cv2.GC_BGD, np.uint8)
    rough = np.zeros((H, W), np.uint8)
    cv2.fillPoly(rough, [np.array(c['poly'], np.int32)], 1)
    near = cv2.dilate(rough, np.ones((41, 41), np.uint8))
    mask[near == 1] = cv2.GC_PR_BGD
    mask[rough == 1] = cv2.GC_PR_FGD
    # sky, acacias and leaves (teal and green) never belong to a character
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    sky = (hsv[..., 0] >= 55) & (hsv[..., 0] <= 100) & (hsv[..., 1] > 90)
    mask[sky] = cv2.GC_BGD
    for other, oc in CREW.items():
        if other != name:
            for e in [oc['core'], *oc.get('more', [])]:
                mask[ellipse_mask((H, W), e) == 1] = cv2.GC_BGD
    for e in [c['core'], *c.get('more', [])]:
        mask[ellipse_mask((H, W), e) == 1] = cv2.GC_FGD
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 1, 0).astype(np.uint8)
    # keep the piece joined to the core, fill holes (eyes, mouths), smooth the edge
    n, labels = cv2.connectedComponents(fg)
    keep = labels[c['core'][1], c['core'][0]]
    fg = (labels == keep).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    contours, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fg = np.zeros_like(fg)
    cv2.drawContours(fg, contours, -1, 1, -1)
    fg &= rough | cv2.dilate(rough, np.ones((9, 9), np.uint8))   # never wander far from the outline
    return fg


def main():
    os.makedirs(OUT, exist_ok=True)
    img = cv2.imread('assets/wallpaper.jpg')
    assert img.shape[:2] == (H, W), img.shape
    rig, hole = {'width': W, 'height': H, 'layers': []}, np.zeros((H, W), np.uint8)
    ys = np.arange(H, dtype=np.float32)[:, None]
    for name in ORDER:
        c = CREW[name]
        fg = cut(img, name)
        alpha = cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 1.1)
        f0, f1 = c['fade']
        ramp = np.clip((f1 - ys) / (f1 - f0), 0, 1)
        alpha = alpha * ramp
        # the plate is filled in only where the layer covers it fully, so the still picture matches exactly
        hole |= (cv2.dilate(fg, np.ones((7, 7), np.uint8)) & (ramp > .999).astype(np.uint8))
        x, y, w, h = cv2.boundingRect((alpha > .01).astype(np.uint8))
        rgba = np.dstack([img[y:y + h, x:x + w], (alpha[y:y + h, x:x + w] * 255).round().astype(np.uint8)])
        cv2.imwrite(f'{OUT}/{name}.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 90])
        px, py = c['pivot']
        rig['layers'].append({'name': name, 'x': x, 'y': y, 'w': w, 'h': h,
                              'ox': round((px - x) / w * 100, 2), 'oy': round((py - y) / h * 100, 2)})
        print(f'{name:9s} box {x},{y} {w}x{h}  area {int(fg.sum())}')
    plate = cv2.inpaint(img, hole * 255, 9, cv2.INPAINT_TELEA)
    cv2.imwrite(f'{OUT}/plate.jpg', plate, [cv2.IMWRITE_JPEG_QUALITY, 84])

    # the title strip from the splash art: whatever differs from the plain wallpaper sky
    splash = cv2.imread('assets/splash.jpg')
    if splash is not None and splash.shape[:2] == (H, W):
        y0, y1 = 330, 580
        diff = np.abs(splash[y0:y1].astype(np.int16) - img[y0:y1].astype(np.int16)).sum(2).astype(np.float32)
        a = np.clip((diff - 12) / 60, 0, 1)
        a = cv2.GaussianBlur(cv2.dilate(a, np.ones((5, 5), np.uint8)), (0, 0), 1.5)
        x, y, w, h = cv2.boundingRect((a > .02).astype(np.uint8))
        rgba = np.dstack([splash[y0 + y:y0 + y + h, x:x + w], (a[y:y + h, x:x + w] * 255).astype(np.uint8)])
        cv2.imwrite(f'{OUT}/title.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 92])
        rig['title'] = {'x': x, 'y': y0 + y, 'w': w, 'h': h}
    with open(f'{OUT}/rig.json', 'w') as fh:
        json.dump(rig, fh, indent=1)
    with open('src/crew-data.js', 'w') as fh:
        fh.write('// Made by tools/rig_crew.py from assets/wallpaper.jpg. Do not edit by hand.\n')
        fh.write(f'export const RIG = {json.dumps(rig)};\n')


if __name__ == '__main__':
    main()
