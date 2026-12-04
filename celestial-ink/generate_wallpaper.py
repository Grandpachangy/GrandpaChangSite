"""Celestial Ink wallpaper generator — engraved monochrome star chart.
Usage: python3 gen.py desktop|mobile out.svg [seed]
"""
import math, random, sys

kind = sys.argv[1]
out = sys.argv[2]
seed = int(sys.argv[3]) if len(sys.argv) > 3 else 7
R = random.Random(seed)

if kind == "desktop":
    W, H = 1920, 1080
    L = dict(cx=1180, cy=560, ring=470, wing=360, band=((-200, 1180), (2150, -120)), bandw=210,
             sun=(250, 190, 46), rose=(300, 820, 120), planets=[
                 ("ringed", 1720, 880, 70), ("hatched", 470, 370, 52), ("moon", 1815, 115, 36),
                 ("gas", 150, 520, 34), ("small", 880, 960, 20)],
             consts=[(420, 560, 1.0), (1650, 520, 0.9), (760, 130, 0.8), (1460, 990, 0.7), (90, 960, 0.75)],
             nstars=5200, nband=8500)
else:
    W, H = 645, 1398
    L = dict(cx=322, cy=720, ring=300, wing=200, band=((-150, 1300), (800, 60)), bandw=150,
             sun=(110, 150, 30), rose=(130, 1190, 74), planets=[
                 ("ringed", 520, 1180, 52), ("hatched", 505, 230, 42), ("moon", 120, 420, 26),
                 ("gas", 560, 470, 22), ("small", 330, 1310, 14)],
             consts=[(140, 1000, 0.7), (520, 920, 0.65), (330, 120, 0.6), (80, 640, 0.5)],
             nstars=2600, nband=4300)

INK = "#f2f2ee"
DIM = "#9a9aa2"
FAINT = "#5a5a62"
BG = "#050506"
o = []
A = o.append
f = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")

A(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
A("""<defs>
<radialGradient id="bg" cx="60%" cy="50%" r="80%"><stop offset="0" stop-color="#101013"/><stop offset=".55" stop-color="#08080a"/><stop offset="1" stop-color="#030304"/></radialGradient>
<radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".6" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="feather" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16161a"/><stop offset="1" stop-color="#070708"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".55" stop-color="#000" stop-opacity=".15"/><stop offset="1" stop-color="#000" stop-opacity=".92"/></linearGradient>
<filter id="blur40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
<filter id="blur14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="blur4"><feGaussianBlur stdDeviation="4"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .9 -.35"/></filter>
<filter id="dust" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="4" seed="11"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 1.5"/><feGaussianBlur stdDeviation="3"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<symbol id="spark" viewBox="-10 -10 20 20"><path d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" fill="#f2f2ee"/></symbol>
<symbol id="spark8" viewBox="-10 -10 20 20"><path d="M0-10Q1.2-1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2-10 0Q-1.2-1.2 0-10Z" fill="#f2f2ee"/><path d="M-6-6Q0-.8 6 6M6-6Q0 .8-6 6" stroke="#f2f2ee" stroke-width=".7" fill="none"/></symbol>
</defs>""")
_open=[False]
def layer(name):
    if _open[0]: A('</g>')
    A(f'<g id="{name}">'); _open[0]=True
A(f'<rect width="{W}" height="{H}" fill="url(#bg)" id="sky"/>')

layer('milky-way')
# ---------- Milky Way ----------
(x0, y0), (x1, y1) = L["band"]
bw = L["bandw"]
dx, dy = x1 - x0, y1 - y0
ln = math.hypot(dx, dy)
ux, uy = dx / ln, dy / ln
nx, ny = -uy, ux
ang = math.degrees(math.atan2(dy, dx))

def band_pt(t, off):
    wob = math.sin(t * 7.1) * 0.18 + math.sin(t * 2.3 + 1) * 0.25
    return x0 + dx * t + nx * (off + wob * bw), y0 + dy * t + ny * (off + wob * bw)

A('<g>')
# soft glow clouds
for i in range(46):
    t = R.random()
    px, py = band_pt(t, R.gauss(0, bw * 0.25))
    rx = R.uniform(0.6, 1.4) * bw
    op = 0.05 + 0.08 * math.exp(-((t - 0.42) / 0.3) ** 2)
    A(f'<ellipse cx="{f(px)}" cy="{f(py)}" rx="{f(rx * 1.8)}" ry="{f(rx * 0.55)}" transform="rotate({f(ang)} {f(px)} {f(py)})" fill="#e9e9f0" opacity="{op:.3f}" filter="url(#blur40)"/>')
# bright knots
for i in range(26):
    t = R.uniform(0.15, 0.8)
    px, py = band_pt(t, R.gauss(0, bw * 0.18))
    r = R.uniform(0.12, 0.35) * bw
    A(f'<circle cx="{f(px)}" cy="{f(py)}" r="{f(r)}" fill="#fff" opacity="{R.uniform(.05, .13):.3f}" filter="url(#blur14)"/>')
A('</g>')
# dust lanes (dark rifts) cut through the band
A('<g filter="url(#blur14)" opacity=".85">')
for i in range(30):
    t = R.uniform(0.05, 0.95)
    px, py = band_pt(t, R.gauss(bw * 0.05, bw * 0.12))
    rx = R.uniform(0.15, 0.45) * bw
    A(f'<ellipse cx="{f(px)}" cy="{f(py)}" rx="{f(rx * 1.6)}" ry="{f(rx * 0.35)}" transform="rotate({f(ang + R.uniform(-25, 25))} {f(px)} {f(py)})" fill="#050506" opacity="{R.uniform(.5, .9):.2f}"/>')
A('</g>')

layer('starfield')
# ---------- star fields ----------
def star(x, y, r, op):
    A(f'<circle cx="{f(x)}" cy="{f(y)}" r="{r:.2f}" fill="#fff" opacity="{op:.2f}"/>')

A('<g>')
for i in range(L["nstars"]):
    r = 0.25 + (R.random() ** 6) * 1.6
    star(R.uniform(0, W), R.uniform(0, H), r, R.uniform(0.25, 0.95))
for i in range(L["nband"]):
    t = R.random()
    px, py = band_pt(t, R.gauss(0, bw * 0.42))
    if not (-5 < px < W + 5 and -5 < py < H + 5):
        continue
    r = 0.2 + (R.random() ** 8) * 1.3
    star(px, py, r, R.uniform(0.2, 0.9))
A('</g>')

layer('sky-arcs')
# ---------- great dotted arcs crossing the sky ----------
def dotted_arc(cx, cy, r, a0, a1, step, rr=1.1, op=0.55):
    n = int(math.radians(abs(a1 - a0)) * r / step)
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / max(n, 1))
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        if -4 < x < W + 4 and -4 < y < H + 4:
            A(f'<circle cx="{f(x)}" cy="{f(y)}" r="{rr}" fill="{INK}" opacity="{op}"/>')

