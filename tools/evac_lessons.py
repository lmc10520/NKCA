#!/usr/bin/env python3
"""產生逃生演練教材（lessons/evac/）：目錄 evac.txt 與四廳院單元 evac-oh／evac-ph／evac-ch／evac-rh。

內容依《2026 前台領航員 廳院逃生演練》簡報第一章（認識場館）與第五章（四廳院逃生路線）。
每頁固定：白天 10:00、彩色＋線（線條粗細 1）、逃生狀態開啟（逃生梯變紅）、
不顯示既有標籤、周邊地景與人車，畫面只留教材自己的標示。
一頁只講一件事：樓層再依單號門／雙號門、輪椅席分頁；文字框最多兩三行。
平面圖層（@svg）依模型座標（Fusion cm）畫：逃生梯、收票口／出口、觀眾動線箭頭、集合點。
箭頭是示意路徑，要精修可在網頁「下載平面底圖」後用 Illustrator 改 SVG。

用法：python3 tools/evac_lessons.py   （在 repo 根目錄執行，覆寫 lessons/evac/ 裡本程式產生的檔案）
"""
import base64, glob, json, math, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'lessons', 'evac')
TOD = 600            # 10:00 白天
LW = 1               # 線條粗細
STYLE = 'colorline'  # 彩色＋線
YEL, YEL_D = '#f2b400', '#6b5000'   # 觀眾動線（簡報的黃色箭頭）
BLUE = '#0b6fd6'                    # 輪椅動線
GREEN = '#00a050'                   # 集合點
STAIR = '#e0261b'                   # 逃生梯（與網頁逃生狀態同色）
EXITC = '#1f6f43'                   # 出口
HALLC = {'OH': '#e50012', 'PH': '#0072be', 'CH': '#c9a400', 'RH': '#e98b19'}
DEF_FLOORS = {'OH': '1F', 'CH': '1F', 'RH': '1F', 'PH': '1F'}
SITE_FRAME = [-4000, 2000, 36000, 30000]
NUM = ['', '①', '②', '③']
FONT = 'Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif'

# 三個戶外集合點（簡報第 5 頁，位置依圖推估）
ASM = {1: ((14600, 26000), '北側'), 2: ((26700, 8800), '東南側'), 3: ((7300, 5900), '南側（圓石）')}


# ---------- 簡報代碼 ----------
def code(c, t, mode='plaza', halls=None):
    h = dict(DEF_FLOORS); h.update(halls or {})
    s = {'v': 2, 'c': [round(v) for v in c], 't': [round(v) for v in t], 'm': mode, 'h': h,
         'ui': {'labels': False, 'clock': False, 'weather': False, 'traffic': False, 'festival': False, 'escape': True, 'context': False},
         'style': STYLE, 'lw': LW, 'proj': 'persp', 'tod': TOD, 'card': None}
    return 'NKCA1:' + base64.b64encode(json.dumps(s, ensure_ascii=False, separators=(',', ':')).encode()).decode()


