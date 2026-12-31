#!/usr/bin/env python3
"""產生逃生演練教材（lessons/evac/）：目錄 evac.txt 與四廳院單元 evac-oh／evac-ph／evac-ch／evac-rh。

內容依《2026 前台領航員 廳院逃生演練》簡報第一章（認識場館）與第五章（四廳院逃生路線）。
每頁固定：白天 10:00、彩色＋線（lw 6 粗線條）、逃生狀態開啟（逃生梯變紅、梯間牆隱藏）、不顯示人車。
平面圖層（@svg）由本程式依模型座標（Fusion cm）畫：逃生梯、收票口／出口、往集合點的箭頭、集合點。
箭頭是示意路徑（依模型物件位置推算），要精修可在網頁「下載平面底圖」後用 Illustrator 改 SVG。

用法：python3 tools/evac_lessons.py   （在 repo 根目錄執行，覆寫 lessons/evac/ 裡本程式產生的檔案）
"""
import base64, json, math, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lessons', 'evac')
TOD = 600            # 10:00 白天
LW = 6               # 線條粗細（設定滑桿最大值）
STYLE = 'colorline'  # 彩色＋線
YEL, YEL_D = '#f2b400', '#5c4300'   # 觀眾動線（簡報的黃色箭頭）
BLUE = '#0b6fd6'                    # 輪椅動線
GREEN = '#00a050'                   # 集合點
STAIR = '#e0261b'                   # 逃生梯（與網頁逃生狀態同色）
HALLC = {'OH': '#e50012', 'PH': '#0072be', 'CH': '#c9a400', 'RH': '#e98b19'}
DEF_FLOORS = {'OH': '1F', 'CH': '1F', 'RH': '1F', 'PH': '1F'}
SITE_FRAME = [-4000, 2000, 36000, 30000]

# 三個戶外集合點（簡報第 5 頁）
ASM = {
    1: ((14600, 26000), '北側'),
    2: ((26700, 8800), '東南側'),
    3: ((7300, 5900), '南側（圓石）'),
}


# ---------- 簡報代碼 ----------
def code(c, t, mode='plaza', halls=None, labels=True):
    h = dict(DEF_FLOORS); h.update(halls or {})
    s = {'v': 2, 'c': [round(v) for v in c], 't': [round(v) for v in t], 'm': mode, 'h': h,
         'ui': {'labels': labels, 'clock': False, 'weather': False, 'traffic': False, 'festival': False, 'escape': True},
         'style': STYLE, 'lw': LW, 'proj': 'persp', 'tod': TOD, 'card': None}
    return 'NKCA1:' + base64.b64encode(json.dumps(s, ensure_ascii=False, separators=(',', ':')).encode()).decode()


def view(cx, cy, z, size, az=-20, el=52, shift=(-0.10, -0.05)):
    """鏡頭：看 (cx, cy, z)，距離約 size 的 1.3 倍；az＝從南方往西偏的角度，el＝俯角。
    目標點往西南偏一點，讓建築落在畫面右上（左下是文字框）。"""
    d = size * 1.3
    tx, ty = cx + shift[0] * d, cy + shift[1] * d
    a, e = math.radians(az), math.radians(el)
    c = (tx + math.sin(a) * math.cos(e) * d, ty - math.cos(a) * math.cos(e) * d, z + math.sin(e) * d)
    return c, (tx, ty, z)