A('<g>')
s = W / 1920 if kind == "desktop" else 0.55
dotted_arc(-W * 0.2, H * 1.9, H * 1.75, -80, -10, 9 * s)
dotted_arc(W * 1.3, -H * 0.4, H * 1.25, 95, 190, 7 * s, 0.9, 0.4)
dotted_arc(W * 0.1, -H * 0.9, H * 1.35, 20, 120, 11 * s, 1.0, 0.35)
A('</g>')
A(f'<g fill="none" stroke="{INK}" stroke-width=".6" opacity=".22">'
  f'<path d="M{-W*0.05} {H*0.28}Q{W*0.4} {H*0.05} {W*1.05} {H*0.42}"/>'
  f'<path d="M{-W*0.05} {H*0.9}Q{W*0.5} {H*0.55} {W*1.05} {H*0.98}"/>'
  f'<path d="M{W*0.18} {-10}L{W*0.62} {H+10}"/></g>')

layer('sun')
# ---------- sun with engraved rays ----------
sx, sy, sr = L["sun"]
A(f'<g><circle cx="{sx}" cy="{sy}" r="{sr*4}" fill="url(#halo)"/>')
for i in range(140):
    a = i / 140 * math.tau
    l = sr * (1.25 + (2.6 if i % 10 == 0 else 1.4 if i % 2 == 0 else 0.7) * R.uniform(0.8, 1.2))
    A(f'<line x1="{f(sx+math.cos(a)*sr*1.12)}" y1="{f(sy+math.sin(a)*sr*1.12)}" x2="{f(sx+math.cos(a)*l)}" y2="{f(sy+math.sin(a)*l)}" stroke="{INK}" stroke-width="{0.9 if i%10==0 else 0.45}" opacity="{0.8 if i%10==0 else 0.45}"/>')
A(f'<circle cx="{sx}" cy="{sy}" r="{sr}" fill="#0b0b0d" stroke="{INK}" stroke-width="1.2"/>')
# sun disc: engraved continents-like contour hatching
A(f'<clipPath id="sunc"><circle cx="{sx}" cy="{sy}" r="{sr}"/></clipPath><g clip-path="url(#sunc)" stroke="{INK}" stroke-width=".5" opacity=".8">')
for k in range(-12, 13):
    y = sy + k * sr / 12
    A(f'<path d="M{sx-sr} {f(y)}Q{sx} {f(y+ (sr*0.25 if k%3 else -sr*0.2))} {sx+sr} {f(y)}" fill="none"/>')
A('</g>')
A(f'<circle cx="{sx}" cy="{sy}" r="{sr*0.55}" fill="none" stroke="{INK}" stroke-width=".6" stroke-dasharray="1 3"/>'
  f'<circle cx="{sx}" cy="{sy}" r="{sr*1.12}" fill="none" stroke="{INK}" stroke-width=".5"/></g>')

layer('compass')
# ---------- compass rose ----------
rx_, ry_, rr = L["rose"]
A(f'<g transform="translate({rx_} {ry_})">')
A(f'<circle r="{rr*0.95}" fill="none" stroke="{INK}" stroke-width=".5" opacity=".5"/>'
  f'<circle r="{rr*0.8}" fill="none" stroke="{INK}" stroke-width=".5" stroke-dasharray="1 4" opacity=".6"/>')
for i in range(72):
    a = i / 72 * math.tau
    l1, l2 = rr * 0.86, rr * (0.95 if i % 6 == 0 else 0.9)
    A(f'<line x1="{f(math.cos(a)*l1)}" y1="{f(math.sin(a)*l1)}" x2="{f(math.cos(a)*l2)}" y2="{f(math.sin(a)*l2)}" stroke="{INK}" stroke-width=".5" opacity=".6"/>')
def ray(a, l, w, fill_half):
    ca, sa = math.cos(a), math.sin(a)
    px, py = -sa, ca
    tip = (ca * l, sa * l)
    s1 = (ca * w + px * w, sa * w + py * w)
    s2 = (ca * w - px * w, sa * w - py * w)
    A(f'<path d="M0 0L{f(s1[0])} {f(s1[1])}L{f(tip[0])} {f(tip[1])}Z" fill="{INK}"/>')
    A(f'<path d="M0 0L{f(s2[0])} {f(s2[1])}L{f(tip[0])} {f(tip[1])}Z" fill="#08080a" stroke="{INK}" stroke-width=".7"/>')
for i in range(8):
    a = i / 8 * math.tau + math.pi / 8
    ray(a, rr * 0.55, rr * 0.07, True)
for i in range(4):
    a = i / 4 * math.tau - math.pi / 2
    ray(a, rr * 1.15 if i % 2 == 0 else rr * 0.85, rr * 0.12, True)
A(f'<circle r="{rr*0.09}" fill="#08080a" stroke="{INK}" stroke-width=".8"/><circle r="{rr*0.03}" fill="{INK}"/></g>')