def view(cx, cy, z, size, az=-15, el=55, shift=(-0.06, -0.08)):
    """鏡頭看 (cx, cy, z)，距離約 size 的 1.25 倍；az＝從南方往西偏的角度，el＝俯角。
    目標點往西南偏一點，讓重點落在畫面中間偏右上（左下是文字框）。"""
    d = size * 1.25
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

    def arrow(self, ps, color=YEL, dash=False, w=55):
        w *= self.k
        (x1, y1), (x2, y2) = self.p(*ps[-2]), self.p(*ps[-1])
        a = math.atan2(y2 - y1, x2 - x1); L = w * 3.4
        hx, hy = x2 - math.cos(a) * L * 0.8, y2 - math.sin(a) * L * 0.8
        bp = ' '.join('%d,%d' % q for q in [self.p(*q) for q in ps[:-1]] + [(hx, hy)])
        da = ' stroke-dasharray="%d %d"' % (w * 2.2, w * 1.4) if dash else ''
        head = '%d,%d %d,%d %d,%d' % (x2, y2, x2 - math.cos(a - 0.5) * L, y2 - math.sin(a - 0.5) * L, x2 - math.cos(a + 0.5) * L, y2 - math.sin(a + 0.5) * L)
        edge = YEL_D if color == YEL else '#ffffff'
        self.el.append(f'<polyline points="{bp}" fill="none" stroke="{edge}" stroke-width="{w * 1.5:.0f}" stroke-linejoin="round" stroke-linecap="round" opacity=".5"{da}/>')
        self.el.append(f'<polyline points="{bp}" fill="none" stroke="{color}" stroke-width="{w:.0f}" stroke-linejoin="round" stroke-linecap="round"{da}/>')
        self.el.append(f'<polygon points="{head}" fill="{color}" stroke="{edge}" stroke-width="{w * 0.25:.0f}" stroke-linejoin="round"/>')

    def pill(self, x, y, text, color, dx=0, dy=0, fs=170, dot=True):
        """標籤：(x, y) 畫圓點，標籤框放在偏移 (dx, dy) cm 處，中間連線。"""
        fs *= self.k
        px, py = self.p(x, y); qx, qy = px + dx * self.k, py - dy * self.k
        w = sum(fs * (0.6 if ord(ch) < 128 else 1.0) for ch in text) + fs * 1.0; h = fs * 1.55
        if dot:
            if dx or dy:
                self.el.append(f'<line x1="{px:.0f}" y1="{py:.0f}" x2="{qx:.0f}" y2="{qy:.0f}" stroke="{color}" stroke-width="{fs * 0.14:.0f}"/>')
            self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{fs * 0.38:.0f}" fill="{color}" stroke="#fff" stroke-width="{fs * 0.12:.0f}"/>')
        self.el.append(f'<rect x="{qx - w / 2:.0f}" y="{qy - h / 2:.0f}" width="{w:.0f}" height="{h:.0f}" rx="{h / 2:.0f}" fill="{color}" stroke="#fff" stroke-width="{fs * 0.1:.0f}"/>')
        self.el.append(f'<text x="{qx:.0f}" y="{qy + fs * 0.36:.0f}" font-size="{fs:.0f}" fill="#fff" text-anchor="middle" font-weight="700" font-family="{FONT}">{text}</text>')

    def stair(self, x, y, text, dx=0, dy=550, ban=False):
        self.pill(x, y, text, '#6b7077' if ban else STAIR, dx=dx, dy=dy)
        if ban:   # 禁止符號：非優先使用
            px, py = self.p(x, y); r = 230 * self.k
            self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{r:.0f}" fill="none" stroke="#d93025" stroke-width="{r * 0.25:.0f}"/>')
            self.el.append(f'<line x1="{px - r * 0.7:.0f}" y1="{py - r * 0.7:.0f}" x2="{px + r * 0.7:.0f}" y2="{py + r * 0.7:.0f}" stroke="#d93025" stroke-width="{r * 0.25:.0f}"/>')

    def exit(self, x, y, text, dx=0, dy=-550):
        self.pill(x, y, text, EXITC, dx=dx, dy=dy)

    def door(self, x, y, text, color):
        """門號：廳院色圓角框（簡報的圓形數字），放在觀眾席門附近（示意位置）。"""
        self.pill(x, y, text, color, dot=False, fs=150)

    def assembly(self, n, s=1.0):
        (x, y), name = ASM[n]
        px, py = self.p(x, y); r = 330 * self.k * s
        self.el.append(f'<circle cx="{px:.0f}" cy="{py:.0f}" r="{r:.0f}" fill="{GREEN}" stroke="#fff" stroke-width="{r * 0.14:.0f}"/>')
        self.el.append(f'<text x="{px:.0f}" y="{py + r * 0.4:.0f}" font-size="{r * 1.15:.0f}" fill="#fff" text-anchor="middle" font-weight="700" font-family="Roboto, sans-serif">{n}</text>')
        self.pill(x, y, f'集合點 {name}', GREEN, dy=-r * 2.1 / self.k, fs=170 * s, dot=False)

    def hall(self, hid, s=1.0):
        h = HALLS[hid]
        self.pill(*h['c'], f'{hid} {h["name"]}', HALLC[hid], dot=False, fs=200 * s)

    def save(self, name):
        w, h = self.f[2] - self.f[0], self.f[3] - self.f[1]
        open(os.path.join(OUT, name), 'w', encoding='utf-8').write(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w // 10}" height="{h // 10}">\n'
            f'<!-- 由 tools/evac_lessons.py 產生；模型範圍 {",".join(map(str, self.f))}（cm，北朝上） -->\n' + '\n'.join(self.el) + '\n</svg>\n')
        return name