# ---------- SVG 平面圖層 ----------
class Svg:
    def __init__(self, frame, scale=1.0):
        self.f, self.k, self.el = frame, scale, []

    def p(self, x, y):
        return x - self.f[0], self.f[3] - y

    def pts(self, ps):
        return ' '.join('%d,%d' % self.p(*q) for q in ps)

    def arrow(self, ps, color=YEL, dash=False, w=70):
        w *= self.k
        (x1, y1), (x2, y2) = self.p(*ps[-2]), self.p(*ps[-1])
        a = math.atan2(y2 - y1, x2 - x1); L = w * 3.2
        hx, hy = x2 - math.cos(a) * L * 0.8, y2 - math.sin(a) * L * 0.8
        body = [self.p(*q) for q in ps[:-1]] + [(hx, hy)]
        bp = ' '.join('%d,%d' % q for q in body)
        da = ' stroke-dasharray="%d %d"' % (w * 2.2, w * 1.4) if dash else ''
        head = '%d,%d %d,%d %d,%d' % (x2, y2, x2 - math.cos(a - 0.5) * L, y2 - math.sin(a - 0.5) * L, x2 - math.cos(a + 0.5) * L, y2 - math.sin(a + 0.5) * L)
        edge = YEL_D if color == YEL else '#ffffff'
        self.el.append(f'<polyline points="{bp}" fill="none" stroke="{edge}" stroke-width="{w * 1.6:.0f}" stroke-linejoin="round" stroke-linecap="round" opacity=".55"{da}/>')
        self.el.append(f'<polyline points="{bp}" fill="none" stroke="{color}" stroke-width="{w:.0f}" stroke-linejoin="round" stroke-linecap="round"{da}/>')
        self.el.append(f'<polygon points="{head}" fill="{color}" stroke="{edge}" stroke-width="{w * 0.3:.0f}" stroke-linejoin="round"/>')

    def pill(self, x, y, text, color, dy=0, dx=0, fs=230, dot=True):
        """標籤：在 (x, y) 畫圓點，標籤框放在偏移 (dx, dy) cm 處，中間連一條線。"""
        fs *= self.k
        px, py = self.p(x, y); qx, qy = px + dx * self.k, py - dy * self.k
        w = sum(fs * (0.58 if ord(ch) < 128 else 1.0) for ch in text) + fs * 1.1; h = fs * 1.6
        if dot:
            if dx or dy:
                self.el.append(f'<line x1="{px:.0f}" y1="{py:.0f}" x2="{qx:.0f}" y2="{qy:.0f}" stroke="{color}" stroke-width="{fs * 0.16:.0f}"/>')
            self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{fs * 0.42:.0f}" fill="{color}" stroke="#fff" stroke-width="{fs * 0.14:.0f}"/>')
        self.el.append(f'<rect x="{qx - w / 2:.0f}" y="{qy - h / 2:.0f}" width="{w:.0f}" height="{h:.0f}" rx="{h / 2:.0f}" fill="{color}" stroke="#fff" stroke-width="{fs * 0.12:.0f}"/>')
        self.el.append(f'<text x="{qx:.0f}" y="{qy + fs * 0.36:.0f}" font-size="{fs:.0f}" fill="#fff" text-anchor="middle" font-weight="700" font-family="Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif">{text}</text>')

    def stair(self, x, y, text, dx=0, dy=600, ban=False):
        self.pill(x, y, text, '#6b7077' if ban else STAIR, dx=dx, dy=dy, fs=200)
        if ban:   # 禁止符號：非優先使用
            px, py = self.p(x, y); r = 260 * self.k
            self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{r:.0f}" fill="none" stroke="#d93025" stroke-width="{r * 0.28:.0f}"/>')
            self.el.append(f'<line x1="{px - r * 0.7:.0f}" y1="{py - r * 0.7:.0f}" x2="{px + r * 0.7:.0f}" y2="{py + r * 0.7:.0f}" stroke="#d93025" stroke-width="{r * 0.28:.0f}"/>')

    def exit(self, x, y, text, dx=0, dy=-650):
        self.pill(x, y, text, '#1f6f43', dx=dx, dy=dy, fs=210)

    def assembly(self, n, big=1.0):
        (x, y), name = ASM[n]
        px, py = self.p(x, y); r = 520 * self.k * big
        self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{r * 1.9:.0f}" fill="rgba(0,160,80,.16)" stroke="{GREEN}" stroke-width="{r * 0.12:.0f}" stroke-dasharray="{r * 0.5:.0f} {r * 0.3:.0f}"/>')
        self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{r:.0f}" fill="{GREEN}" stroke="#fff" stroke-width="{r * 0.14:.0f}"/>')
        self.el.append(f'<text x="{px:.0f}" y="{py + r * 0.42:.0f}" font-size="{r * 1.2:.0f}" fill="#fff" text-anchor="middle" font-weight="700" font-family="Roboto, sans-serif">{n}</text>')
        self.pill(x, y, f'集合點 {n}　{name}', GREEN, dy=-r * 2.5 / self.k, fs=300 * big, dot=False)

    def ring(self, x, y, r, color, text=None):
        px, py = self.p(x, y); rr = r * self.k
        self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{rr:.0f}" fill="none" stroke="{color}" stroke-width="{rr * 0.05:.0f}" stroke-dasharray="{rr * 0.16:.0f} {rr * 0.08:.0f}"/>')
        if text:
            self.pill(x, y, text, color, dy=r * 0.62, fs=330 * self.k / self.k, dot=False)

    def save(self, name):
        w, h = self.f[2] - self.f[0], self.f[3] - self.f[1]
        body = '\n'.join(self.el)
        open(os.path.join(OUT, name), 'w', encoding='utf-8').write(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w // 10}" height="{h // 10}">\n'
            f'<!-- 由 tools/evac_lessons.py 產生；模型範圍 {",".join(map(str, self.f))}（cm，北朝上） -->\n{body}\n</svg>\n')
        return name


def svgline(name, frame, z):
    return f'@svg {name} {",".join(map(str, frame))} z={z}'