# ---------- planets ----------
pid = [0]
def hatch_clip(cx, cy, r, ang, gap, sw=0.5, op=0.8):
    pid[0] += 1
    c = f"pc{pid[0]}"
    A(f'<clipPath id="{c}"><circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}"/></clipPath>')
    A(f'<g clip-path="url(#{c})" stroke="{INK}" stroke-width="{sw}" opacity="{op}" transform="rotate({ang} {f(cx)} {f(cy)})">')
    y = cy - r
    while y < cy + r:
        A(f'<line x1="{f(cx-r)}" y1="{f(y)}" x2="{f(cx+r)}" y2="{f(y)}"/>')
        y += gap
    A('</g>')
    return c

def shadow(cx, cy, r, c):
    A(f'<circle cx="{f(cx)}" cy="{f(cy)}" r="{f(r)}" fill="url(#shade)"/>')

def planet(kind_, cx, cy, r):
    A('<g>')
    if kind_ == "ringed":
        tilt = -18
        # back half of ring
        for k, w in ((1.55, .6), (1.75, 1.1), (1.95, .5), (2.15, .8), (2.3, .4)):
            A(f'<path d="M{f(cx-r*k)} {f(cy)}A{f(r*k)} {f(r*k*0.28)} 0 0 1 {f(cx+r*k)} {f(cy)}" fill="none" stroke="{INK}" stroke-width="{w}" opacity=".75" transform="rotate({tilt} {f(cx)} {f(cy)})"/>')
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#0a0a0c"/>')
        pid[0] += 1
        c = f"pc{pid[0]}"
        A(f'<clipPath id="{c}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><g clip-path="url(#{c})" transform="rotate({tilt} {cx} {cy})" fill="none" stroke="{INK}">')
        for k in range(-14, 15):
            y = cy + k * r / 14
            A(f'<path d="M{f(cx-r)} {f(y)}Q{f(cx)} {f(y+r*0.12)} {f(cx+r)} {f(y)}" stroke-width="{0.4 + (0.6 if k%4==0 else 0)}" opacity=".75"/>')
        A('</g>')
        shadow(cx, cy, r, c)
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="1"/>')
        for k, w in ((1.55, .6), (1.75, 1.1), (1.95, .5), (2.15, .8), (2.3, .4)):
            A(f'<path d="M{f(cx-r*k)} {f(cy)}A{f(r*k)} {f(r*k*0.28)} 0 0 0 {f(cx+r*k)} {f(cy)}" fill="none" stroke="{INK}" stroke-width="{w}" opacity=".9" transform="rotate({tilt} {f(cx)} {f(cy)})"/>')
    elif kind_ == "hatched":
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#0a0a0c"/>')
        hatch_clip(cx, cy, r, 35, r / 11, 0.5, 0.55)
        # contour "continents"
        pid[0] += 1
        c = f"pc{pid[0]}"
        A(f'<clipPath id="{c}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><g clip-path="url(#{c})" fill="#0a0a0c" stroke="{INK}" stroke-width=".7">')
        for j in range(5):
            bx, by = cx + R.uniform(-r, r) * .7, cy + R.uniform(-r, r) * .7
            pts = []
            for q in range(9):
                a = q / 9 * math.tau
                rad = r * R.uniform(0.12, 0.32)
                pts.append((bx + math.cos(a) * rad, by + math.sin(a) * rad))
            d = "M" + " ".join(f"{f(x)} {f(y)}" for x, y in pts) + "Z"
            A(f'<path d="{d}" stroke-linejoin="round"/>')
        A('</g>')
        shadow(cx, cy, r, c)
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="1.1"/>'
          f'<circle cx="{cx}" cy="{cy}" r="{r*1.28}" fill="none" stroke="{INK}" stroke-width=".5" stroke-dasharray="2 3" opacity=".7"/>')
    elif kind_ == "moon":
        A(f'<circle cx="{cx}" cy="{cy}" r="{r*2.2}" fill="url(#halo)"/>'
          f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#d9d9d4"/>')
        for j in range(16):
            a = R.uniform(0, math.tau); d = R.uniform(0, r * 0.78); cr = R.uniform(.05, .2) * r
            A(f'<circle cx="{f(cx+math.cos(a)*d)}" cy="{f(cy+math.sin(a)*d)}" r="{f(cr)}" fill="none" stroke="#3a3a40" stroke-width=".7"/>')
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="1.2"/>'
          f'<circle cx="{cx}" cy="{cy}" r="{r*1.45}" fill="none" stroke="{INK}" stroke-width=".5" opacity=".6"/>')
        for i in range(48):
            a = i / 48 * math.tau
            A(f'<line x1="{f(cx+math.cos(a)*r*1.45)}" y1="{f(cy+math.sin(a)*r*1.45)}" x2="{f(cx+math.cos(a)*r*(1.6 if i%4==0 else 1.52))}" y2="{f(cy+math.sin(a)*r*(1.6 if i%4==0 else 1.52))}" stroke="{INK}" stroke-width=".5" opacity=".6"/>')
    elif kind_ == "gas":
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#0a0a0c"/>')
        pid[0] += 1
        c = f"pc{pid[0]}"
        A(f'<clipPath id="{c}"><circle cx="{cx}" cy="{cy}" r="{r}"/></clipPath><g clip-path="url(#{c})" fill="none" stroke="{INK}" stroke-width=".6" opacity=".8">')
        for k in range(-9, 10):
            y = cy + k * r / 9
            amp = r * 0.06 * (1 + (k % 3))
            d = f"M{f(cx-r)} {f(y)}"
            for q in range(1, 9):
                x = cx - r + q * r / 4
                d += f"Q{f(x - r/8)} {f(y + (amp if q%2 else -amp))} {f(x)} {f(y)}"
            A(f'<path d="{d}"/>')
        A('</g>')
        shadow(cx, cy, r, c)
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="1"/>')
    else:
        A(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#0a0a0c" stroke="{INK}" stroke-width=".9"/>')
        hatch_clip(cx, cy, r, -40, r / 6, 0.45, 0.6)
        A(f'<circle cx="{cx}" cy="{cy}" r="{r*1.8}" fill="none" stroke="{INK}" stroke-width=".4" opacity=".5"/>'
          f'<circle cx="{f(cx+r*1.8)}" cy="{cy}" r="2" fill="{INK}"/>')
    A('</g>')

layer('planets')
for p in L["planets"]:
    planet(*p)

layer('constellations')
# ---------- constellations ----------
def constellation(cx, cy, sc):
    n = R.randint(6, 9)
    pts = []
    x, y = cx, cy
    for i in range(n):
        pts.append((x, y))
        a = R.uniform(0, math.tau)
        d = R.uniform(35, 80) * sc
        x, y = x + math.cos(a) * d, y + math.sin(a) * d
    A(f'<g stroke="{INK}" stroke-width=".7" stroke-dasharray="1.5 3.5" opacity=".7" fill="none">')
    d = "M" + "L".join(f"{f(px)} {f(py)}" for px, py in pts)
    A(f'<path d="{d}"/>')
    if n > 6:
        a, b = pts[2], pts[-1]
        A(f'<path d="M{f(a[0])} {f(a[1])}L{f(b[0])} {f(b[1])}"/>')
    A('</g>')
    for i, (px, py) in enumerate(pts):
        big = R.random() < 0.35
        if big:
            A(f'<use href="#spark" x="{f(px-6*sc)}" y="{f(py-6*sc)}" width="{f(12*sc)}" height="{f(12*sc)}"/>')
        else:
            A(f'<circle cx="{f(px)}" cy="{f(py)}" r="{f(2.2*sc)}" fill="{INK}"/><circle cx="{f(px)}" cy="{f(py)}" r="{f(5*sc)}" fill="none" stroke="{INK}" stroke-width=".5" opacity=".6"/>')

for c in L["consts"]:
    constellation(*c)

layer('orrery')
# ---------- the orrery: engraved rings ----------
cx, cy, RG = L["cx"], L["cy"], L["ring"]
A('<g fill="none" stroke="#f2f2ee">')
A(f'<circle cx="{cx}" cy="{cy}" r="{RG*1.2}" fill="url(#halo)" stroke="none" opacity=".5"/>')
rings = [(1.0, 1.2, 1), (0.975, 0.5, .7), (0.88, 0.6, .6), (0.70, 0.5, .5), (0.52, 0.8, .7), (0.34, 0.5, .5)]
for k, w, op in rings:
    A(f'<circle cx="{cx}" cy="{cy}" r="{f(RG*k)}" stroke-width="{w}" opacity="{op}"/>')
# degree ticks between .975 and 1.0
for i in range(360):
    a = math.radians(i)
    l1 = RG * 0.975
    l2 = RG * (1.0 if i % 10 == 0 else 0.99 if i % 5 == 0 else 0.983)
    A(f'<line x1="{f(cx+math.cos(a)*l1)}" y1="{f(cy+math.sin(a)*l1)}" x2="{f(cx+math.cos(a)*l2)}" y2="{f(cy+math.sin(a)*l2)}" stroke-width="{.7 if i%10==0 else .4}" opacity=".75"/>')
# outer dotted ring
A(f'<circle cx="{cx}" cy="{cy}" r="{f(RG*1.07)}" stroke-width="1.3" stroke-dasharray="0.1 9" stroke-linecap="round" opacity=".8"/>')
A(f'<circle cx="{cx}" cy="{cy}" r="{f(RG*1.13)}" stroke-width=".4" opacity=".35"/>')
A('</g>')
# roman numerals
romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
fs = RG * 0.05
A(f'<g font-family="Cinzel, Cormorant Garamond, Georgia, serif" font-size="{f(fs)}" fill="{INK}" text-anchor="middle" opacity=".85">')
for i, rn in enumerate(romans):
    a = math.radians(i * 30 - 90)
    x, y = cx + math.cos(a) * RG * 0.93, cy + math.sin(a) * RG * 0.93
    A(f'<text x="{f(x)}" y="{f(y + fs*0.35)}">{rn}</text>')
A('</g>')
# ring between .70 and .88: zodiac-like glyph circles
A('<g fill="none" stroke="#f2f2ee">')
for i in range(12):
    a = math.radians(i * 30 - 75)
    x, y = cx + math.cos(a) * RG * 0.79, cy + math.sin(a) * RG * 0.79
    r = RG * 0.035
    A(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r)}" stroke-width=".6" opacity=".7"/>')
    # alternating glyphs: crescent, dot, cross, ring
    g = i % 4
    if g == 0:
        A(f'<path d="M{f(x+r*.2)} {f(y-r*.6)}A{f(r*.6)} {f(r*.6)} 0 1 0 {f(x+r*.2)} {f(y+r*.6)}A{f(r*.45)} {f(r*.45)} 0 1 1 {f(x+r*.2)} {f(y-r*.6)}Z" fill="#f2f2ee" stroke="none"/>')
    elif g == 1:
        A(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.22)}" fill="#f2f2ee" stroke="none"/>')
    elif g == 2:
        A(f'<path d="M{f(x-r*.55)} {f(y)}H{f(x+r*.55)}M{f(x)} {f(y-r*.55)}V{f(y+r*.55)}" stroke-width=".8"/>')
    else:
        A(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(r*.45)}" stroke-width=".8"/>')
    # radial divider
    a2 = math.radians(i * 30 - 90)
    A(f'<line x1="{f(cx+math.cos(a2)*RG*0.70)}" y1="{f(cy+math.sin(a2)*RG*0.70)}" x2="{f(cx+math.cos(a2)*RG*0.88)}" y2="{f(cy+math.sin(a2)*RG*0.88)}" stroke-width=".5" opacity=".55"/>')
