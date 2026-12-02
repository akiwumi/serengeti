"""Builds the Serengeti photo-booth app icon (SVG). Run: python3 build_icon.py"""
import math, os

OUT = os.path.join(os.path.dirname(__file__), '..', 'serengeti-icon.svg')
INK = '#2A1C16'

def laugh_eyes(dx, y, w=26, sw=11, col=INK):
    return ''.join(f'<path d="M{x-w} {y+8} Q{x} {y-20} {x+w} {y+8}" fill="none" stroke="{col}" stroke-width="{sw}" stroke-linecap="round"/>' for x in (-dx, dx))

def dot_eyes(dx, y, r=15):
    s = ''
    for x in (-dx, dx):
        s += f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}"/><circle cx="{x+r*0.35}" cy="{y-r*0.4}" r="{r*0.38}" fill="#fff"/>'
    return s

def open_mouth(y, w, h, teeth=True, tongue='#E0726E', col='#4A1F1F'):
    s = f'<path d="M{-w} {y} Q0 {y+8} {w} {y} Q{w*0.85} {y+h} 0 {y+h} Q{-w*0.85} {y+h} {-w} {y} Z" fill="{col}"/>'
    s += f'<clipPath id="m{y}{w}"><path d="M{-w} {y} Q0 {y+8} {w} {y} Q{w*0.85} {y+h} 0 {y+h} Q{-w*0.85} {y+h} {-w} {y} Z"/></clipPath>'
    s += f'<g clip-path="url(#m{y}{w})">'
    if teeth:
        s += f'<rect x="{-w}" y="{y-4}" width="{2*w}" height="{h*0.22+4}" fill="#FFF8EE"/>'
    s += f'<ellipse cx="0" cy="{y+h}" rx="{w*0.6}" ry="{h*0.42}" fill="{tongue}"/></g>'
    return s

def cheeks(dx, y, r=20, col='#E0866E', op=0.45):
    return ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*0.7}" fill="{col}" opacity="{op}"/>' for x in (-dx, dx))

def g(x, y, body, rot=0, sc=1):
    return f'<g transform="translate({x} {y}) rotate({rot}) scale({sc})">{body}</g>\n'

# ---------- characters (each drawn around its own face centre) ----------

def giraffe():
    s = '<rect x="-48" y="60" width="96" height="900" rx="40" fill="#E2AE5C"/>'
    for (px, py) in [(24, 300), (-26, 400)]:
        s += f'<rect x="{px-26}" y="{py-24}" width="52" height="46" rx="14" fill="#BF7A3E"/>'
    for x in (-34, 34):
        s += f'<rect x="{x-9}" y="-170" width="18" height="80" rx="9" fill="#9A6234"/><circle cx="{x}" cy="-172" r="17" fill="#7E4B26"/>'
    for x, r in ((-1, -30), (1, 30)):
        s += f'<ellipse cx="{x*95}" cy="-62" rx="52" ry="22" transform="rotate({r} {x*95} -62)" fill="#E8B866"/>'
        s += f'<ellipse cx="{x*98}" cy="-62" rx="30" ry="11" transform="rotate({r} {x*98} -62)" fill="#C98E4E"/>'
    s += '<ellipse cx="0" cy="-10" rx="92" ry="112" fill="url(#gGir)"/>'
    s += '<path d="M-60 -70 q20 -24 44 -8 q6 22 -16 34 q-26 4 -28 -26z" fill="#C98444" opacity="0.8"/>'
    s += '<path d="M40 -80 q26 -6 34 18 q-6 22 -30 18 q-16 -14 -4 -36z" fill="#C98444" opacity="0.8"/>'
    s += '<ellipse cx="0" cy="62" rx="78" ry="56" fill="#F4DAA8"/>'
    s += '<ellipse cx="-22" cy="40" rx="8" ry="5" fill="#9A6234"/><ellipse cx="22" cy="40" rx="8" ry="5" fill="#9A6234"/>'
    s += dot_eyes(40, -22, 15) + cheeks(66, 12, 16)
    s += open_mouth(70, 46, 46)
    return s

