#!/usr/bin/env python3
"""Hero orqa foni uchun qo'lda chizilgandek (qalam/eskiz) agro-panorama: images/hero-sketch.svg.
Sahna: chap-o'ngda mevali bog' daraxtlari va tokzorlar, uzoqda ekin dalalari, o'rtada ixcham agro-ombor/tegirmon silueti,
daladan shaharga cho'zilgan silliq yo'l va uzoqda kichik yuk mashinasi. Chiziqlar juda mayin (stroke #3F6212 / #111827, opacity 0.06-0.09).
Deterministik (seed): `python3 tools/make-hero-sketch.py` har safar bir xil faylni beradi."""
import math, random
random.seed(7)
W, H = 1600, 760
out = []
def f(v): return f"{v:.1f}"
def wob(a=1.2): return random.uniform(-a, a)
def path(d, color, op, w=1.4):
    op = round(min(max(op, .06), .09), 3)  # talab: opacity 0.06 - 0.09
    out.append(f'<path d="{d}" stroke="{color}" stroke-opacity="{op}" stroke-width="{w}"/>')
def line(x1, y1, x2, y2, color, op, w=1.2, j=0.8):
    mx, my = (x1 + x2) / 2 + wob(j), (y1 + y2) / 2 + wob(j)
    path(f"M{f(x1+wob(.4))} {f(y1+wob(.4))} Q{f(mx)} {f(my)} {f(x2+wob(.4))} {f(y2+wob(.4))}", color, op, w)
def blob(cx, cy, r, color, op, w=1.3, passes=2):
    for _ in range(passes):
        n = 14; pts = []
        for i in range(n):
            a = 2 * math.pi * i / n; rr = r * (1 + random.uniform(-.1, .1)); pts.append((cx + rr * math.cos(a) * 1.08, cy + rr * math.sin(a) * .95))
        d = f"M{f((pts[0][0]+pts[-1][0])/2)} {f((pts[0][1]+pts[-1][1])/2)}"
        for i in range(n):
            p = pts[i]; q = pts[(i + 1) % n]; d += f" Q{f(p[0])} {f(p[1])} {f((p[0]+q[0])/2)} {f((p[1]+q[1])/2)}"
        path(d + "Z", color, op, w)
G, K = "#3F6212", "#111827"
def tree(x, base, h, fruit=True, op=.085):
    """Mevali bog' daraxti: tanasi, shoxlari, uchta yumaloq toj, mevalar"""
    tw = h * .06
    path(f"M{f(x-tw)} {f(base)} Q{f(x-tw*.6)} {f(base-h*.35)} {f(x-tw*.4)} {f(base-h*.5)}", K, op, 1.5)
    path(f"M{f(x+tw)} {f(base)} Q{f(x+tw*.6)} {f(base-h*.35)} {f(x+tw*.4)} {f(base-h*.5)}", K, op, 1.5)
    line(x, base - h * .38, x - h * .2, base - h * .62, K, op, 1.2); line(x, base - h * .42, x + h * .22, base - h * .66, K, op, 1.2)
    cr = h * .3
    for (dx, dy, k) in [(0, -h * .78, 1.0), (-h * .22, -h * .6, .78), (h * .22, -h * .62, .8)]:
        blob(x + dx, base + dy, cr * k, G, op, 1.3)
        for _ in range(5):  # barg shtrixlari
            a = random.uniform(0, 2 * math.pi); r = cr * k * random.uniform(.2, .7); px, py = x + dx + r * math.cos(a), base + dy + r * math.sin(a)
            path(f"M{f(px)} {f(py)} q{f(wob(5)+4)} {f(wob(4)-4)} {f(wob(6)+6)} {f(wob(3))}", G, op * .8, 1)
    if fruit:
        for _ in range(7):
            a = random.uniform(0, 2 * math.pi); r = cr * random.uniform(.3, .85); px, py = x + r * math.cos(a), base - h * .74 + r * math.sin(a) * .9
            blob(px, py, 4.2, K, op, 1.1, 1)
def vineyard(x0, x1, y0, rows, slope, op=.075):
    """Tokzor: ustunlar va simlar (perspektivada qatorlar)"""
    for i in range(rows):
        t = i / max(rows - 1, 1); y = y0 + t * 70; xa = x0 + slope * t * 40; xb = x1 - slope * t * 40
        line(xa, y, xb, y + 6, G, op, 1.1, 1.5)
        steps = int((xb - xa) / 38)
        for s in range(steps + 1):
            px = xa + (xb - xa) * s / max(steps, 1); py = y + 6 * s / max(steps, 1)
            line(px, py, px + wob(1), py - 26 - t * 8, K, op * .9, 1.1, .5)
            if s % 2 == 0: blob(px + 8, py - 10 - t * 3, 6 + t * 2, G, op, 1, 1)