# ---------- 各廳院資料（Fusion cm） ----------
# 逃生梯、出口取自模型物件（EmergencyStair_xx、CHnF_EscapeStairxx、RH1F_EscapeStair、Opera_Entry、BoxOffice、Door1F_Dxx）
HALLS = {
    'OH': dict(name='歌劇院', c=(13600, 16700), size=8000, asm=1, frame=[6500, 11500, 21500, 28000],
               stairs={'W': (10835, 17000), 'E': (15895, 17468)}, exits={'W': (9760, 17130), 'E': (17330, 16900)}),
    'PH': dict(name='戲劇院', c=(6300, 15000), size=7200, asm=3, frame=[500, 3500, 12500, 20500],
               stairs={'W': (3850, 15580), 'E': (8600, 15600)}, exits={'W2': (3455, 15580), 'E2': (8950, 16700), 'M1': (6620, 11950)}),
    'CH': dict(name='音樂廳', c=(20900, 12500), size=7000, asm=2, frame=[16000, 5500, 29000, 17500],
               stairs={'W': (18170, 12140), 'E': (23714, 12168), 'N': (21000, 15740)}, exits={'W': (18530, 11180), 'E': (24600, 9700)}),
    'RH': dict(name='表演廳', c=(21200, 20100), size=5200, asm=1, frame=[12500, 16000, 26000, 28000],
               stairs={'S': (19258, 19844)}, exits={'M': (19400, 18660), 'N': (19800, 21500), 'G': (24700, 18674)}),
}


def page(lines, c, t, mode='plaza', halls=None):
    return [code(c, t, mode, halls)] + lines + ['']


class Unit:
    """一個廳院單元：依序累積頁面，SVG 檔名自動編號。"""
    def __init__(self, hid):
        self.hid, self.H, self.L, self.n = hid, HALLS[hid], [], 0
        self.L += [f'// 逃生演練：{self.H["name"]}（網址 ?course=evac-{hid.lower()}）。由 tools/evac_lessons.py 產生', '']

    def svg(self):
        return Svg(self.H['frame'])

    def floor(self, fl, z, title, lines, s, mode='plaza', size=None, center=None, el=55):
        self.n += 1
        name = s.save(f'{self.hid.lower()}_{self.n:02d}.svg')
        vc, vt = view(*(center or self.H['c']), z, size or self.H['size'], el=el)
        self.L += page([f'# {title}', f'## {self.H["name"]}'] + lines +
                       [f'@svg {name} {",".join(map(str, self.H["frame"]))} z={z + 150}'], vc, vt, mode, {self.hid: fl})

    def plain(self, title, lines, c, t, mode='plaza', svg=None, h2=None):
        self.L += page([f'# {title}', f'## {h2 or self.H["name"]}'] + lines + ([f'@svg {svg}'] if svg else []), c, t, mode)

    def write(self):
        open(os.path.join(OUT, f'evac-{self.hid.lower()}.txt'), 'w', encoding='utf-8').write('\n'.join(self.L))


def site_svg(name, halls, asms, arrows=()):
    s = Svg(SITE_FRAME, 1.6)
    for hid, a in arrows:
        s.arrow([HALLS[hid]['c'], ASM[a][0]], HALLC[hid], dash=True, w=60)
    for hid in halls: s.hall(hid)
    for n in asms: s.assembly(n)
    return s.save(name)


def intro(u, exitfl):
    H = u.H; (ax, ay), aname = ASM[H['asm']]
    name = site_svg(f'{u.hid.lower()}_site.svg', [u.hid], [H['asm']], [(u.hid, H['asm'])])
    cx, cy = (H['c'][0] + ax) / 2, (H['c'][1] + ay) / 2
    vc, vt = view(cx, cy, 300, math.hypot(H['c'][0] - ax, H['c'][1] - ay) + H['size'] * 1.2, el=60, shift=(-0.05, -0.06))
    u.plain(f'{H["name"]}　{u.hid}', [f'集合點：{NUM[H["asm"]]} {aname}', f'出口：{exitfl}'], vc, vt, svg=name, h2='位置與集合點')