# ---------- 各廳院資料（Fusion cm） ----------
# 逃生梯、出口位置取自模型物件（EmergencyStair_xx、CHnF_EscapeStairxx、RH1F_EscapeStair、Opera_Entry、BoxOffice、Door1F_Dxx）
HALLS = {
    'OH': dict(name='歌劇院', c=(13600, 16700), size=9000, asm=1, frame=[6500, 11500, 21500, 28000],
               stairs={'W': (10835, 17000), 'E': (15895, 17468)},
               exits={'W': (9760, 17130), 'E': (17330, 16900)}),
    'PH': dict(name='戲劇院', c=(6300, 15000), size=8200, asm=3, frame=[500, 3500, 12500, 20500],
               stairs={'W': (3850, 15580), 'E': (8600, 15600)},
               exits={'W2': (3455, 15580), 'E2': (8950, 16700), 'M1': (6620, 11950)}),
    'CH': dict(name='音樂廳', c=(20900, 12500), size=7600, asm=2, frame=[16000, 5500, 29000, 17500],
               stairs={'W': (18170, 12140), 'E': (23714, 12168), 'N': (21000, 15740)},
               exits={'W': (18530, 11180), 'E': (24600, 9700)}),
    'RH': dict(name='表演廳', c=(21200, 20100), size=5600, asm=1, frame=[12500, 16000, 26000, 28000],
               stairs={'S': (19258, 19844)},
               exits={'M': (19400, 18660), 'N': (19800, 21500), 'G': (24700, 18674)}),
}


def page(lines, c, t, mode='plaza', halls=None, labels=True):
    return [code(c, t, mode, halls, labels)] + lines + ['']


LEGEND = '圖例：紅色＝逃生梯（模型已切到逃生狀態）、黃色箭頭＝觀眾動線、藍色虛線＝輪椅動線、綠色＝戶外集合點。'
ENDNOTE = '平面箭頭為示意路徑，實際動線以現場指示與值班經理指揮為準。'


def site_page_svg(hid):
    """單元第 1 頁：全區俯視，標出本廳院與它的集合點。"""
    H = HALLS[hid]; s = Svg(SITE_FRAME, 1.6)
    for k, h in HALLS.items():
        if k != hid: s.ring(*h['c'], h['size'] * 0.55, '#9aa0a6')
    s.ring(*H['c'], H['size'] * 0.6, HALLC[hid])
    (ax, ay), _ = ASM[H['asm']]
    s.arrow([H['c'], (ax, ay)], HALLC[hid], dash=True, w=120)
    s.assembly(H['asm'], 1.3)
    return s.save(f'{hid.lower()}_site.svg')


def site_cam():
    return (15000, -4500, 26000), (15000, 15200, 0)


# ---------- 目錄（第一章：認識場館） ----------
def build_index():
    s = Svg(SITE_FRAME, 1.6)
    for k, h in HALLS.items():
        s.ring(*h['c'], h['size'] * 0.6, HALLC[k], f'{k}　{h["name"]}')
    s.save('halls.svg')
    a = Svg(SITE_FRAME, 1.6)
    for k, h in HALLS.items():
        (ax, ay), _ = ASM[h['asm']]
        a.ring(*h['c'], h['size'] * 0.6, HALLC[k])
        a.arrow([h['c'], (ax, ay)], HALLC[k], dash=True, w=120)
    for n in ASM: a.assembly(n, 1.3)
    a.save('assembly_points.svg')
    c, t = site_cam()
    L = ['// 逃生演練（網址 ?course=evac）：目錄＋第一章「認識場館」。各廳院單元：evac-oh 歌劇院、evac-ph 戲劇院、evac-ch 音樂廳、evac-rh 表演廳',
         '// 由 tools/evac_lessons.py 產生；要改文字或箭頭，改程式後重新執行（或直接改這幾個 txt／svg）', '']
    L += page(['# 廳院逃生演練', '## 前台領航員線上課程',
               '搭配立體模型，認識四個廳院的位置、各樓層逃生路線與戶外集合點。',
               '先看「認識場館」兩頁，再選擇要學習的廳院。按下一頁或鍵盤 → 繼續。'],
              (15000, -9000, 21000), (15000, 15000, 0))
    L += page(['# 四廳院位置', '## 01 認識場館',
               '歌劇院（OH）在中央，戲劇院（PH）在西，音樂廳（CH）與表演廳（RH）在東。',
               '模型已切到逃生狀態：紅色是逃生梯。', '@svg halls.svg'], c, t)
    L += page(['# 逃出來之後，往這三個集合點', '## 01 認識場館',
               '① 北側：歌劇院、表演廳、營運辦公室',
               '② 東南側：音樂廳',
               '③ 南側（圓石）：戲劇院、入口大廳、榕樹廣場、樹冠大廳', '@svg assembly_points.svg'], c, t)
    L += page(['# 先學會看圖', '## 05 四廳院逃生路線　讀圖方式',
               '紅色樓梯：逃生梯（模型的逃生狀態）', '黃色箭頭：觀眾往外走的方向', '藍色虛線：輪椅動線與等待區',
               '綠色圓圈：戶外集合點', '灰色加禁止符號：非優先使用',
               '每一頁可以自由拖曳、縮放模型；按上一頁／下一頁會回到教材視角。'], c, t)
    L += page(['# 選擇廳院', '## 05 四廳院逃生路線',
               '每個廳院從最高樓層往下，一層一層看逃生路線。',
               '@course evac-oh 歌劇院', '@course evac-ph 戲劇院', '@course evac-ch 音樂廳', '@course evac-rh 表演廳'],
              (15000, -9000, 21000), (15000, 15000, 0))
    open(os.path.join(OUT, 'evac.txt'), 'w', encoding='utf-8').write('\n'.join(L))