# tilted orbit ellipses with planets
for k, tilt, rot in ((0.62, 0.32, -22), (0.45, 0.5, 34), (1.35, 0.22, -12)):
    A(f'<ellipse cx="{cx}" cy="{cy}" rx="{f(RG*k)}" ry="{f(RG*k*tilt)}" transform="rotate({rot} {cx} {cy})" stroke-width=".55" stroke-dasharray="{"3 4" if k<1 else "1 6"}" opacity=".6"/>')
    t = R.uniform(0, math.tau)
    ex, ey = RG * k * math.cos(t), RG * k * tilt * math.sin(t)
    rr_ = math.radians(rot)
    px, py = cx + ex * math.cos(rr_) - ey * math.sin(rr_), cy + ex * math.sin(rr_) + ey * math.cos(rr_)
    A(f'<circle cx="{f(px)}" cy="{f(py)}" r="{f(RG*0.022)}" fill="#0a0a0c" stroke-width=".9"/><circle cx="{f(px)}" cy="{f(py)}" r="{f(RG*0.008)}" fill="#f2f2ee" stroke="none"/>')
# clock hands-like pointers (astrolabe rule)
for a_, l_ in ((-62, 0.96), (148, 0.66)):
    a = math.radians(a_)
    A(f'<line x1="{cx}" y1="{cy}" x2="{f(cx+math.cos(a)*RG*l_)}" y2="{f(cy+math.sin(a)*RG*l_)}" stroke-width=".7" opacity=".55"/>')