def trunk(c, w0, w1, col):
    """A tapering filled tube along one cubic bezier."""
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = c
    L, R = [], []
    N = 40
    for i in range(N + 1):
        t = i / N; u = 1 - t
        x = u**3*x0 + 3*u*u*t*x1 + 3*u*t*t*x2 + t**3*x3
        y = u**3*y0 + 3*u*u*t*y1 + 3*u*t*t*y2 + t**3*y3
        dx = 3*u*u*(x1-x0) + 6*u*t*(x2-x1) + 3*t*t*(x3-x2)
        dy = 3*u*u*(y1-y0) + 6*u*t*(y2-y1) + 3*t*t*(y3-y2)
        n = math.hypot(dx, dy) or 1
        w = (w0 + (w1 - w0) * t) / 2
        L.append((x - dy/n*w, y + dx/n*w)); R.append((x + dy/n*w, y - dx/n*w))
    pts = L + R[::-1]
    d = 'M' + ' L'.join(f'{px:.1f} {py:.1f}' for px, py in pts) + 'Z'
    s = f'<path d="{d}" fill="{col}"/>'
    for t in (0.35, 0.5, 0.65):
        u = 1 - t
        x = u**3*x0 + 3*u*u*t*x1 + 3*u*t*t*x2 + t**3*x3
        y = u**3*y0 + 3*u*u*t*y1 + 3*u*t*t*y2 + t**3*y3
        s += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9" fill="none" stroke="#857E8A" stroke-width="4" stroke-dasharray="14 40"/>'
    return s

def elephant():
    s = ''
    for x in (-1, 1):
        s += f'<ellipse cx="{x*118}" cy="-6" rx="96" ry="118" fill="#8E8792"/>'
        s += f'<ellipse cx="{x*124}" cy="0" rx="66" ry="88" fill="#C79A9C"/>'
    s += '<ellipse cx="0" cy="-10" rx="100" ry="110" fill="url(#gEle)"/>'
    s += '<path d="M48 70 q22 8 30 34 q-26 0 -38 -18z" fill="#FFF6E6"/>'
    s += '<g transform="translate(40 0)">' + open_mouth(76, 30, 36, teeth=False) + '</g>'
    s += trunk([(0, 30), (0, 150), (-150, 150), (-160, -30)], 54, 24, '#A59FAA')
    s += '<ellipse cx="-160" cy="-30" rx="13" ry="8" transform="rotate(95 -160 -30)" fill="#6E6774"/>'
    s += laugh_eyes(42, -30, 22, 10) + cheeks(60, 2, 16)
    return s

def zebra():
    s = ''
    for x in (-1, 1):
        s += f'<ellipse cx="{x*56}" cy="-130" rx="26" ry="52" transform="rotate({x*24} {x*56} -130)" fill="#F4F2EE"/>'
        s += f'<ellipse cx="{x*58}" cy="-138" rx="12" ry="30" transform="rotate({x*24} {x*58} -138)" fill="#3A3438"/>'
    s += '<path d="M-30 -150 Q0 -205 30 -150 L22 -100 L-22 -100Z" fill="#2E2A2E"/>'
    s += '<clipPath id="zc"><ellipse cx="0" cy="0" rx="88" ry="130"/></clipPath>'
    s += '<ellipse cx="0" cy="0" rx="88" ry="130" fill="#F6F4F0"/><g clip-path="url(#zc)" fill="none" stroke="#2E2A2E" stroke-width="16" stroke-linecap="round">'
    for i, y in enumerate((-110, -78, -46)):
        s += f'<path d="M-60 {y} Q0 {y+26} 60 {y}"/>'
    for x in (-1, 1):
        for y in (-10, 22):
            s += f'<path d="M{x*100} {y} Q{x*70} {y-6} {x*58} {y+22}"/>'
    s += '</g>'
    s += '<ellipse cx="0" cy="88" rx="78" ry="62" fill="#2E2A2E"/>'
    s += '<ellipse cx="-26" cy="62" rx="10" ry="7" fill="#5A5258"/><ellipse cx="26" cy="62" rx="10" ry="7" fill="#5A5258"/>'
    s += dot_eyes(42, -14, 15)
    s += open_mouth(92, 50, 46, col='#5E2222')
    return s