def b2(u, lines):
    vc, vt = view(*u.H['c'], -800, u.H['size'] * 1.15)
    u.plain('B2　夥伴與同仁', lines, vc, vt, 'b2')


def assembly_page(u, line):
    H = u.H; (ax, ay), aname = ASM[H['asm']]
    vc, vt = view(ax, ay, 300, 6000, el=50, shift=(-0.04, -0.05))
    u.plain(f'集合點 {NUM[H["asm"]]} {aname}', [line, '到了集合點，清點人數並回報。'], vc, vt, svg=f'{u.hid.lower()}_site.svg')


def reminder_page(u):
    vc, vt = view(15000, 15000, 0, 26000, el=58, shift=(0, -0.02))
    others = [k for k in ['OH', 'PH', 'CH', 'RH'] if k != u.hid]
    u.L += page(['# 最後提醒', '## 五件事',
                 '說話和動作要清楚', '場內 → 場外，高樓層 → 低樓層', '小跑步到集合點', '有人受困，馬上通知值班經理', '樓梯上有人受困，先確認、回報地點',
                 '@course evac 回到目錄'] + [f'@course evac-{k.lower()} {HALLS[k]["name"]}' for k in others], vc, vt)


# ---------- 目錄（第一章：認識場館） ----------
def build_index():
    halls = ['OH', 'PH', 'CH', 'RH']
    site_svg('halls.svg', halls, [])
    site_svg('assembly_points.svg', halls, [1, 2, 3])
    c, t = view(14500, 15000, 0, 24000, el=58, shift=(0, -0.03))
    L = ['// 逃生演練（網址 ?course=evac）：目錄＋第一章「認識場館」。各廳院單元：evac-oh、evac-ph、evac-ch、evac-rh',
         '// 由 tools/evac_lessons.py 產生；要改文字或箭頭，改程式後重新執行（或直接改 txt／svg）', '']
    L += page(['# 廳院逃生演練', '## 前台領航員線上課程', '搭配立體模型，認識四廳院的逃生路線與集合點。'], c, t)
    L += page(['# 四廳院位置', '## 認識場館', '歌劇院在中央，戲劇院在西，音樂廳與表演廳在東。', '@svg halls.svg'], c, t)
    L += page(['# 三個集合點', '## 認識場館', '① 北側：歌劇院、表演廳、辦公室', '② 東南側：音樂廳',
               '③ 南側（圓石）：戲劇院、入口大廳、榕樹廣場、樹冠大廳', '@svg assembly_points.svg'], c, t)
    L += page(['# 怎麼看圖', '## 讀圖方式', '紅色樓梯＝逃生梯　黃色箭頭＝觀眾動線', '藍色虛線＝輪椅動線　綠色＝集合點',
               '拖曳可以自由看；按上一頁／下一頁回到教材視角。'], c, t)
    L += page(['# 選擇廳院', '## 從最高樓層往下學',
               '@course evac-oh 歌劇院', '@course evac-ph 戲劇院', '@course evac-ch 音樂廳', '@course evac-rh 表演廳'], c, t)
    open(os.path.join(OUT, 'evac.txt'), 'w', encoding='utf-8').write('\n'.join(L))