A('</g>')

# ---------- wings + halo emblem ----------
WS = L["wing"]
def feather(rootx, rooty, angle, length, width, detail=True, fillop=1.0):
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    px, py = -sa, ca
    tip = (rootx + ca * length, rooty + sa * length)
    # leaf outline, slightly asymmetric, curved tip
    m1 = (rootx + ca * length * 0.85 + px * width * 1.25, rooty + sa * length * 0.85 + py * width * 1.25)
    m2 = (rootx + ca * length * 0.8 - px * width * 0.9, rooty + sa * length * 0.8 - py * width * 0.9)
    d = (f"M{f(rootx)} {f(rooty)}Q{f(m1[0])} {f(m1[1])} {f(tip[0])} {f(tip[1])}"
         f"Q{f(m2[0])} {f(m2[1])} {f(rootx)} {f(rooty)}Z")
    A(f'<path d="{d}" fill="url(#feather)" fill-opacity="{fillop}" stroke="{INK}" stroke-width=".8" stroke-linejoin="round"/>')
    # rachis
    A(f'<path d="M{f(rootx)} {f(rooty)}Q{f(rootx+ca*length*0.5+px*width*0.15)} {f(rooty+sa*length*0.5+py*width*0.15)} {f(tip[0])} {f(tip[1])}" fill="none" stroke="{INK}" stroke-width=".6" opacity=".85"/>')
    if detail:
        nb = max(6, int(length / 7))
        for j in range(2, nb):
            t = j / nb
            bx = rootx + ca * length * t
            by = rooty + sa * length * t
            # width envelope
            env = math.sin(math.pi * min(1, t * 1.05)) ** 0.8
            w1 = width * 0.82 * env
            w2 = width * 0.5 * env
            sk = length * 0.06
            A(f'<path d="M{f(bx)} {f(by)}L{f(bx+px*w1+ca*sk)} {f(by+py*w1+sa*sk)}M{f(bx)} {f(by)}L{f(bx-px*w2+ca*sk)} {f(by-py*w2+sa*sk)}" stroke="{INK}" stroke-width=".35" opacity="{.35 + .35*R.random():.2f}"/>')

def wing(sign):
    A(f'<g transform="translate({cx} {cy}) scale({sign} 1) translate({-cx} {-cy})">')
    sh = (cx + WS * 0.1, cy - WS * 0.09)
    el = (cx + WS * 0.38, cy - WS * 0.36)
    wr = (cx + WS * 0.78, cy - WS * 0.62)
    def arm(t):  # quadratic along shoulder-elbow-wrist
        x = (1-t)**2*sh[0] + 2*(1-t)*t*el[0] + t*t*wr[0]
        y = (1-t)**2*sh[1] + 2*(1-t)*t*el[1] + t*t*wr[1]
        return x, y
    # secondaries + primaries, drawn from inner (back) to wingtip
    N = 22
    for i in range(N):
        t = i / (N - 1)
        x, y = arm(0.08 + 0.92 * t)
        ang = 95 - 115 * t ** 1.3          # hang down at the body, sweep outward at the tip
        length = WS * (0.5 + 0.38 * t ** 1.6) * R.uniform(0.97, 1.03)
        feather(x, y, ang, length, WS * (0.06 + 0.015 * t))
    # wingtip primaries reaching up and out
    for i in range(5):
        t = i / 4
        x, y = arm(0.96)
        feather(x - WS*0.02*t, y + WS*0.03*t, -28 + 22 * t, WS * (0.42 + 0.12 * t), WS * 0.06)
    # coverts: three rows of short feathers following the arm
    for row, (ln, cnt, drop) in enumerate(((0.3, 15, 0.1), (0.2, 13, 0.05), (0.12, 11, 0.0))):
        for i in range(cnt):
            t = i / (cnt - 1)
            x, y = arm(0.02 + 0.9 * t)
            ang = 100 - 110 * t
            feather(x, y + WS * drop * (1 - t * 0.5), ang, WS * ln * (0.8 + 0.4 * t), WS * 0.055, detail=row < 2)
    A(f'<path d="M{f(sh[0])} {f(sh[1])}Q{f(el[0])} {f(el[1])} {f(wr[0])} {f(wr[1])}" fill="none" stroke="{INK}" stroke-width="1.4" opacity=".9"/>')
    A('</g>')

layer('wing-right')
wing(1)
layer('wing-left')
wing(-1)
layer('figure')
A('<g>')
A(f'<circle cx="{cx}" cy="{cy}" r="{f(WS*0.42)}" fill="url(#glow)" opacity=".35"/>')