def hippo():
    s = ''
    for x in (-1, 1):
        s += f'<ellipse cx="{x*78}" cy="-112" rx="24" ry="20" fill="#7E6E88"/><ellipse cx="{x*78}" cy="-110" rx="12" ry="10" fill="#C9A3B6"/>'
    s += '<ellipse cx="0" cy="-30" rx="130" ry="100" fill="url(#gHip)"/>'
    for x in (-1, 1):
        s += f'<circle cx="{x*48}" cy="-96" r="34" fill="#9C8AA6"/>'
    s += dot_eyes(48, -96, 15)
    s += '<ellipse cx="0" cy="56" rx="160" ry="102" fill="#C6A8BC"/>'
    s += '<ellipse cx="-50" cy="10" rx="14" ry="9" fill="#8E6F84"/><ellipse cx="50" cy="10" rx="14" ry="9" fill="#8E6F84"/>'
    s += open_mouth(48, 96, 86, teeth=False, col='#6A2A36')
    s += '<path d="M-70 52 l14 34 l12 -32z M70 52 l-14 34 l-12 -32z" fill="#FFF6E6"/>'
    s += cheeks(118, 40, 20)
    return s

def lion():
    n = 18; pts = []
    for i in range(n*2):
        a = math.pi*2*i/(n*2)
        r = 178 if i % 2 == 0 else 138
        pts.append(f'{r*math.cos(a):.1f},{r*math.sin(a):.1f}')
    s = f'<polygon points="{" ".join(pts)}" fill="#9A4A24" stroke="#9A4A24" stroke-width="30" stroke-linejoin="round"/>'
    pts2 = []
    for i in range(n*2):
        a = math.pi*2*i/(n*2) + math.pi/(n*2)
        r = 150 if i % 2 == 0 else 120
        pts2.append(f'{r*math.cos(a):.1f},{r*math.sin(a):.1f}')
    s += f'<polygon points="{" ".join(pts2)}" fill="#B9622E" stroke="#B9622E" stroke-width="22" stroke-linejoin="round"/>'
    for x in (-1, 1):
        s += f'<circle cx="{x*78}" cy="-82" r="32" fill="#E2A24E"/><circle cx="{x*78}" cy="-80" r="17" fill="#B8703A"/>'
    s += '<ellipse cx="0" cy="0" rx="112" ry="106" fill="url(#gLio)"/>'
    s += '<ellipse cx="-30" cy="38" rx="42" ry="32" fill="#F6DDB0"/><ellipse cx="30" cy="38" rx="42" ry="32" fill="#F6DDB0"/>'
    s += '<path d="M-22 12 Q0 4 22 12 Q12 32 0 34 Q-12 32 -22 12Z" fill="#6B3A2A"/>'
    s += laugh_eyes(44, -22, 24, 11) + cheeks(70, 20, 18)
    s += open_mouth(62, 46, 52)
    return s

def ranger():
    # shirt
    s = '<path d="M-170 160 Q-160 112 -86 104 L86 104 Q160 112 170 160 L190 600 L-190 600Z" fill="#D8C291"/>'
    s += '<path d="M-60 104 L0 170 L60 104 L40 96 L-40 96Z" fill="#7A4A30"/>'
    s += '<path d="M-92 100 L-10 168 L-40 196 L-110 120Z M92 100 L10 168 L40 196 L110 120Z" fill="#E6D3A6"/>'
    s += '<rect x="-130" y="230" width="70" height="20" rx="6" fill="#C4AC78"/><rect x="60" y="230" width="70" height="20" rx="6" fill="#C4AC78"/>'
    s += '<rect x="-34" y="70" width="68" height="44" fill="#7A4A30"/>'
    # hair behind
    for (hx, hy, hr) in [(-104, -30, 40), (-112, 14, 36), (-98, 56, 30), (104, -30, 40), (112, 14, 36), (98, 56, 30), (-76, -74, 40), (76, -74, 40)]:
        s += f'<circle cx="{hx}" cy="{hy}" r="{hr}" fill="#2B1D16"/>'
    s += '<ellipse cx="-100" cy="18" rx="18" ry="24" fill="#7E4E33"/><ellipse cx="100" cy="18" rx="18" ry="24" fill="#7E4E33"/>'
    s += '<ellipse cx="0" cy="0" rx="98" ry="112" fill="url(#gSkin)"/>'
    # hat
    s += '<g transform="rotate(-6)">'
    s += '<ellipse cx="0" cy="-86" rx="178" ry="42" fill="#A39A62"/>'
    s += '<path d="M-92 -86 Q-96 -190 0 -196 Q96 -190 92 -86Z" fill="url(#gHat)"/>'
    s += '<path d="M-94 -110 Q0 -124 94 -110 L93 -88 Q0 -100 -93 -88Z" fill="#6E683F"/>'
    s += '</g>'
    s += '<path d="M-62 -40 q22 -12 40 -2 M22 -42 q20 -10 40 2" fill="none" stroke="#2B1D16" stroke-width="9" stroke-linecap="round"/>'
    s += laugh_eyes(40, -12, 22, 10) + cheeks(62, 28, 20, '#C9604A', 0.35)
    s += '<path d="M-8 10 q8 18 16 0" fill="none" stroke="#6A3E28" stroke-width="7" stroke-linecap="round"/>'
    s += open_mouth(44, 46, 46, tongue='#D66A64', col='#4A1A1A')
    return s