# ---------- 歌劇院 ----------
def build_oh():
    u = Unit('OH'); S, E = u.H['stairs'], u.H['exits']; C = HALLC['OH']
    intro(u, '2 樓大廳東、西口收票口')

    s = u.svg(); s.stair(*S['W'], '西側逃生梯', dx=-700, dy=650)
    s.door(12300, 14300, '17　19', C); s.arrow([(12100, 14700), (11200, 15900), (S['W'][0] + 250, S['W'][1] - 250)])
    u.floor('4F', 1700, '4 樓　17、19 號門', ['走西側逃生梯，下到 2 樓。', '出西口收票口。'], s)

    s = u.svg(); s.stair(*S['E'], '逃生梯', dx=600, dy=750)
    s.door(14900, 14300, '18　20', C); s.arrow([(15100, 14700), (15700, 16100), (S['E'][0], S['E'][1] - 300)])
    u.floor('4F', 1700, '4 樓　18、20 號門', ['走逃生梯下到 3 樓，', '再走前方逃生梯到 2 樓，出東口收票口。'], s)

    s = u.svg(); s.stair(*S['W'], '西側逃生梯（11 號門旁）', dx=-900, dy=650)
    s.door(12200, 13900, '11　13　15', C); s.arrow([(12000, 14300), (11100, 15700), (S['W'][0] + 250, S['W'][1] - 250)])
    u.floor('3F', 1100, '3 樓　11、13、15 號門', ['走西側逃生梯（11 號門旁），下到 2 樓。', '出西口收票口。'], s)

    s = u.svg(); s.stair(*S['E'], '逃生梯（12 號門旁）', dx=700, dy=750)
    s.door(15000, 13900, '12　14　16', C); s.arrow([(15200, 14300), (15800, 16000), (S['E'][0], S['E'][1] - 300)])
    u.floor('3F', 1100, '3 樓　12、14、16 號門', ['走逃生梯（12 號門旁），下到 2 樓。', '出東口收票口。'], s)

    s = u.svg(); s.exit(*E['W'], '西口收票口', dx=-300); s.exit(*E['E'], '東口收票口', dx=300)
    s.door(11900, 14900, '9', C); s.door(15300, 14900, '10', C)
    s.arrow([(11800, 15200), (10600, 16300), (E['W'][0] + 300, E['W'][1])])
    s.arrow([(15400, 15200), (16600, 16300), (E['E'][0] - 300, E['E'][1])])
    u.floor('3F', 800, '3 樓夾層　9、10 號門', ['往下到 2 樓大廳。', '9 號門出西口，10 號門出東口。'], s, el=50)

    s = u.svg(); s.exit(*E['W'], '西口收票口', dx=-400)
    s.door(11600, 14300, '5　7', C); s.arrow([(11700, 14700), (10600, 15900), (E['W'][0] + 250, E['W'][1] - 50)])
    u.floor('2F', 500, '2 樓大廳　5、7 號門', ['往西口收票口逃生。', '留意西側逃生梯下來的觀眾。'], s)

    s = u.svg(); s.exit(*E['E'], '東口收票口', dx=400)
    s.door(15600, 14300, '6　8', C); s.arrow([(15500, 14700), (16700, 15800), (E['E'][0] - 250, E['E'][1] - 50)])
    u.floor('2F', 500, '2 樓大廳　6、8 號門', ['往東口收票口逃生。'], s)

    (ax, ay), _ = ASM[1]
    s = u.svg(); s.exit(*E['W'], '西口', dx=-300); s.exit(*E['E'], '東口', dx=300)
    s.arrow([(E['W'][0] - 200, E['W'][1]), (9200, 17500), (9200, 23400), (ax - 800, ay - 300)])
    s.arrow([(E['E'][0] + 200, E['E'][1]), (18300, 17400), (18300, 23400), (ax + 800, ay - 300)])
    s.assembly(1)
    u.floor('2F', 500, '出收票口後', ['東、西口都往北側集合點 ①。', '引導出口方向。'], s, size=13500, center=(13600, 21000), el=58)

    s = u.svg(); s.exit(*E['W'], '往上：2 樓西口', dx=-300, dy=-700)
    s.door(12100, 14000, '1　3', C); s.arrow([(12000, 14400), (10700, 15500), (E['W'][0] + 600, E['W'][1] - 300)])
    u.floor('1F', 0, '1 樓與 2 樓夾層　1、3 號門', ['往上到 2 樓大廳，出西口收票口。'], s)

    s = u.svg(); s.exit(*E['E'], '往上：2 樓東口', dx=300, dy=-700)
    s.door(15100, 14000, '2　4', C); s.arrow([(15200, 14400), (16500, 15400), (E['E'][0] - 600, E['E'][1] - 300)])
    u.floor('1F', 0, '1 樓與 2 樓夾層　2、4 號門', ['往上到 2 樓大廳，出東口收票口。'], s)

    s = u.svg(); s.door(12200, 14900, '1', C)
    s.arrow([(12200, 15300), (10600, 18800), (9000, 20600)], BLUE, dash=True)
    s.pill(8300, 21000, '營運辦公室', BLUE, dot=False)
    u.floor('1F', 0, '1 樓輪椅席　往西', ['1 號門走後台動線，到營運辦公室。', '輪椅席共 14 位。'], s, size=10500, center=(11500, 17500))

    s = u.svg(); s.door(15000, 14900, '2', C)
    s.arrow([(15000, 15300), (17200, 17200), (20800, 17400)], BLUE, dash=True)
    s.pill(21000, 17400, '往演職員出入口', BLUE, dot=False, dx=1500)
    u.floor('1F', 0, '1 樓輪椅席　往東', ['2 號門經後台後演室，到演職員出入口。'], s, size=10500, center=(16500, 16500))

    b2(u, ['出 B2 收票口，往左前方逃生門逃生。'])
    assembly_page(u, '歌劇院的觀眾在北側集合。')
    reminder_page(u); u.write()


