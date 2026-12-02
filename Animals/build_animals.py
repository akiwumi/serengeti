"""Generates flat, outline-free Serengeti animal illustrations that match
the style of animals.png (front-facing heads, side-on bodies, two-tone legs,
dot eyes with a white catchlight). Run: python3 build_animals.py"""
from pathlib import Path

OUT = Path(__file__).parent
GROUND = 600          # local ground line inside each 600x640 cell
EYE = "#2B2523"


def eye(x, y, r=11):
    return (f'<circle cx="{x}" cy="{y}" r="{r}" fill="{EYE}"/>'
            f'<circle cx="{x + r * .38}" cy="{y - r * .38}" r="{r * .36}" fill="#fff"/>')


def leg(x, top, w, color, foot=None):
    foot = foot or color
    h = GROUND - top
    return (f'<rect x="{x}" y="{top}" width="{w}" height="{h - 6}" rx="{min(w / 2, 8)}" fill="{color}"/>'
            f'<rect x="{x - 12}" y="{GROUND - 20}" width="{w + 12}" height="20" rx="10" fill="{foot}"/>')


def mirror(cx, svg):
    """Draw svg as-is and again mirrored about x=cx."""
    return f'{svg}<g transform="translate({2 * cx},0) scale(-1,1)">{svg}</g>'


def tail(d, color, width, tuft_xy, tuft_color, tuft_r=(9, 16), angle=20):
    tx, ty = tuft_xy
    return (f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round"/>'
            f'<ellipse cx="{tx}" cy="{ty}" rx="{tuft_r[0]}" ry="{tuft_r[1]}" '
            f'transform="rotate({angle} {tx} {ty})" fill="{tuft_color}"/>')


# ---------------------------------------------------------------- giraffe
def giraffe():
    base, far, patch, dark, light = "#E7BA6E", "#CFA058", "#B9793F", "#8A5530", "#F4D9A4"
    body = "M220 260 C265 228 425 246 462 282 C484 304 474 352 440 362 L238 362 C208 350 204 290 220 260 Z"
    neck = "M222 300 L166 116 C170 96 204 92 212 104 L292 272 Z"
    return f'''
<defs>
  <pattern id="gPatch" width="44" height="76" patternUnits="userSpaceOnUse">
    <rect x="3" y="3" width="38" height="32" rx="9" fill="{patch}"/>
    <rect x="25" y="41" width="38" height="32" rx="9" fill="{patch}"/>
    <rect x="-19" y="41" width="38" height="32" rx="9" fill="{patch}"/>
  </pattern>
</defs>
{leg(218, 330, 24, far, dark)}{leg(384, 330, 24, far, dark)}
{tail("M462 300 C480 330 482 380 478 418", far, 6, (478, 428), dark)}
<path d="{neck}" fill="{base}"/><path d="{body}" fill="{base}"/>
<path d="{neck}" fill="url(#gPatch)"/><path d="{body}" fill="url(#gPatch)"/>
<path d="M211 112 L284 262" stroke="{dark}" stroke-width="11" stroke-linecap="round"/>
{leg(250, 340, 27, base, dark)}{leg(416, 340, 27, base, dark)}
{mirror(185, f'<rect x="166" y="24" width="8" height="34" rx="4" fill="{dark}"/><circle cx="170" cy="26" r="8" fill="{dark}"/>'
             f'<ellipse cx="146" cy="70" rx="20" ry="9" transform="rotate(-18 146 70)" fill="{base}"/>'
             f'<ellipse cx="148" cy="70" rx="12" ry="5" transform="rotate(-18 148 70)" fill="{far}"/>')}
<ellipse cx="185" cy="84" rx="33" ry="40" fill="{base}"/>
<ellipse cx="185" cy="116" rx="27" ry="21" fill="{light}"/>
{eye(172, 80, 9)}{eye(198, 80, 9)}
<circle cx="177" cy="118" r="3.5" fill="{dark}"/><circle cx="193" cy="118" r="3.5" fill="{dark}"/>
'''