def nav_links(hid):
    order = ['OH', 'PH', 'CH', 'RH']
    out = ['@course evac 回到目錄']
    for k in order:
        if k != hid: out.append(f'@course evac-{k.lower()} {HALLS[k]["name"]}')
    return out


def intro(hid, rows, exitfl, wheel):
    H = HALLS[hid]; c, t = site_cam()
    L = [f'// 逃生演練：{H["name"]}（網址 ?course=evac-{hid.lower()}）。由 tools/evac_lessons.py 產生', '']
    (ax, ay), aname = ASM[H['asm']]
    L += page([f'# {H["name"]}　{hid}', '## 認識位置與集合點',
               f'集合點：{["", "①", "②", "③"][H["asm"]]} {aname}', f'出口樓層：{exitfl}', f'輪椅席：{wheel}',
               '@svg ' + site_page_svg(hid)], c, t)
    vc, vt = view(*H['c'], 0, H['size'] * 1.15, el=40)
    L += page([f'# {H["name"]}路線總表', '## 05 四廳院逃生路線'] + rows + [LEGEND], vc, vt)
    return L


def floor_page(hid, fl, z, title, lines, svg, mode='plaza', size=None, center=None, el=52):
    H = HALLS[hid]
    vc, vt = view(*(center or H['c']), z, size or H['size'], el=el)
    return page([f'# {title}', f'## 05 四廳院逃生路線　{H["name"]}'] + lines + [svgline(svg, H['frame'], z + 150)], vc, vt, mode, {hid: fl})


def b2_page(hid, lines):
    H = HALLS[hid]
    vc, vt = view(*H['c'], -800, H['size'] * 1.2, el=55)
    return page([f'# {H["name"]} B2：夥伴與同仁動線', f'## 05 四廳院逃生路線　{H["name"]}'] + lines, vc, vt, 'b2')


def end_page(hid, extra):
    H = HALLS[hid]; (ax, ay), aname = ASM[H['asm']]
    cx, cy = (H['c'][0] + ax) / 2, (H['c'][1] + ay) / 2
    span = math.hypot(H['c'][0] - ax, H['c'][1] - ay) + H['size']
    vc, vt = view(cx, cy, 300, span * 0.85, el=50, shift=(-0.08, -0.04))
    return page([f'# 到集合點清點人數', f'## {H["name"]} → 集合點 {["", "①", "②", "③"][H["asm"]]} {aname}'] + extra +
                ['重點：說話和動作要清楚；場內 → 場外、高樓層 → 低樓層；小跑步到集合點；有人受困，馬上通知值班經理並說清楚地點。', ENDNOTE] +
                nav_links(hid) + ['@svg ' + f'{hid.lower()}_site.svg'], vc, vt)