# ---------- the figure: a hooded, robed angel holding the crescent ----------
u = WS * 1.3
def P(x, y): return f"{f(cx + x*u)} {f(cy + y*u)}"
FILL = "#0a0a0c"
# robe body
hem = []
for i in range(13):
    t = i / 12
    x = -0.23 + 0.46 * t
    y = 0.6 + 0.025 * math.sin(t * math.pi * 3) + 0.03 * math.sin(t * math.pi)
    hem.append((x, y))
robe_d = (f"M{P(-0.11,-0.1)}C{P(-0.12,0.0)} {P(-0.1,0.08)} {P(-0.085,0.13)}"
          f"C{P(-0.13,0.3)} {P(-0.2,0.45)} {P(*hem[0])}"
          + "".join(f"Q{P((hem[i-1][0]+hem[i][0])/2, hem[i][1]+0.025*(1 if i%2 else -1))} {P(*hem[i])}" for i in range(1, len(hem)))
          + f"C{P(0.2,0.45)} {P(0.13,0.3)} {P(0.085,0.13)}C{P(0.1,0.08)} {P(0.12,0.0)} {P(0.11,-0.1)}Z")
A(f'<clipPath id="robe"><path d="{robe_d}"/></clipPath>')
A(f'<path d="{robe_d}" fill="url(#feather)" stroke="{INK}" stroke-width="1.1" stroke-linejoin="round"/>')
A(f'<g clip-path="url(#robe)" stroke="{INK}" fill="none">')
# shading hatch on the left (shadow side) and lighter on right
for k in range(70):
    x0_ = -0.26 + k * 0.006
    A(f'<line x1="{f(cx+x0_*u)}" y1="{f(cy-0.1*u)}" x2="{f(cx+(x0_+0.1)*u)}" y2="{f(cy+0.65*u)}" stroke-width=".35" opacity="{max(0.05, 0.55 - k*0.009):.2f}"/>')
for k in range(30):
    x0_ = -0.26 + k * 0.009
    A(f'<line x1="{f(cx+x0_*u)}" y1="{f(cy+0.65*u)}" x2="{f(cx+(x0_+0.14)*u)}" y2="{f(cy+0.1*u)}" stroke-width=".3" opacity="{max(0.05, 0.4 - k*0.012):.2f}"/>')
# drapery folds flowing from the belt
for k in range(9):
    t = k / 8
    xs = -0.07 + 0.14 * t
    xe = hem[min(12, round(t * 12))][0] * 0.96
    ye = hem[min(12, round(t * 12))][1]
    bend = 0.04 * math.sin(t * math.pi * 2 + 0.5)
    A(f'<path d="M{P(xs,0.14)}C{P(xs+bend,0.3)} {P(xe-bend,0.42)} {P(xe,ye-0.01)}" stroke-width="{0.9 if k%2 else 0.5}" opacity=".85"/>')
    A(f'<path d="M{P(xs+0.008,0.2)}C{P(xs+bend+0.01,0.32)} {P(xe-bend+0.012,0.44)} {P(xe+0.012,ye-0.02)}" stroke-width=".35" opacity=".4"/>')
A('</g>')
# embroidered star field on the robe
A(f'<g clip-path="url(#robe)">')
emb = []
for i in range(60):
    y = R.uniform(0.18, 0.55)
    half = 0.085 + (y - 0.13) / 0.47 * 0.13
    x = R.uniform(-half, half) * 0.92
    emb.append((x, y))
    A(f'<circle cx="{f(cx+x*u)}" cy="{f(cy+y*u)}" r="{f(R.uniform(.5,1.3))}" fill="{INK}" opacity="{R.uniform(.4,.95):.2f}"/>')
cons = [(-0.06, 0.24), (-0.02, 0.3), (0.03, 0.27), (0.07, 0.35), (0.02, 0.42), (-0.05, 0.4)]
A(f'<path d="M' + "L".join(P(*p) for p in cons) + f'" fill="none" stroke="{INK}" stroke-width=".5" stroke-dasharray="1.2 2.4" opacity=".8"/>')
for p in cons:
    sz = u * 0.022
    A(f'<use href="#spark" x="{f(cx+p[0]*u-sz/2)}" y="{f(cy+p[1]*u-sz/2)}" width="{f(sz)}" height="{f(sz)}"/>')
A('</g>')
# hem border: double rule with dots between
hem2 = [(x, y - 0.03) for x, y in hem]
A(f'<path d="M' + "L".join(P(*p) for p in hem2) + f'" fill="none" stroke="{INK}" stroke-width=".7" opacity=".9"/>')
for i in range(len(hem) - 1):
    for q in range(4):
        t = (q + 0.5) / 4
        x = hem[i][0] + (hem[i+1][0] - hem[i][0]) * t
        y = hem[i][1] + (hem[i+1][1] - hem[i][1]) * t - 0.015
        A(f'<circle cx="{f(cx+x*u)}" cy="{f(cy+y*u)}" r=".9" fill="{INK}"/>')
# trailing wisps of fabric below the hem (falling, weightless)
for i, (hx, hy) in enumerate(hem[1:-1:2]):
    dx_ = R.uniform(-0.06, 0.06)
    A(f'<path d="M{P(hx,hy)}C{P(hx+dx_,hy+0.06)} {P(hx-dx_*1.5,hy+0.1)} {P(hx+dx_*0.5,hy+R.uniform(.14,.22))}" fill="none" stroke="{INK}" stroke-width=".5" opacity=".45"/>')
# belt cord with hanging tassels
A(f'<path d="M{P(-0.088,0.125)}Q{P(0,0.15)} {P(0.088,0.125)}" fill="none" stroke="{INK}" stroke-width="1.4"/>'
  f'<path d="M{P(-0.088,0.135)}Q{P(0,0.16)} {P(0.088,0.135)}" fill="none" stroke="{INK}" stroke-width=".5"/>')