# ---------------------------------------------------------------- zebra
def zebra():
    base, far, ink, grey = "#F3F3F1", "#D6D6DA", "#2E2E33", "#6A6A72"
    body = "M200 332 C222 290 400 285 450 310 C486 330 486 410 450 432 L230 432 C195 420 185 362 200 332 Z"
    neck = "M200 352 L162 240 C174 214 232 214 250 240 L282 332 Z"
    stripes = "".join(f'<path d="M{x} 280 Q{x + 14} 360 {x - 4} 440" stroke="{ink}" stroke-width="12" fill="none"/>'
                      for x in range(262, 490, 30))
    nstripes = "".join(f'<path d="M150 {y} L300 {y + 26}" stroke="{ink}" stroke-width="11"/>'
                       for y in range(262, 330, 24))
    legstripes = "".join(f'<rect x="0" y="{y}" width="600" height="9" fill="{ink}"/>' for y in range(450, 560, 24))
    return f'''
<defs>
  <clipPath id="zBody"><path d="{body}"/></clipPath>
  <clipPath id="zNeck"><path d="{neck}"/></clipPath>
  <clipPath id="zLegs"><rect x="226" y="400" width="34" height="180"/><rect x="400" y="400" width="34" height="180"/>
    <rect x="258" y="400" width="36" height="180"/><rect x="432" y="400" width="36" height="180"/></clipPath>
</defs>
<g>{leg(230, 410, 26, far, ink)}{leg(405, 410, 26, far, ink)}</g>
{tail("M478 352 C496 380 502 420 500 452", far, 6, (500, 462), ink)}
<path d="{neck}" fill="{base}"/><path d="{body}" fill="{base}"/>
<g clip-path="url(#zBody)">{stripes}</g>
<g clip-path="url(#zNeck)">{nstripes}</g>
<path d="M214 206 L276 322" stroke="{ink}" stroke-width="15" stroke-linecap="round"/>
{leg(262, 416, 28, base, ink)}{leg(438, 416, 28, base, ink)}
<g clip-path="url(#zLegs)" opacity=".92">{legstripes}</g>
{mirror(185, f'<ellipse cx="152" cy="164" rx="11" ry="25" transform="rotate(-28 152 164)" fill="{base}"/>'
             f'<ellipse cx="153" cy="166" rx="5" ry="15" transform="rotate(-28 153 166)" fill="{grey}"/>')}
<ellipse cx="185" cy="212" rx="38" ry="50" fill="{base}"/>
<path d="M160 180 Q185 172 210 180 M156 196 Q185 188 214 196" stroke="{ink}" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M185 170 L185 160" stroke="{ink}" stroke-width="12" stroke-linecap="round"/>
<ellipse cx="185" cy="252" rx="30" ry="24" fill="#3A3A40"/>
{eye(170, 214, 10)}{eye(200, 214, 10)}
<ellipse cx="175" cy="254" rx="4" ry="5" fill="{grey}"/><ellipse cx="195" cy="254" rx="4" ry="5" fill="{grey}"/>
'''


# ---------------------------------------------------------------- hippo
def hippo():
    base, far, muzzle, dark = "#958EA6", "#7B7590", "#C3A8B8", "#4C4659"
    body = "M170 380 C170 300 300 280 420 300 C492 314 502 420 472 482 L200 490 C170 472 165 420 170 380 Z"
    return f'''
{leg(215, 455, 44, far)}{leg(400, 455, 44, far)}
{tail("M486 392 C496 400 502 408 504 418", far, 5, (505, 424), dark, (5, 9), 10)}
<path d="{body}" fill="{base}"/>
<path d="M230 470 C300 488 400 486 470 470 L468 486 L210 492 Z" fill="#A79FB6"/>
{leg(255, 465, 44, base)}{leg(440, 465, 44, base)}
{mirror(175, f'<ellipse cx="118" cy="304" rx="12" ry="8" transform="rotate(-30 118 304)" fill="{far}"/>'
             f'<circle cx="142" cy="318" r="20" fill="{base}"/>')}
<ellipse cx="175" cy="362" rx="72" ry="56" fill="{base}"/>
<rect x="92" y="378" width="166" height="98" rx="46" fill="{muzzle}"/>
{eye(142, 318, 10)}{eye(208, 318, 10)}
<ellipse cx="146" cy="400" rx="10" ry="6" fill="{dark}"/><ellipse cx="204" cy="400" rx="10" ry="6" fill="{dark}"/>
<path d="M150 440 Q175 456 200 440" stroke="{dark}" stroke-width="5" fill="none" stroke-linecap="round"/>
<rect x="128" y="452" width="11" height="18" rx="5" fill="#F7F5F2"/><rect x="211" y="452" width="11" height="18" rx="5" fill="#F7F5F2"/>
'''