# ---------- 歌劇院 ----------
def build_oh():
    H = HALLS['OH']; F = H['frame']; S, E = H['stairs'], H['exits']
    (ax, ay), _ = ASM[1]

    def base(z, stairs=True):
        s = Svg(F)
        if stairs:
            s.stair(*S['W'], '西側逃生梯', dx=-900, dy=700)
            s.stair(*S['E'], '東側逃生梯', dx=500, dy=900)
        return s

    rows = ['4 樓：17、19 號門 → 西側逃生梯下 2 樓西口；18、20 號門 → 逃生梯下 3 樓，再走前方逃生梯下 2 樓東口',
            '3 樓：11、13、15 號門 → 西側逃生梯（11 號門旁）下 2 樓西口；12、14、16 號門 → 逃生梯（12 號門旁）下 2 樓東口',
            '3 樓夾層：9 號門往下到 2 樓大廳西口；10 號門往下到東口',
            '2 樓大廳：5、7 號門往西口收票口；6、8 號門往東口收票口',
            '2 樓夾層、1 樓：1、3 號門往上到 2 樓大廳西口；2、4 號門往上到東口',
            '輪椅席 14 位（1 樓）：1 號門到營運辦公室（西）、2 號門到演職員出入口（東）',
            'B2：夥伴出 B2 收票口，往左前方逃生門逃生']
    L = intro('OH', rows, '2 樓大廳東、西口收票口', '1 樓 14 位')

    s = base(1700)
    s.arrow([(12400, 15000), (11300, 16000), (S['W'][0] + 250, S['W'][1] - 250)])
    s.arrow([(14800, 15000), (15600, 16200), (S['E'][0], S['E'][1] - 300)])
    s.save('oh_4f.svg')
    L += floor_page('OH', '4F', 1700, '歌劇院 4 樓',
                    ['17、19 號門：由西側逃生梯往下至 2 樓，西口收票口。',
                     '18、20 號門：由逃生梯往下至 3 樓，再走前方逃生梯往下到 2 樓，東口收票口。',
                     '引導觀眾向下移動，留意視線死角。'], 'oh_4f.svg')

    s = base(1100)
    s.arrow([(12300, 14500), (11200, 15800), (S['W'][0] + 250, S['W'][1] - 250)])
    s.arrow([(14900, 14500), (15700, 16100), (S['E'][0], S['E'][1] - 300)])
    s.save('oh_3f.svg')
    L += floor_page('OH', '3F', 1100, '歌劇院 3 樓',
                    ['11、13、15 號門：由西側逃生梯（11 號門旁）往下至 2 樓，西口收票口。',
                     '12、14、16 號門：由逃生梯（12 號門旁）往下至 2 樓，東口收票口。',
                     '引導觀眾向下移動，留意視線死角；西側逃生梯也可以逃。'], 'oh_3f.svg')

    s = base(800, stairs=False)
    s.arrow([(11900, 15200), (10600, 16300), (E['W'][0] + 300, E['W'][1])])
    s.arrow([(15300, 15200), (16600, 16300), (E['E'][0] - 300, E['E'][1])])
    s.exit(*E['W'], '西口收票口', dx=-300); s.exit(*E['E'], '東口收票口', dx=300)
    s.save('oh_3m.svg')
    L += floor_page('OH', '3F', 800, '歌劇院 3 樓夾層',
                    ['9 號門往下至 2 樓大廳，西口收票口。', '10 號門往下至 2 樓大廳，東口收票口。',
                     '9、10 號門的觀眾往下，從 2 樓逃生。'], 'oh_3m.svg', el=48)

    s = base(500)
    s.exit(*E['W'], '西口收票口', dx=-400); s.exit(*E['E'], '東口收票口', dx=400)
    s.arrow([(11800, 14600), (10600, 15900), (E['W'][0] + 250, E['W'][1] - 50)])
    s.arrow([(15400, 14600), (16700, 15800), (E['E'][0] - 250, E['E'][1] - 50)])
    s.arrow([(E['W'][0] - 200, E['W'][1]), (9200, 17500), (9200, 23400), (ax - 900, ay - 300)])
    s.arrow([(E['E'][0] + 200, E['E'][1]), (18300, 17400), (18300, 23400), (ax + 900, ay - 300)])
    s.assembly(1)
    s.save('oh_2f.svg')
    L += floor_page('OH', '2F', 500, '歌劇院 2 樓大廳',
                    ['5、7 號門：往西口收票口逃生。', '6、8 號門：往東口收票口逃生。',
                     '出收票口後往北側集合點 ①。', '引導出口，留意西側逃生梯下來的觀眾。'], 'oh_2f.svg',
                    size=15000, center=(13600, 20000), el=55)

    s = base(0, stairs=False)
    s.arrow([(12000, 14200), (10700, 15500), (E['W'][0] + 600, E['W'][1] - 300)])
    s.arrow([(15200, 14200), (16500, 15400), (E['E'][0] - 600, E['E'][1] - 300)])
    s.exit(*E['W'], '往上：2 樓西口', dx=-300, dy=-800); s.exit(*E['E'], '往上：2 樓東口', dx=300, dy=-800)
    s.save('oh_1f.svg')
    L += floor_page('OH', '1F', 0, '歌劇院 1 樓與 2 樓夾層',
                    ['1、3 號門：往上至 2 樓大廳，西口收票口。', '2、4 號門：往上至 2 樓大廳，東口收票口。',
                     '引導觀眾向上移動，留意視線死角。'], 'oh_1f.svg')

    s = Svg(F)
    s.arrow([(12200, 15300), (10600, 18800), (9000, 20600)], BLUE, dash=True)
    s.pill(8300, 21000, '營運辦公室（西）', BLUE, dot=False, fs=210)
    s.arrow([(15000, 15300), (17200, 17200), (20800, 17400)], BLUE, dash=True)
    s.pill(21000, 17400, '往演職員出入口（東）', BLUE, dot=False, dx=1900, fs=210)
    s.save('oh_1f_wheel.svg')
    L += floor_page('OH', '1F', 0, '歌劇院 1 樓：輪椅席動線',
                    ['輪椅席 14 位。', '1 號門（西）：走後台動線到營運辦公室。', '2 號門（東）：經後台後演室到演職員出入口。',
                     '留意視線死角。'], 'oh_1f_wheel.svg', size=12000)

    L += b2_page('OH', ['夥伴出 B2 收票口，往左前方逃生門逃生。'])
    L += end_page('OH', ['西口、東口出來的觀眾都往北側集合點 ①。'])
    open(os.path.join(OUT, 'evac-oh.txt'), 'w', encoding='utf-8').write('\n'.join(L))