# ---------- 戲劇院 ----------
def build_ph():
    u = Unit('PH'); S, E = u.H['stairs'], u.H['exits']; C = HALLC['PH']
    intro(u, '1 樓主收票口、2 樓逃生出口')

    s = u.svg(); s.stair(*S['W'], '7 號門旁逃生門', dx=-600, dy=800)
    s.door(5000, 12900, '7　9', C); s.arrow([(4900, 13300), (4100, 14600), (S['W'][0], S['W'][1] - 350)])
    u.floor('3F', 1170, '3 樓　7、9 號門', ['從 7 號門旁逃生門往下，', '到 2 樓逃生出口。'], s)

    s = u.svg(); s.stair(*S['E'], '8 號門旁逃生門', dx=600, dy=800)
    s.door(7600, 12900, '8　10', C); s.arrow([(7700, 13300), (8400, 14600), (S['E'][0], S['E'][1] - 350)])
    u.floor('3F', 1170, '3 樓　8、10 號門', ['從 8 號門旁逃生門往下，', '到 2 樓逃生出口。'], s)

    s = u.svg(); s.stair(*S['W'], '等待救援空間', dx=-600, dy=800)
    s.arrow([(5200, 13300), (4200, 14700), (S['W'][0], S['W'][1] - 350)], BLUE, dash=True)
    u.floor('3F', 1170, '3 樓輪椅席　3 位', ['在單號側逃生出口內空間等待救援，', '並通報值班經理。'], s)

    s = u.svg(); s.stair(*S['W'], '3 號門旁逃生門', dx=-600, dy=800); s.exit(*E['W2'], '2 樓逃生出口', dx=-800, dy=-800)
    s.door(5000, 12700, '3　5', C); s.arrow([(4900, 13100), (4100, 14400), (S['W'][0], S['W'][1] - 350)])
    u.floor('2F', 450, '2 樓　3、5 號門', ['從 3 號門旁逃生門，', '直接到 2 樓逃生出口。'], s)

    s = u.svg(); s.stair(*S['E'], '4 號門旁逃生門', dx=600, dy=800); s.exit(*E['E2'], '2 樓逃生出口', dx=900, dy=500)
    s.door(7600, 12700, '4　6', C); s.arrow([(7700, 13100), (8400, 14400), (S['E'][0], S['E'][1] - 350)])
    u.floor('2F', 450, '2 樓　4、6 號門', ['從 4 號門旁逃生門，', '直接到 2 樓逃生出口。'], s)

    s = u.svg(); s.stair(*S['E'], '4 號門旁逃生門', dx=600, dy=800)
    s.arrow([(7200, 13000), (8300, 14400), (S['E'][0], S['E'][1] - 350)], BLUE, dash=True)
    u.floor('2F', 450, '2 樓輪椅席　10 位', ['統一走 4 號門旁逃生門，', '因為 3 號門逃生門有樓梯。'], s)

    (ax, ay), _ = ASM[3]
    s = u.svg(); s.exit(*E['W2'], '逃生出口', dx=-700, dy=-700); s.exit(*E['E2'], '逃生出口', dx=800, dy=500)
    s.arrow([(E['W2'][0] - 150, E['W2'][1]), (2300, 15300), (2300, 9000), (ax - 800, ay + 300)])
    s.arrow([(E['E2'][0] + 150, E['E2'][1]), (9900, 16000), (9900, 9000), (ax + 800, ay + 300)])
    s.assembly(3)
    u.floor('2F', 450, '出 2 樓逃生出口後', ['往南側集合點 ③。'], s, size=12500, center=(6300, 11000), el=60)

    s = u.svg(); s.exit(*E['M1'], '1 樓主收票口', dx=1400, dy=0)
    s.door(6300, 14500, '1　2', C); s.arrow([(6300, 14100), (6400, 12600), (E['M1'][0], E['M1'][1] + 200)])
    s.arrow([(E['M1'][0] - 100, E['M1'][1] - 200), (6353, 10282), (6500, 8000), (ax - 300, ay + 500)])
    s.assembly(3)
    u.floor('1F', 50, '1 樓　1、2 號門', ['從 1 樓主收票口逃生，', '往南側集合點 ③。'], s, size=11500, center=(6300, 10500), el=60)

    b2(u, ['同仁由逃生門上 2 樓逃出。', '輪椅觀眾引導往車道離場。'])
    assembly_page(u, '戲劇院的觀眾在南側（圓石）集合。')
    reminder_page(u); u.write()