# ---------------------------------------------------------------- cheetah
def cheetah():
    base, far, spot, light, ink = "#E9BB6C", "#D2A256", "#3A2E28", "#F7E6C3", "#2A211D"
    body = "M200 350 C240 318 420 320 470 345 C496 360 490 410 465 420 C400 432 280 440 220 425 C190 410 185 370 200 350 Z"
    return f'''
<defs>
  <pattern id="cSpot" width="30" height="28" patternUnits="userSpaceOnUse">
    <circle cx="8" cy="8" r="5" fill="{spot}"/><circle cx="23" cy="22" r="4.5" fill="{spot}"/>
  </pattern>
</defs>
{leg(230, 400, 20, far)}{leg(425, 400, 20, far)}
<path d="M478 362 C536 376 548 470 520 520" fill="none" stroke="{base}" stroke-width="12" stroke-linecap="round"/>
<path d="M478 362 C536 376 548 470 520 520" fill="none" stroke="{spot}" stroke-width="12" stroke-dasharray="7 13" stroke-dashoffset="-60"/>
<circle cx="520" cy="522" r="8" fill="#FBF6EC"/>
<path d="{body}" fill="{base}"/><path d="{body}" fill="url(#cSpot)"/>
<path d="M240 420 C320 432 400 428 462 418 L460 424 C400 434 300 440 236 428 Z" fill="{light}"/>
{leg(258, 404, 21, base)}{leg(452, 404, 21, base)}
<rect x="256" y="420" width="24" height="150" fill="url(#cSpot)" opacity=".85"/>
<rect x="450" y="420" width="24" height="150" fill="url(#cSpot)" opacity=".85"/>
{mirror(200, f'<circle cx="160" cy="264" r="15" fill="{ink}"/><circle cx="162" cy="266" r="8" fill="{base}"/>')}
<circle cx="200" cy="310" r="56" fill="{base}"/>
<ellipse cx="200" cy="338" rx="32" ry="24" fill="{light}"/>
{mirror(200, f'<path d="M181 312 Q172 330 180 350" stroke="{ink}" stroke-width="5" fill="none" stroke-linecap="round"/>')}
{eye(182, 302)}{eye(218, 302)}
<path d="M190 326 L210 326 Q200 342 190 326 Z" fill="{ink}" stroke="{ink}" stroke-width="4" stroke-linejoin="round"/>
<path d="M190 348 Q200 354 210 348" stroke="{ink}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<circle cx="168" cy="282" r="3.5" fill="{spot}"/><circle cx="232" cy="282" r="3.5" fill="{spot}"/><circle cx="200" cy="270" r="3.5" fill="{spot}"/>
'''