# ---------- 戲劇院 ----------
def build_ph():
    H = HALLS['PH']; F = H['frame']; S, E = H['stairs'], H['exits']
    (ax, ay), _ = ASM[3]

    def base():
        s = Svg(F)
        s.stair(*S['W'], '西側逃生梯', dx=-700, dy=900)
        s.stair(*S['E'], '東側逃生梯', dx=700, dy=900)
        return s

    rows = ['3 樓：7、9 號門從 7 號門旁逃生門往下；8、10 號門從 8 號門旁逃生門往下，都到 2 樓逃生出口',
            '2 樓：3、5 號門從 3 號門旁逃生門；4、6 號門從 4 號門旁逃生門，直接到 2 樓逃生出口',
            '1 樓：1、2 號門從 1 樓主收票口逃生',
            '輪椅席：2 樓 10 位統一走 4 號門旁逃生門（3 號門逃生門有樓梯）；3 樓 3 位在單號側逃生出口內空間等待救援',
            'B2：同仁從逃生門上 2 樓逃生；輪椅觀眾引導往車道離場']
    L = intro('PH', rows, '1 樓主收票口、2 樓逃生出口', '2 樓 10 位、3 樓 3 位')

    s = base()
    s.arrow([(5000, 13300), (4100, 14600), (S['W'][0], S['W'][1] - 350)])
    s.arrow([(7600, 13300), (8400, 14600), (S['E'][0], S['E'][1] - 350)])
    s.save('ph_3f.svg')
    L += floor_page('PH', '3F', 1170, '戲劇院 3 樓',
                    ['7、9 號門：從 7 號門旁逃生門往下至 2 樓逃生出口。',
                     '8、10 號門：從 8 號門旁逃生門往下至 2 樓逃生出口。',
                     '輪椅席 3 席：在 3 樓單號側逃生出口內空間等待救援，並通報值班經理。',
                     '引導觀眾往下移動，留意視線死角。'], 'ph_3f.svg')

    s = base()
    s.arrow([(5000, 13000), (4100, 14400), (S['W'][0], S['W'][1] - 350)])
    s.arrow([(7600, 13000), (8400, 14400), (S['E'][0], S['E'][1] - 350)])
    s.exit(*E['W2'], '2 樓逃生出口', dx=-900, dy=-900); s.exit(*E['E2'], '2 樓逃生出口', dx=900, dy=600)
    s.arrow([(E['W2'][0] - 150, E['W2'][1]), (2300, 15300), (2300, 9000), (ax - 900, ay + 300)])
    s.arrow([(E['E2'][0] + 150, E['E2'][1]), (9900, 16000), (9900, 9000), (ax + 900, ay + 300)])
    s.assembly(3)
    s.save('ph_2f.svg')
    L += floor_page('PH', '2F', 450, '戲劇院 2 樓',
                    ['3、5 號門：從 3 號門旁逃生門到 2 樓逃生出口。', '4、6 號門：從 4 號門旁逃生門到 2 樓逃生出口。',
                     '輪椅席 10 席：統一由 4 號門旁逃生門逃生（3 號門逃生門有樓梯）。',
                     '出來後往南側集合點 ③。'], 'ph_2f.svg', size=13000, center=(6300, 11500), el=58)

    s = Svg(F)
    s.exit(*E['M1'], '1 樓主收票口', dx=1500, dy=0)
    s.arrow([(6300, 14200), (6400, 12600), (E['M1'][0], E['M1'][1] + 200)])
    s.arrow([(E['M1'][0] - 100, E['M1'][1] - 200), (6353, 10282), (6500, 8000), (ax - 300, ay + 650)])
    s.assembly(3)
    s.save('ph_1f.svg')
    L += floor_page('PH', '1F', 50, '戲劇院 1 樓',
                    ['1、2 號門：從 1 樓主收票口逃生，往南側集合點 ③。', '引導出口，留意視線死角。'], 'ph_1f.svg',
                    size=12000, center=(6300, 10500), el=58)

    L += b2_page('PH', ['同仁由逃生門上 2 樓逃出，留意視線死角。', '輪椅觀眾引導往車道離場。'])
    L += end_page('PH', ['1 樓主收票口、2 樓逃生出口出來的觀眾都往南側集合點 ③（圓石）。'])
    open(os.path.join(OUT, 'evac-ph.txt'), 'w', encoding='utf-8').write('\n'.join(L))