defs = '''<defs>
  <linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0" spreadMethod="repeat" gradientTransform="scale(0.125 1)">
    <stop offset="0" stop-color="#2F6E6A"/><stop offset="0.5" stop-color="#3E8A84"/><stop offset="1" stop-color="#2F6E6A"/>
  </linearGradient>
  <radialGradient id="flash" cx="512" cy="420" r="560" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#FFF6DE" stop-opacity="0.95"/><stop offset="0.45" stop-color="#FFE9B8" stop-opacity="0.55"/><stop offset="1" stop-color="#FFE9B8" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="gGir" cx="-0.2" cy="-0.3" r="1.1"><stop offset="0" stop-color="#F2C67A"/><stop offset="1" stop-color="#DDA554"/></radialGradient>
  <radialGradient id="gEle" cx="-0.2" cy="-0.3" r="1.1"><stop offset="0" stop-color="#ADA7B1"/><stop offset="1" stop-color="#8C8592"/></radialGradient>
  <radialGradient id="gHip" cx="-0.2" cy="-0.3" r="1.1"><stop offset="0" stop-color="#B09EB8"/><stop offset="1" stop-color="#8E7C9A"/></radialGradient>
  <radialGradient id="gLio" cx="-0.2" cy="-0.3" r="1.1"><stop offset="0" stop-color="#F0BA62"/><stop offset="1" stop-color="#D9984A"/></radialGradient>
  <radialGradient id="gSkin" cx="-0.2" cy="-0.3" r="1.1"><stop offset="0" stop-color="#9C6844"/><stop offset="1" stop-color="#7A4C30"/></radialGradient>
  <linearGradient id="gHat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8AF77"/><stop offset="1" stop-color="#9C935C"/></linearGradient>
</defs>'''

svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">', defs,
       '<rect width="1024" height="1024" fill="url(#curtain)"/>',
       '<rect width="1024" height="1024" fill="url(#flash)"/>']
# flash sparkle, top right
svg.append('<path d="M930 60 L944 112 L996 126 L944 140 L930 192 L916 140 L864 126 L916 112Z" fill="#FFFBF0"/>')
# squished together cheek to cheek, heads tilted in toward the ranger
svg.append('<g transform="translate(512 540) scale(1.06) translate(-512 -540)">')
svg.append(g(712, 300, zebra(), rot=-16, sc=1.0))
svg.append(g(285, 315, elephant(), rot=14, sc=1.0))
svg.append(g(498, 255, giraffe(), rot=4, sc=1.0))
svg.append(g(790, 705, hippo(), rot=-12, sc=1.0))
svg.append(g(285, 650, lion(), rot=14, sc=1.0))
svg.append(g(515, 618, ranger(), rot=-4, sc=1.12))
svg.append('</g>')
svg.append('</svg>')
open(OUT, 'w').write('\n'.join(svg))
print('wrote', os.path.abspath(OUT))