# ---------------------------------------------------------------- wildebeest
def wildebeest():
    base, far, face, ink, horn = "#727280", "#5B5B68", "#61616E", "#2E2C33", "#A39C90"
    body = "M200 320 C240 280 330 290 420 320 C470 336 480 400 455 420 L230 425 C195 410 185 350 200 320 Z"
    return f'''
<defs><clipPath id="wBody"><path d="{body}"/></clipPath></defs>
{leg(232, 400, 24, far, ink)}{leg(410, 400, 24, far, ink)}
{tail("M462 342 C478 380 486 420 488 450", ink, 6, (489, 470), ink, (8, 24), 5)}
<path d="{body}" fill="{base}"/>
<g clip-path="url(#wBody)" stroke="{far}" stroke-width="7">
  <path d="M262 290 L256 360"/><path d="M286 290 L280 360"/><path d="M310 292 L304 360"/><path d="M334 298 L328 362"/>
</g>
<path d="M224 286 C258 274 296 280 326 296" stroke="{ink}" stroke-width="15" fill="none" stroke-linecap="round"/>
{leg(262, 404, 26, base, ink)}{leg(440, 404, 26, base, ink)}
{mirror(182, f'<path d="M164 266 C120 266 104 246 116 214 C122 236 140 248 168 250 Z" fill="{horn}"/>'
             f'<ellipse cx="140" cy="282" rx="20" ry="8" transform="rotate(-14 140 282)" fill="{face}"/>'
             f'<ellipse cx="142" cy="282" rx="11" ry="4" transform="rotate(-14 142 282)" fill="{ink}"/>')}
<rect x="150" y="248" width="64" height="112" rx="30" fill="{face}"/>
<path d="M160 362 L204 362 Q196 398 182 412 Q168 398 160 362 Z" fill="{ink}"/>
<ellipse cx="182" cy="352" rx="36" ry="22" fill="#3C3A45"/>
<rect x="164" y="246" width="36" height="16" rx="8" fill="{ink}"/>
{eye(168, 288)}{eye(196, 288)}
<ellipse cx="172" cy="352" rx="4" ry="5" fill="{ink}"/><ellipse cx="192" cy="352" rx="4" ry="5" fill="{ink}"/>
'''


# ---------------------------------------------------------------- buffalo
def buffalo():
    base, far, face, horn, ink = "#433E40", "#2F2B2D", "#4E4849", "#958D82", "#1B1819"
    body = "M180 330 C220 290 380 290 450 320 C496 340 496 420 466 440 L210 450 C175 430 170 370 180 330 Z"
    return f'''
{leg(215, 420, 32, far)}{leg(410, 420, 32, far)}
{tail("M482 360 C496 392 502 430 504 458", far, 6, (505, 470), ink)}
<path d="{body}" fill="{base}"/>
{leg(250, 426, 32, base)}{leg(445, 426, 32, base)}
{mirror(185, f'<ellipse cx="124" cy="326" rx="24" ry="11" transform="rotate(18 124 326)" fill="{face}"/>'
             f'<ellipse cx="126" cy="326" rx="14" ry="5" transform="rotate(18 126 326)" fill="#7A7073"/>'
             f'<path d="M185 286 C140 280 104 296 98 330 C95 346 86 352 76 346 C78 300 118 264 185 270 Z" fill="{horn}"/>')}
<path d="M150 300 L220 300 C236 330 226 392 206 412 L164 412 C144 392 134 330 150 300 Z" fill="{face}"/>
<rect x="148" y="268" width="74" height="30" rx="15" fill="{horn}"/>
<ellipse cx="185" cy="402" rx="31" ry="21" fill="#5E5759"/>
{eye(170, 342)}{eye(200, 342)}
<ellipse cx="176" cy="404" rx="4" ry="5" fill="{ink}"/><ellipse cx="194" cy="404" rx="4" ry="5" fill="{ink}"/>
'''