# ---------- 音樂廳 ----------
def build_ch():
    H = HALLS['CH']; F = H['frame']; S, E = H['stairs'], H['exits']
    (ax, ay), _ = ASM[2]

    def base(n_ban=True):
        s = Svg(F)
        s.stair(*S['W'], '西側逃生梯', dx=-900, dy=700)
        s.stair(*S['E'], '東側逃生梯', dx=900, dy=700)
        if n_ban: s.stair(*S['N'], '北側逃生梯（非優先，會進後台）', dy=800, ban=True)
        return s

    rows = ['3 樓：9、11、13、15 號門走西側逃生梯下 1 樓西口；10、12、14、16 號門走東側逃生梯下 1 樓東口',
            '2 樓：3、5、7 號門走 5 號門對面逃生出口下 1 樓；4、6、8 號門走 6 號門對面逃生出口下 1 樓東口',
            '1 樓：1 號門由西口收票口逃出；2 號門由東口收票口逃出',
            '輪椅席：2 樓 7、8 號門 9 席與 3、4 號門 6 席到逃生梯內等待區；3 樓 10 號門 3 席、12 號門 2 席到 3 樓大廳或梯內等待區',
            '北側逃生梯非優先使用（會進後台）',
            'B2：同仁由緊急逃生口上 1 樓，由東口收票口逃生；輪椅觀眾引導往車道離場']
    L = intro('CH', rows, '1 樓東、西口收票口', '2 樓 15 席、3 樓 5 席')

    s = base()
    s.arrow([(19600, 11000), (18700, 11600), (S['W'][0] + 200, S['W'][1] - 150)])
    s.arrow([(22200, 11000), (23200, 11600), (S['E'][0] - 200, S['E'][1] - 150)])
    s.save('ch_3f.svg')
    L += floor_page('CH', '3F', 1200, '音樂廳 3 樓',
                    ['9、11、13、15 號門：走西側逃生梯往下到 1 樓，西口收票口直接逃生。',
                     '10、12、14、16 號門：走東側逃生梯往下到 1 樓，東口收票口逃生。',
                     '引導觀眾使用東、西側逃生梯；北側逃生梯非優先使用（會進後台）。'], 'ch_3f.svg', mode='canopy')

    s = base()
    s.pill(S['W'][0] + 700, S['W'][1] - 500, '梯內等待區', BLUE, dx=900, dy=-500, fs=180)
    s.pill(S['E'][0] - 700, S['E'][1] - 500, '梯內等待區', BLUE, dx=-900, dy=-500, fs=180)
    s.pill(20900, 10300, '3 樓大廳等待區', BLUE, dy=-500, fs=180)
    s.save('ch_3f_wheel.svg')
    L += floor_page('CH', '3F', 1200, '音樂廳 3 樓輪椅等候區',
                    ['10 號門 3 席、12 號門 2 席，共 5 席。',
                     '引導輪椅觀眾到 3 樓大廳或逃生梯內等待區等候救援，並通報值班經理。'], 'ch_3f_wheel.svg', mode='canopy')

    s = base()
    s.arrow([(19500, 11300), (18800, 11700), (S['W'][0] + 200, S['W'][1] - 100)])
    s.arrow([(22300, 11300), (23100, 11700), (S['E'][0] - 200, S['E'][1] - 100)])
    s.save('ch_2f.svg')
    L += floor_page('CH', '2F', 720, '音樂廳 2 樓',
                    ['3、5、7 號門：走 5 號門對面逃生出口，下 1 樓直接逃生。',
                     '4、6、8 號門：走 6 號門對面逃生出口，下 1 樓東口收票口。',
                     '引導觀眾使用東、西側逃生梯；北側逃生梯非優先使用。'], 'ch_2f.svg')

    s = base(n_ban=False)
    s.pill(S['W'][0] + 700, S['W'][1] - 500, '梯內等待區', BLUE, dx=900, dy=-500, fs=180)
    s.pill(S['E'][0] - 700, S['E'][1] - 500, '梯內等待區', BLUE, dx=-900, dy=-500, fs=180)
    s.save('ch_2f_wheel.svg')
    L += floor_page('CH', '2F', 720, '音樂廳 2 樓輪椅等候區',
                    ['7、8 號門共 9 席；3、4 號門共 6 席。', '引導到逃生梯內等待區等候救援，並通報經理該區有輪椅觀眾等待救援。',
                     '4、5 號門外有緊急升降梯。'], 'ch_2f_wheel.svg')

    s = Svg(F)
    s.exit(*E['W'], '西口收票口', dx=-600, dy=-900); s.exit(*E['E'], '東口收票口', dx=300, dy=900)
    s.arrow([(19800, 11600), (E['W'][0] + 250, E['W'][1])])
    s.arrow([(22000, 11400), (23600, 10200), (E['E'][0] - 250, E['E'][1])])
    s.arrow([(E['W'][0] - 250, E['W'][1]), (17400, 11180), (17400, 7000), (25300, 7000), (ax - 700, ay - 300)])
    s.arrow([(E['E'][0] + 250, E['E'][1]), (ax - 200, ay + 650)])
    s.assembly(2)
    s.save('ch_1f.svg')
    L += floor_page('CH', '1F', 100, '音樂廳 1 樓',
                    ['1 號門：由西口收票口逃出，沿建築外圍繞到東南側集合點 ②。', '2 號門：由東口收票口逃出，往東南側集合點 ②。'],
                    'ch_1f.svg', size=11000, center=(22000, 10500), el=58)

    L += b2_page('CH', ['由緊急逃生口往上到 1 樓，由東口收票口逃生。', '輪椅觀眾引導往車道離場。'])
    L += end_page('CH', ['西口、東口出來的觀眾都到東南側集合點 ②。'])
    open(os.path.join(OUT, 'evac-ch.txt'), 'w', encoding='utf-8').write('\n'.join(L))