# ---------- 音樂廳 ----------
def build_ch():
    u = Unit('CH'); S, E = u.H['stairs'], u.H['exits']; C = HALLC['CH']
    intro(u, '1 樓東、西口收票口')

    def ban(s): s.stair(*S['N'], '北側逃生梯　非優先', dy=700, ban=True)

    s = u.svg(); s.stair(*S['W'], '西側逃生梯', dx=-800, dy=650); ban(s)
    s.door(19500, 10700, '9 11 13 15', C); s.arrow([(19400, 11000), (18700, 11600), (S['W'][0] + 200, S['W'][1] - 150)])
    u.floor('3F', 1200, '3 樓　9、11、13、15 號門', ['走西側逃生梯下到 1 樓，', '出西口收票口。'], s, mode='canopy')

    s = u.svg(); s.stair(*S['E'], '東側逃生梯', dx=800, dy=650); ban(s)
    s.door(22300, 10700, '10 12 14 16', C); s.arrow([(22400, 11000), (23200, 11600), (S['E'][0] - 200, S['E'][1] - 150)])
    u.floor('3F', 1200, '3 樓　10、12、14、16 號門', ['走東側逃生梯下到 1 樓，', '出東口收票口。'], s, mode='canopy')

    s = u.svg()
    s.pill(S['W'][0] + 500, S['W'][1] - 300, '梯內等待區', BLUE, dx=700, dy=-500)
    s.pill(S['E'][0] - 500, S['E'][1] - 300, '梯內等待區', BLUE, dx=-700, dy=-500)
    s.pill(20900, 10300, '3 樓大廳等待區', BLUE, dy=-450)
    u.floor('3F', 1200, '3 樓輪椅席　5 席', ['10 號門 3 席、12 號門 2 席。', '到 3 樓大廳或梯內等待區等候救援。'], s, mode='canopy')

    s = u.svg(); s.stair(*S['W'], '5 號門對面逃生出口', dx=-900, dy=650); ban(s)
    s.door(19600, 11100, '3　5　7', C); s.arrow([(19500, 11400), (18800, 11700), (S['W'][0] + 200, S['W'][1] - 100)])
    u.floor('2F', 720, '2 樓　3、5、7 號門', ['走 5 號門對面逃生出口，', '下 1 樓直接逃生。'], s)

    s = u.svg(); s.stair(*S['E'], '6 號門對面逃生出口', dx=900, dy=650); ban(s)
    s.door(22200, 11100, '4　6　8', C); s.arrow([(22300, 11400), (23100, 11700), (S['E'][0] - 200, S['E'][1] - 100)])
    u.floor('2F', 720, '2 樓　4、6、8 號門', ['走 6 號門對面逃生出口，', '下 1 樓，出東口收票口。'], s)

    s = u.svg()
    s.pill(S['W'][0] + 500, S['W'][1] - 300, '梯內等待區', BLUE, dx=700, dy=-500)
    s.pill(S['E'][0] - 500, S['E'][1] - 300, '梯內等待區', BLUE, dx=-700, dy=-500)
    u.floor('2F', 720, '2 樓輪椅席　15 席', ['7、8 號門 9 席，3、4 號門 6 席，到梯內等待區。', '通報經理；4、5 號門外有緊急升降梯。'], s)

    (ax, ay), _ = ASM[2]
    s = u.svg(); s.exit(*E['W'], '西口收票口', dx=-500, dy=-800)
    s.door(19800, 11900, '1', C); s.arrow([(19700, 11700), (E['W'][0] + 250, E['W'][1])])
    s.arrow([(E['W'][0] - 250, E['W'][1]), (17400, 11180), (17400, 7000), (25300, 7000), (ax - 600, ay - 300)])
    s.assembly(2)
    u.floor('1F', 100, '1 樓　1 號門', ['出西口收票口，', '沿建築外圍繞到東南側集合點 ②。'], s, size=11500, center=(22000, 10000), el=60)

    s = u.svg(); s.exit(*E['E'], '東口收票口', dx=300, dy=800)
    s.door(22000, 11900, '2', C); s.arrow([(22100, 11600), (23600, 10200), (E['E'][0] - 250, E['E'][1])])
    s.arrow([(E['E'][0] + 250, E['E'][1]), (ax - 200, ay + 500)])
    s.assembly(2)
    u.floor('1F', 100, '1 樓　2 號門', ['出東口收票口，', '往東南側集合點 ②。'], s, size=9000, center=(23500, 10300), el=60)

    b2(u, ['由緊急逃生口上到 1 樓，出東口收票口。', '輪椅觀眾引導往車道離場。'])
    assembly_page(u, '音樂廳的觀眾在東南側集合。')
    reminder_page(u); u.write()