def furrows(x0, x1, y0, y1, n, op=.06):
    for i in range(n):
        t = i / (n - 1); y = y0 + (y1 - y0) * t
        xs = x0 + (1 - t) * 40; xe = x1 - (1 - t) * 40
        path(f"M{f(xs)} {f(y)} Q{f((xs+xe)/2)} {f(y-6-t*5)} {f(xe)} {f(y+wob(2))}", G, op, 1.1)
def warehouse(cx, base, w, h, op=.09):
    x0, x1 = cx - w / 2, cx + w / 2
    path(f"M{f(x0)} {f(base)} L{f(x0)} {f(base-h)} L{f(cx)} {f(base-h-h*.34)} L{f(x1)} {f(base-h)} L{f(x1)} {f(base)} Z", K, op, 1.6)
    line(x0 - 6, base - h + 3, cx, base - h - h * .38, K, op, 1.2, .4); line(x1 + 6, base - h + 3, cx, base - h - h * .38, K, op, 1.2, .4)
    dw = w * .22; path(f"M{f(cx-dw/2)} {f(base)} L{f(cx-dw/2)} {f(base-h*.55)} L{f(cx+dw/2)} {f(base-h*.55)} L{f(cx+dw/2)} {f(base)}", K, op, 1.3)
    for k in range(1, 4): line(cx - dw / 2, base - h * .55 + k * h * .14, cx + dw / 2, base - h * .55 + k * h * .14, K, op * .8, 1)
    for off in (-w * .33, w * .33):
        path(f"M{f(cx+off-14)} {f(base-h*.62)} h28 v18 h-28 Z", K, op, 1.1); line(cx + off, base - h * .62, cx + off, base - h * .62 + 18, K, op * .8, 1)
    # silos / tegirmon minorasi
    for sx, sh in ((x1 + 34, h * 1.25), (x1 + 78, h * 1.05)):
        path(f"M{f(sx-20)} {f(base)} L{f(sx-20)} {f(base-sh)} Q{f(sx)} {f(base-sh-20)} {f(sx+20)} {f(base-sh)} L{f(sx+20)} {f(base)}", K, op, 1.4)
        for k in range(1, 5): line(sx - 20, base - sh * k / 5, sx + 20, base - sh * k / 5 + 3, K, op * .7, 1)
    line(x1 + 20, base - h * .8, x1 + 34 - 20, base - h * .8, K, op * .8, 1.2)
def truck(x, y, s, op=.09):
    path(f"M{f(x)} {f(y)} h{f(46*s)} v{f(-22*s)} h{f(-46*s)} Z", K, op, 1.3)  # kuzov
    path(f"M{f(x+46*s)} {f(y)} h{f(20*s)} v{f(-12*s)} l{f(-8*s)} {f(-8*s)} h{f(-12*s)} Z", K, op, 1.3)  # kabina
    for wx in (x + 10 * s, x + 36 * s, x + 58 * s): blob(wx, y + 3 * s, 5 * s, K, op, 1.2, 1)
    for k in range(1, 4): line(x + k * 11 * s, y, x + k * 11 * s, y - 22 * s, K, op * .7, 1, .3)