# ---------------------------------------------------------------- warthog
def warthog():
    base, far, face, mane, snout, tusk = "#A08371", "#866A59", "#937764", "#5B4636", "#C49A8A", "#F7F3EC"
    body = "M200 410 C230 370 380 370 430 395 C460 410 460 470 435 485 L225 490 C195 480 190 430 200 410 Z"
    return f'''
{leg(230, 470, 20, far, "#5E4A3E")}{leg(400, 470, 20, far, "#5E4A3E")}
<path d="{body}" fill="{base}"/>
{tail("M444 412 C454 384 462 356 468 334", far, 5, (469, 326), mane, (6, 12), 18)}
<path d="M225 390 C280 368 360 370 412 386" stroke="{mane}" stroke-width="11" fill="none" stroke-linecap="round"/>
{leg(255, 474, 21, base, "#5E4A3E")}{leg(425, 474, 21, base, "#5E4A3E")}
{mirror(190, f'<path d="M148 372 L130 336 L176 360 Z" fill="{face}" stroke="{face}" stroke-width="6" stroke-linejoin="round"/>'
             f'<path d="M152 366 L140 346 L168 360 Z" fill="{mane}"/>'
             f'<circle cx="143" cy="424" r="10" fill="{face}"/>'
             '')}
<rect x="140" y="360" width="100" height="110" rx="42" fill="{face}"/>
<path d="M174 360 Q190 340 206 360" fill="{mane}"/>
{mirror(190, f'<path d="M170 462 C142 458 132 432 140 410 C148 432 160 444 176 448 Z" fill="{tusk}"/>')}
<ellipse cx="190" cy="464" rx="29" ry="18" fill="{snout}"/>
{eye(173, 402)}{eye(207, 402)}
<ellipse cx="180" cy="464" rx="4" ry="6" fill="#6E4E44"/><ellipse cx="200" cy="464" rx="4" ry="6" fill="#6E4E44"/>
'''


# ---------------------------------------------------------------- hyena
def hyena():
    base, far, spot, muzzle, ink = "#CDB088", "#B2966E", "#6B5640", "#4A3C2E", "#2A211D"
    body = "M200 330 C240 300 330 305 400 340 C450 360 460 410 440 430 L230 430 C195 415 185 360 200 330 Z"
    return f'''
<defs>
  <pattern id="hSpot" width="32" height="30" patternUnits="userSpaceOnUse">
    <circle cx="9" cy="9" r="7" fill="{spot}"/><circle cx="25" cy="24" r="6" fill="{spot}"/>
  </pattern>
</defs>
{leg(230, 400, 24, far, muzzle)}{leg(398, 412, 23, far, muzzle)}
{tail("M446 372 C458 392 466 412 470 430", muzzle, 13, (470, 436), ink, (8, 12), 15)}
<path d="{body}" fill="{base}"/><path d="{body}" fill="url(#hSpot)" opacity=".75"/>
<path d="M214 312 C260 296 320 304 360 322" stroke="{muzzle}" stroke-width="12" fill="none" stroke-linecap="round"/>
{leg(262, 404, 25, base, muzzle)}{leg(424, 416, 24, base, muzzle)}
{mirror(195, f'<circle cx="152" cy="252" r="21" fill="{base}"/><circle cx="154" cy="254" r="12" fill="{muzzle}"/>')}
<circle cx="195" cy="300" r="50" fill="{base}"/>
<path d="M183 252 Q195 244 207 252 L203 272 Q195 268 187 272 Z" fill="{muzzle}"/>
<ellipse cx="195" cy="330" rx="25" ry="21" fill="{muzzle}"/>
{eye(178, 294)}{eye(212, 294)}
<ellipse cx="195" cy="322" rx="10" ry="7" fill="{ink}"/>
<path d="M186 340 Q195 346 204 340" stroke="#C9A97C" stroke-width="3" fill="none" stroke-linecap="round"/>
'''


ANIMALS = [("giraffe", giraffe), ("zebra", zebra), ("cheetah", cheetah), ("wildebeest", wildebeest),
           ("hippo", hippo), ("cape-buffalo", buffalo), ("warthog", warthog), ("hyena", hyena)]


def svg(w, h, inner):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f'<rect width="{w}" height="{h}" fill="#fff"/>{inner}</svg>\n')


def main():
    single = OUT / "serengeti"
    single.mkdir(exist_ok=True)
    cells = []
    for i, (name, fn) in enumerate(ANIMALS):
        art = fn()
        (single / f"{name}.svg").write_text(svg(600, 640, art))
        col, row = i % 4, i // 4
        cells.append(f'<g transform="translate({60 + col * 570},{40 + row * 620})">{art}</g>')
    (OUT / "serengeti-animals.svg").write_text(svg(2400, 1360, "".join(cells)))


if __name__ == "__main__":
    main()