for sx_ in (-0.015, 0.012):
    A(f'<path d="M{P(sx_,0.148)}C{P(sx_-0.01,0.22)} {P(sx_+0.012,0.28)} {P(sx_,0.33)}" fill="none" stroke="{INK}" stroke-width=".8"/>')
    for t_ in range(5):
        A(f'<line x1="{P(sx_,0.33).split()[0]}" y1="{P(sx_,0.33).split()[1]}" x2="{f(cx+(sx_-0.012+t_*0.006)*u)}" y2="{f(cy+0.365*u)}" stroke="{INK}" stroke-width=".4"/>')

# sleeves reaching in to the hands at the chest
for sg in (-1, 1):
    sl = (f"M{P(sg*0.13,-0.06)}C{P(sg*0.17,0.02)} {P(sg*0.16,0.12)} {P(sg*0.12,0.2)}"
          f"Q{P(sg*0.09,0.16)} {P(sg*0.06,0.17)}C{P(sg*0.06,0.1)} {P(sg*0.05,0.06)} {P(sg*0.035,0.035)}"
          f"C{P(sg*0.07,0.0)} {P(sg*0.09,-0.04)} {P(sg*0.1,-0.07)}Z")
    A(f'<path d="{sl}" fill="{FILL}" stroke="{INK}" stroke-width=".9" stroke-linejoin="round"/>')
    for k in range(5):
        t = 0.2 + k * 0.15
        A(f'<path d="M{P(sg*(0.13+0.02*t),-0.03+0.2*t)}Q{P(sg*(0.1-0.02*k),0.05+0.03*k)} {P(sg*(0.05+0.005*k),0.04+0.02*k)}" fill="none" stroke="{INK}" stroke-width=".4" opacity=".6"/>')
    # sleeve cuff band
    A(f'<path d="M{P(sg*0.12,0.2)}Q{P(sg*0.09,0.16)} {P(sg*0.06,0.17)}" fill="none" stroke="{INK}" stroke-width="1.2"/>')
    # hand cupping the crescent
    A(f'<path d="M{P(sg*0.035,0.035)}C{P(sg*0.055,0.06)} {P(sg*0.05,0.085)} {P(sg*0.025,0.09)}C{P(sg*0.01,0.085)} {P(sg*0.012,0.07)} {P(sg*0.022,0.065)}Z" fill="#1a1a1e" stroke="{INK}" stroke-width=".7"/>')

# mantle over the shoulders with scalloped edge
mant = f"M{P(-0.07,-0.17)}Q{P(-0.135,-0.15)} {P(-0.15,-0.05)}"
pts = [(-0.15 + 0.3 * i / 10, -0.05 + 0.035 * math.sin(math.pi * i / 10)) for i in range(11)]
for i in range(1, 11):
    mx = (pts[i-1][0] + pts[i][0]) / 2
    my = (pts[i-1][1] + pts[i][1]) / 2 + 0.018
    mant += f"Q{P(mx,my)} {P(*pts[i])}"
mant += f"Q{P(0.135,-0.15)} {P(0.07,-0.17)}Z"
A(f'<path d="{mant}" fill="{FILL}" stroke="{INK}" stroke-width="1" stroke-linejoin="round"/>')
A(f'<clipPath id="mant"><path d="{mant}"/></clipPath><g clip-path="url(#mant)" fill="none" stroke="{INK}">')
for k in range(1, 6):
    A(f'<path d="M{P(-0.15+0.01*k,-0.05+0.012*k)}Q{P(0,-0.01+0.012*k - 0.1)} {P(0.15-0.01*k,-0.05+0.012*k)}" stroke-width=".4" opacity=".55"/>')
for k in range(-6, 7):
    A(f'<line x1="{P(k*0.012,-0.15).split()[0]}" y1="{P(k*0.012,-0.15).split()[1]}" x2="{f(cx+k*0.025*u)}" y2="{f(cy-0.0*u)}" stroke-width=".3" opacity=".35"/>')
A('</g>')
# clasp at the throat
A(f'<circle cx="{f(cx)}" cy="{f(cy-0.135*u)}" r="{f(u*0.014)}" fill="{FILL}" stroke="{INK}" stroke-width=".8"/>'
  f'<circle cx="{f(cx)}" cy="{f(cy-0.135*u)}" r="{f(u*0.005)}" fill="{INK}"/>')

# hood with face in shadow
hood = (f"M{P(-0.072,-0.15)}C{P(-0.095,-0.22)} {P(-0.07,-0.315)} {P(0,-0.322)}"
        f"C{P(0.07,-0.315)} {P(0.095,-0.22)} {P(0.072,-0.15)}C{P(0.04,-0.13)} {P(-0.04,-0.13)} {P(-0.072,-0.15)}Z")
A(f'<path d="{hood}" fill="url(#feather)" stroke="{INK}" stroke-width="1.1"/>')
A(f'<clipPath id="hood"><path d="{hood}"/></clipPath><g clip-path="url(#hood)" fill="none" stroke="{INK}">')
for k in range(1, 6):
    sc_ = 1 - k * 0.06
    A(f'<path d="M{P(-0.072*sc_,-0.15)}C{P(-0.095*sc_,-0.22)} {P(-0.07*sc_,-0.315*sc_ - 0.01)} {P(0,-0.322*sc_ - 0.0)}" stroke-width=".35" opacity=".5"/>')
A('</g>')
face = f"M{P(-0.042,-0.16)}C{P(-0.055,-0.21)} {P(-0.04,-0.27)} {P(0,-0.275)}C{P(0.04,-0.27)} {P(0.055,-0.21)} {P(0.042,-0.16)}Q{P(0,-0.145)} {P(-0.042,-0.16)}Z"
A(f'<path d="{face}" fill="#000" stroke="{INK}" stroke-width=".6" opacity=".95"/>')
A(f'<clipPath id="face"><path d="{face}"/></clipPath><g clip-path="url(#face)" stroke="{INK}" opacity=".18">')
for k in range(14):
    y_ = -0.28 + k * 0.01
    A(f'<line x1="{P(-0.06,y_).split()[0]}" y1="{P(-0.06,y_).split()[1]}" x2="{f(cx+0.06*u)}" y2="{f(cy+(y_+0.02)*u)}" stroke-width=".3"/>')