def city(x0, base, op=.075):
    """Uzoqdagi shahar silueti: ufqda past-baland binolar (yo'l oxirida)"""
    x = x0
    for w, h in [(16, 26), (12, 40), (20, 30), (14, 52), (18, 34), (12, 24), (22, 44), (14, 30)]:
        path(f"M{f(x)} {f(base)} v{f(-h)} h{f(w)} v{f(h)}", K, op, 1.1)
        for k in range(1, int(h // 10)): line(x + 3, base - k * 10, x + w - 3, base - k * 10, K, op * .7, .9, .2)
        x += w + random.uniform(3, 7)
def cloud(cx, cy, s, op=.07):
    for dx, dy, r in [(-30, 4, 16), (-8, -6, 22), (18, -2, 18), (38, 6, 13)]:
        path(f"M{f(cx+(dx-r)*s)} {f(cy+dy*s)} a{f(r*s)} {f(r*s)} 0 0 1 {f(2*r*s)} 0", K, op, 1.2)
    line(cx - 46 * s, cy + 12 * s, cx + 54 * s, cy + 12 * s, K, op, 1.2, .5)
def birds(x, y, op=.08):
    for dx, dy, k in [(0, 0, 1), (34, 12, .8), (-30, 16, .7)]:
        path(f"M{f(x+dx)} {f(y+dy)} q{f(7*k)} {f(-8*k)} {f(14*k)} 0 q{f(7*k)} {f(-8*k)} {f(14*k)} 0", K, op, 1.2)
# ---------- sahna ----------
horizon = 470
# ufq tepaliklari va uzoq daraxt qatori
path(f"M0 {horizon-30} Q220 {horizon-70} 420 {horizon-34} T860 {horizon-40} T1260 {horizon-62} T1600 {horizon-36}", G, .07, 1.4)
path(f"M0 {horizon-8} Q300 {horizon-40} 640 {horizon-12} T1240 {horizon-22} T1600 {horizon-8}", K, .06, 1.2)
for x in range(30, 1600, 46):
    if 560 < x < 1040: continue
    h = random.uniform(26, 44); blob(x + wob(6), horizon - 24 - h * .3, h * .38, G, .06, 1.1, 1)
# uzoq ekin dalalari
furrows(40, 560, horizon + 4, horizon + 120, 11, .06); furrows(1040, 1560, horizon + 4, horizon + 120, 11, .06)
furrows(540, 1060, horizon + 2, horizon + 40, 4, .05)
city(878, horizon + 2, .075)
cloud(300, 190, 1.1); cloud(1240, 140, 1.3); cloud(760, 90, .8, .06); birds(1010, 230); birds(520, 270, .07)
path('M120 70 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0', K, .06, 1.1)
# o'rtadagi agro-ombor va silos
warehouse(800, horizon + 6, 160, 62, .09)
# yo'l: yaqin pastdan ufqqa, silliq egri chiziq (daladan shaharga)
road_l = f"M{f(560)} {H} C 640 640 700 560 770 {horizon+14}"; road_r = f"M{f(1040)} {H} C 960 640 900 560 832 {horizon+14}"
path(road_l, K, .085, 1.8); path(road_r, K, .085, 1.8)
path(f"M800 {H} C 800 640 800 560 801 {horizon+14}", K, .06, 1.1)
for k in range(1, 9):  # markaziy uzuq chiziq
    t0, t1 = k / 9, (k + .45) / 9; y0 = H - (H - horizon - 14) * (t0 ** .8); y1 = H - (H - horizon - 14) * (t1 ** .8)
    path(f"M{f(800+(1-t0)*0)} {f(y0)} L{f(800)} {f(y1)}", K, .07, 1.2)
truck(842, horizon + 108, .62, .09)
# yo'l bo'yidagi ustunlar
for k in range(7):
    t = k / 7; y = horizon + 30 + (H - horizon - 30) * (t ** 1.6); xl = 770 - (770 - 560) * (t ** 1.4) - 24; xr = 832 + (1040 - 832) * (t ** 1.4) + 24
    for xx in (xl, xr): line(xx, y, xx, y - 14 - 22 * t, K, .07, 1.1, .4)
# chap va o'ng chet: mevali bog' daraxtlari va tokzorlar
vineyard(30, 470, 560, 5, 1.0); vineyard(1130, 1570, 560, 5, 1.0)
for x, b, h in [(70, 600, 250), (190, 560, 190), (330, 575, 215), (440, 540, 150), (1140, 540, 150), (1250, 575, 215), (1400, 560, 190), (1530, 600, 250)]:
    tree(x, b, h, True, .085)
for x, b, h in [(20, 700, 200), (1580, 700, 200), (150, 720, 150), (1450, 720, 150)]:
    tree(x, b, h, False, .07)
# yer bo'ylab o't shtrixlari
for _ in range(120):
    x = random.choice([random.uniform(0, 520), random.uniform(1080, 1600)]); y = random.uniform(horizon + 120, H); l = random.uniform(5, 12)
    path(f"M{f(x)} {f(y)} q{f(wob(3))} {f(-l*.6)} {f(wob(5)+2)} {f(-l)}", G, .06, 1)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice" fill="none" '
       f'stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Agro sketch"><title>AgrarGo: bog\', dala, ombor va yo\'l (eskiz)</title>\n' + "\n".join(out) + '\n</svg>\n')
open("images/hero-sketch.svg", "w").write(svg)
print(len(svg) // 1024, "KB,", len(out), "elements")