# ---------- 表演廳 ----------
def build_rh():
    u = Unit('RH'); S, E = u.H['stairs'], u.H['exits']; C = HALLC['RH']
    intro(u, '2 樓主收票口與北口')
    (ax, ay), _ = ASM[1]

    s = u.svg(); s.exit(*E['M'], '主收票口', dx=-600, dy=-700); s.exit(*E['N'], '北口', dx=600, dy=600)
    s.door(21200, 19500, '2　3', C)
    s.arrow([(20900, 19300), (E['M'][0] + 300, E['M'][1])]); s.arrow([(20900, 20300), (E['N'][0] + 200, E['N'][1] - 200)])
    u.floor('2F', 500, '2 樓　2、3 號門', ['從主收票口或北口逃生。'], s)

    s = u.svg(); s.exit(*E['M'], '主收票口', dx=-600, dy=-700); s.exit(*E['N'], '北口', dx=600, dy=600)
    s.arrow([(E['M'][0] - 400, E['M'][1]), (18300, 18700), (18300, 23400), (ax + 800, ay - 300)])
    s.arrow([(E['N'][0] - 100, E['N'][1] + 200), (19300, 23500), (ax + 800, ay + 200)])
    s.assembly(1)
    u.floor('2F', 500, '出 2 樓後', ['往北側集合點 ①。'], s, size=9500, center=(18000, 22500), el=58)

    s = u.svg(); s.stair(*S['S'], '電梯旁逃生梯', dx=-800, dy=-650)
    s.door(21000, 20700, '1', C); s.arrow([(20700, 20500), (19900, 20100), (S['S'][0] + 250, S['S'][1])])
    u.floor('1F', 0, '1 樓　1 號門', ['上到 2 樓大廳，從主收票口或北口逃出；', '也可以走電梯旁逃生梯往上。'], s)

    s = u.svg(); s.pill(*E['G'], '東側警衛室', EXITC, dx=-200, dy=-700)
    s.door(22500, 20600, '單號側', C); s.arrow([(22700, 20300), (23700, 19200), (E['G'][0] - 200, E['G'][1])])
    u.floor('1F', 0, '1 樓　單號側座位', ['也可以走左側逃生出口，', '到東側警衛室。'], s, size=6500, center=(22800, 19500))

    s = u.svg(); s.pill(*E['G'], '東側警衛室', EXITC, dx=-200, dy=-700)
    s.arrow([(22600, 20400), (23800, 19400), (E['G'][0] - 300, E['G'][1] + 150)], BLUE, dash=True)
    u.floor('1F', 0, '1 樓輪椅席　6 位', ['一律走左側逃生出口，', '到東側警衛室外。'], s, size=6500, center=(22800, 19500))

    assembly_page(u, '表演廳的觀眾在北側集合。')
    reminder_page(u); u.write()


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in glob.glob(os.path.join(OUT, '*_[0-9][0-9].svg')): os.remove(f)
    build_index(); build_oh(); build_ph(); build_ch(); build_rh()
    print('ok')