# ---------- 表演廳 ----------
def build_rh():
    H = HALLS['RH']; F = H['frame']; S, E = H['stairs'], H['exits']
    (ax, ay), _ = ASM[1]
    rows = ['2 樓：2、3 號門從 2 樓主收票口與北口逃生',
            '1 樓：1 號門上到 2 樓大廳，從主收票口或北口逃出（也可從 1 樓電梯旁逃生梯往上逃出）；座位單號側觀眾也可從左側逃生出口逃到東側警衛室',
            '輪椅席 6 位（1 樓）：一律從左側逃生出口逃到東側警衛室外']
    L = intro('RH', rows, '2 樓主收票口與北口', '1 樓 6 位')

    s = Svg(F)
    s.exit(*E['M'], '主收票口', dx=-700, dy=-800); s.exit(*E['N'], '北口', dx=600, dy=700)
    s.arrow([(20900, 19300), (E['M'][0] + 300, E['M'][1])])
    s.arrow([(20900, 20600), (E['N'][0] + 200, E['N'][1] - 200)])
    s.arrow([(E['M'][0] - 400, E['M'][1]), (18300, 18700), (18300, 23400), (ax + 900, ay - 300)])
    s.arrow([(E['N'][0] - 100, E['N'][1] + 200), (19300, 23500), (ax + 900, ay + 200)])
    s.assembly(1)
    s.save('rh_2f.svg')
    L += floor_page('RH', '2F', 500, '表演廳 2 樓',
                    ['2、3 號門：從 2 樓主收票口與北口逃生，往北側集合點 ①。', '引導出口，留意視線死角。'], 'rh_2f.svg',
                    size=10000, center=(18500, 22000), el=55)

    s = Svg(F)
    s.stair(*S['S'], '電梯旁逃生梯', dx=-900, dy=-700)
    s.arrow([(20600, 20300), (19900, 20000), (S['S'][0] + 250, S['S'][1])])
    s.arrow([(22300, 19500), (23600, 18800), (E['G'][0] - 200, E['G'][1])])
    s.arrow([(22600, 20400), (23800, 19400), (E['G'][0] - 300, E['G'][1] + 150)], BLUE, dash=True)
    s.pill(*E['G'], '左側逃生出口 → 東側警衛室', '#1f6f43', dx=-300, dy=-900, fs=200)
    s.save('rh_1f.svg')
    L += floor_page('RH', '1F', 0, '表演廳 1 樓',
                    ['1 號門：上到 2 樓大廳，從主收票口或北口逃出；也可以走電梯旁逃生梯往上。',
                     '座位單號側觀眾：可以走左側逃生出口到東側警衛室。',
                     '輪椅席 6 位：一律從左側逃生出口到東側警衛室外。', '留意視線死角。'], 'rh_1f.svg', size=7500, center=(21800, 19800))

    L += end_page('RH', ['主收票口、北口出來的觀眾往北側集合點 ①；從東側警衛室出來的觀眾由工作人員引導繞行到集合點。'])
    open(os.path.join(OUT, 'evac-rh.txt'), 'w', encoding='utf-8').write('\n'.join(L))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    build_index(); build_oh(); build_ph(); build_ch(); build_rh()
    print('ok', sorted(f for f in os.listdir(OUT)))