A('</g>')
# two faint eye-lights in the shadow
for sg in (-1, 1):
    A(f'<ellipse cx="{f(cx+sg*0.017*u)}" cy="{f(cy-0.212*u)}" rx="{f(u*0.007)}" ry="{f(u*0.0035)}" fill="{INK}" opacity=".9"/>')
A(f'<circle cx="{f(cx)}" cy="{f(cy-0.212*u)}" r="{f(u*0.05)}" fill="url(#glow)" opacity=".12"/>')

layer('crescent')
# the crescent held at the heart
A(f'<circle cx="{cx}" cy="{f(cy+0.065*u)}" r="{f(WS*0.16)}" fill="url(#glow)" opacity=".45"/>')
hc = cy + 0.065 * u
A(f'<circle cx="{cx}" cy="{f(hc)}" r="{f(WS*0.04)}" fill="#08080a" stroke="{INK}" stroke-width=".9"/>'
  f'<circle cx="{cx}" cy="{f(hc)}" r="{f(WS*0.052)}" fill="none" stroke="{INK}" stroke-width=".5" stroke-dasharray="1 2.5"/>')
r = WS * 0.028
A(f'<circle cx="{cx}" cy="{f(hc)}" r="{f(r)}" fill="{INK}"/><circle cx="{f(cx+r*0.42)}" cy="{f(hc-r*0.12)}" r="{f(r*0.9)}" fill="#08080a"/>')
for i in range(16):
    a = i / 16 * math.tau
    A(f'<line x1="{f(cx+math.cos(a)*WS*0.06)}" y1="{f(hc+math.sin(a)*WS*0.06)}" x2="{f(cx+math.cos(a)*WS*(0.085 if i%2==0 else 0.072))}" y2="{f(hc+math.sin(a)*WS*(0.085 if i%2==0 else 0.072))}" stroke="{INK}" stroke-width=".5" opacity=".7"/>')

layer('halo-ring')
# halo above the hood
hy = cy - u * 0.375
A(f'<ellipse cx="{cx}" cy="{f(hy)}" rx="{f(u*0.11)}" ry="{f(u*0.025)}" fill="none" stroke="#fff" stroke-width="7" opacity=".2" filter="url(#blur4)"/>'
  f'<ellipse cx="{cx}" cy="{f(hy)}" rx="{f(u*0.11)}" ry="{f(u*0.025)}" fill="none" stroke="{INK}" stroke-width="2.2"/>'
  f'<ellipse cx="{cx}" cy="{f(hy)}" rx="{f(WS*0.16)}" ry="{f(WS*0.04)}" fill="none" stroke="{INK}" stroke-width=".5" stroke-dasharray="1 3" opacity=".7"/>')
for i in range(24):
    a = i / 24 * math.tau
    A(f'<line x1="{f(cx+math.cos(a)*WS*0.17)}" y1="{f(hy+math.sin(a)*WS*0.045)}" x2="{f(cx+math.cos(a)*WS*0.2)}" y2="{f(hy+math.sin(a)*WS*0.055)}" stroke="{INK}" stroke-width=".4" opacity=".5"/>')
layer('pendant')
# plumb line below the hem with pendant star
A(f'<line x1="{cx}" y1="{f(cy+u*0.66)}" x2="{cx}" y2="{f(cy+u*0.8)}" stroke="{INK}" stroke-width=".5" stroke-dasharray="2 3" opacity=".6"/>'
  f'<use href="#spark8" x="{f(cx-WS*0.04)}" y="{f(cy+u*0.8-WS*0.04)}" width="{f(WS*0.08)}" height="{f(WS*0.08)}"/>')
A('</g>')

layer('falling-feathers')
# ---------- loose feathers drifting (falling) ----------
for i in range(7 if kind == "desktop" else 5):
    fx, fy = R.uniform(W * 0.05, W * 0.95), R.uniform(H * 0.55, H * 0.97)
    if abs(fx - cx) < RG * 0.9 and abs(fy - cy) < RG * 0.9:
        fy = min(H * 0.97, cy + RG * 1.0 + R.uniform(0, 80))
    feather(fx, fy, R.uniform(-160, 20), WS * R.uniform(0.09, 0.15), WS * 0.025, fillop=0.9)

layer('sparkles')
# ---------- bright stars with flares + sparkles ----------
for i in range(60 if kind == "desktop" else 34):
    x, y = R.uniform(0, W), R.uniform(0, H)
    s_ = R.uniform(5, 16) * (1 if kind == "desktop" else 0.8)
    sym = "#spark8" if R.random() < 0.3 else "#spark"
    A(f'<use href="{sym}" x="{f(x-s_/2)}" y="{f(y-s_/2)}" width="{f(s_)}" height="{f(s_)}" opacity="{R.uniform(.6, 1):.2f}"/>')
for i in range(9 if kind == "desktop" else 5):
    x, y = R.uniform(0, W), R.uniform(0, H)
    s_ = R.uniform(26, 48)
    A(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(s_*0.7)}" fill="url(#glow)" opacity=".5"/>'
      f'<use href="#spark" x="{f(x-s_/2)}" y="{f(y-s_/2)}" width="{f(s_)}" height="{f(s_)}"/>'
      f'<line x1="{f(x-s_*1.4)}" y1="{f(y)}" x2="{f(x+s_*1.4)}" y2="{f(y)}" stroke="#fff" stroke-width=".4" opacity=".5"/>')

layer('film-grain')
# ---------- film grain + vignette ----------
A(f'<rect width="{W}" height="{H}" filter="url(#grain)" opacity=".10"/>')
A(f'<radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient><rect width="{W}" height="{H}" fill="url(#vig)"/>')
if _open[0]: A('</g>')
A('</svg>')
open(out, "w").write("\n".join(o))
print(out, sum(len(x) for x in o) // 1024, "KB")
