/*
 * 非官方網頁，非商業用途，僅供教育推廣使用，與場館官方無關。請勿將本網頁、3D 模型、布面或標誌用於商業用途。
 * Unofficial, non-commercial page for educational and outreach purposes only. Not affiliated with the venue. No commercial use of this page, its 3D models, fabrics or logo.
 */
/*
 * hall-chair.js  廳院座椅 3D 元件（第 14 版）
 *
 * 放進網頁：
 *   <script type="module" src="hall-chair.js"></script>
 *   <hall-chair hall="OH" floor="2F" row="4" seat="6"></hall-chair>
 *
 * 用程式切換（角度與椅墊狀態不變）：
 *   const chair = document.querySelector('hall-chair');
 *   chair.hall = 'CH';                 // 換廳：布面與木色一起換
 *   chair.floor = '3F';                // 歌劇院換樓層：花色相同，紅色不同
 *   chair.row = '12'; chair.seat = '8'; // 改號碼牌
 *
 * 屬性
 *   hall            OH／CH／PH／RH，也接受 opera／concert／playhouse／recital 或中文廳名
 *   floor           1F（預設）／2F／3F／4F，只有歌劇院有作用
 *   row             排號：顯示在左右扶手外側的圓牌。寫成 raw 也可以
 *   seat            座號：顯示在椅墊下方的圓牌
 *                   椅背正上方的長牌自動顯示「排號-座號」。兩個都沒寫時顯示 1；寫成空字串就是空白牌
 *   cushion         down 壓下（預設）／up 收起
 *   yaw pitch zoom  起始角度與大小，例如 yaw="-42" pitch="28" zoom="1"
 *                   pitch 是俯看的角度：0 平視、90 從正上方往下看，負數是從低處往上看（最低 -8，看得到椅墊下方的轉軸）
 *   auto-rotate     自動慢慢轉動，使用者操作時暫停
 *   follow          椅子跟著滑鼠轉向，可指定最大角度，例如 follow="20"（預設 38）
 *   page-scroll     手指在椅子上上下滑時改為捲動頁面（沒加時，滑鼠和手指上下拖曳都是俯仰，可以看到頂端）
 *   immersive       整頁瀏覽用：滾輪直接縮放（沒加時，滾輪仍然捲動頁面）
 *   no-ui           不顯示內建的樓層鈕、椅墊鈕與提示，改用自己的按鈕
 *   lang            zh（預設）／en
 *   armrest         可開式扶手（少數座椅才有，在坐著的人左手邊）：open 轉開／closed 闔上；沒加時是一般扶手。用到時才下載 armrest.glb
 *   back            椅背高度：high 是高椅背，椅背板往上多 32 公分，布面大小不變；沒加時是一般高度。用到時才下載 highback.glb
 *   wall            椅子後方顯示該廳的牆面，圖檔與地板色寫在 HallChair.walls。加上或拿掉這個屬性時會淡入淡出；沒加時背景是透明的
 *
 * 滑鼠    左鍵拖曳旋轉；中鍵（或 Shift＋左鍵）拖曳平移，連按兩下中鍵回到中間，切換角度時也會回到中間；滾輪以游標處為中心縮放，見 immersive
 * 觸控    單指拖曳旋轉；雙指一起拖曳平移，張開或併攏縮放，最大 8 倍
 * 椅墊    手指或滑鼠按住收起的椅墊會壓下，放開就彈回；要一直壓著，用按鈕、空白鍵或 cushion 屬性
 * 方法    toggleCushion()  press(毫秒) 像用手壓一下再彈回  lookAt('row'|'seat'|'top') 轉過去看號碼牌  resetView() 回到整張椅子
 *         turnTo({yaw,pitch,zoom})，例如 turnTo({ pitch: 88 }) 從上方俯視  snapshot()
 *         preload('CH') 先下載某一廳  prepare('CH') 下載後連貼圖也先送進顯示卡，換過去時不會頓
 *         toggleArmrest() 轉開或闔上可開式扶手；點扶手也可以  toggleBack() 切換椅背高度
 * 事件    armrestchange  backchange  chairready  chairchange（開始換廳或換樓層，適合在這時一起換底色）  cushionchange  chairerror
 * 樣式    --chair-accent  --chair-on-accent  --chair-font  --chair-pick 選中的樓層  --chair-on-pick；::part(button)  ::part(hint)  ::part(floors)  ::part(floor)
 *         padding 讓椅子與按鈕留在內距以內，畫面仍鋪滿整個元件，適合在四周疊上自己的標題或按鈕
 *
 * 模型預設從這支程式旁邊的 models/ 讀取；放在別處時設定 HallChair.base = '/路徑/models/'。
 *
 * 這支程式使用網頁 importmap 裡的 three（在 0.160、0.170、0.187 測試過）。
 * 網頁沒有 Three.js 時改用 hall-chair.standalone.js，用法相同。
 *
 * 想把椅子直接擺進自己的 Three.js 場景：用 GLTFLoader 載入 models/*.glb，單位是公尺（以照片裡 14.7 公分的原子筆校正，
 * 扶手高 63 公分），椅子正面朝 +Z；動畫 fold 的 0 秒是壓下、1 秒是收起，繞著固定的轉軸轉。樓層的紅色與號碼由這支程式即時換上，glb 裡是 1F 與 1 號。
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const HALLS = {
  opera: { code: 'OH', zh: '歌劇院', en: 'Opera House', accent: '#c01a22', gloss: 0.62, plate: '#c8c3b9' },
  concert: { code: 'CH', zh: '音樂廳', en: 'Concert Hall', accent: '#8a6a10', gloss: 0.85, plate: '#bdbab4' },
  playhouse: { code: 'PH', zh: '戲劇院', en: 'Playhouse', accent: '#2f4fc9', gloss: 0.62, plate: '#c8c3b9' },
  recital: { code: 'RH', zh: '表演廳', en: 'Recital Hall', accent: '#8f6410', gloss: 0.85, plate: '#bbb7b0' },
};
/** 歌劇院四個樓層的紅：ground 底色、leaf 葉子 */
export const FLOORS = {
  '1F': { ground: '#b80a18', leaf: '#e8383d', accent: '#c01a22' },
  '2F': { ground: '#9e1038', leaf: '#e04a6c', accent: '#b51f4a' },
  '3F': { ground: '#6f1648', leaf: '#b94f84', accent: '#8a2a5f' },
  '4F': { ground: '#680a1e', leaf: '#ad2a42', accent: '#8a1730' },
};
const TEXT = {
  zh: { press: '壓下椅墊', fold: '收起椅墊', down: '椅墊已壓下', up: '椅墊已收起', hint: '單指旋轉，雙指平移與縮放，按住椅墊可壓下', opened: '扶手已轉開', closed: '扶手已闔上', tall: '已換成高椅背', usual: '已換回一般椅背', mouse: '左鍵旋轉，中鍵平移，按住椅墊可壓下', loading: '載入座椅中', failed: '座椅載入失敗，請重新整理', no3d: '這個瀏覽器無法顯示 3D', floors: '樓層', label: (h, f, r, s) => `${h.zh}${f ? ` ${f}` : ''}座椅 3D 模型${r ? `，${r} 排` : ''}${s ? `${r ? ' ' : '，'}${s} 號` : ''}。左右方向鍵旋轉，上下方向鍵俯仰，空白鍵壓下或收起椅墊。` },
  en: { press: 'Press seat down', fold: 'Fold seat up', down: 'Seat is down', up: 'Seat is folded up', hint: 'Drag to turn, two fingers to move and zoom, hold the seat to press it down', opened: 'Armrest is open', closed: 'Armrest is closed', tall: 'High back', usual: 'Normal back', mouse: 'Drag to turn, middle-drag to move, hold the seat to press it down', loading: 'Loading seat', failed: 'The seat could not be loaded. Please refresh.', no3d: 'This browser cannot show 3D', floors: 'Floor', label: (h, f, r, s) => `3D model of the ${h.en} seat${f ? `, ${f}` : ''}${r ? `, row ${r}` : ''}${s ? `, seat ${s}` : ''}. Left and right arrows turn it, up and down arrows tilt it, space presses or folds the seat.` },
};
const hallName = (v) => {
  const s = String(v ?? '').trim();
  return Object.keys(HALLS).find((k) => k === s.toLowerCase() || HALLS[k].code === s.toUpperCase() || HALLS[k].zh === s) || null;
};
const floorName = (v) => { const n = '一二三四'.indexOf(String(v ?? '').trim()[0]) + 1 || parseInt(v, 10); return FLOORS[`${n}F`] ? `${n}F` : null; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ZOOM = [0.7, 8], NEAR = 3; // 縮放範圍；超過 NEAR 倍改用鏡頭放大，才不會鑽進椅子裡
const rad = THREE.MathUtils.degToRad;
const ROOMY = matchMedia('(hover: hover) and (pointer: fine)').matches; // 電腦：換過的廳留在顯示卡裡，再換回來時不用重新載入
const HINT = matchMedia('(hover: hover) and (pointer: fine)').matches ? 'mouse' : 'hint'; // 用滑鼠時，提示多一句平移
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ 載入模型 */
const cache = new Map();
let blobFetch = null; // 有些網站的安全設定不允許 fetch(blob:)，這時改用 <img> 解碼貼圖
const canFetchBlob = () => (blobFetch ??= (async () => {
  const u = URL.createObjectURL(new Blob(['ok']));
  try { await fetch(u); return true; } catch { return false; } finally { URL.revokeObjectURL(u); }
})());

async function download(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  if (!res.body || !onProgress) return res.arrayBuffer();
  const total = +res.headers.get('content-length') || 1.4e6;
  const parts = [];
  let got = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    onProgress(Math.min(0.98, got / total));
  }
  return new Blob(parts).arrayBuffer();
}

async function parse(data) {
  const loader = new GLTFLoader();
  if (!(await canFetchBlob())) loader.register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img' }; });
  return loader.parseAsync(data, '');
}
async function source(name, onProgress) {
  let src = HallChair.models[name] ?? new URL(`${name}.glb`, HallChair.base).href;
  if (typeof src === 'function') src = await src();
  return typeof src === 'string' ? download(src, onProgress) : src;
}
// 可開式扶手：外形四廳相同，各廳有自己的光影
let armJob = null;
const loadArm = () => (armJob ??= (async () => {
  const gltf = await parse(await source('armrest'));
  const node = gltf.scene.getObjectByName('OpeningArmrest');
  const geo = {};
  for (const n of ['Fixed', 'FixedHardware', 'Swing', 'SwingHardware', 'SwingPlates']) {
    const g = (geo[n] = gltf.scene.getObjectByName(n).geometry);
    g.setAttribute('hcFlapUv', g.getAttribute('uv2'));
    g.setAttribute('hcOwn', g.getAttribute('_own'));
    g.deleteAttribute('uv2');
    g.deleteAttribute('_own');
  }
  const names = gltf.parser.json.images.map((m) => m.name);
  const tex = async (n) => { const t = await gltf.parser.getDependency('texture', names.indexOf(n)); t.anisotropy = 8; return t; };
  const hardware = await tex('hardware');
  hardware.colorSpace = THREE.SRGBColorSpace;
  const light = {};
  for (const h of Object.keys(HALLS)) light[h] = await tex(`light_${h}`);
  return { geo, hardware, light, floor: await tex('floor_shadow'), hinge: gltf.scene.getObjectByName('Hinge').position.clone(), open: rad(node.userData.openDegrees) };
})().catch((error) => { armJob = null; throw error; }));

// 四廳共用的外形
let shapeJob = null;
const PARTS = ['Frame', 'Backrest', 'Plates', 'Cushion', 'SeatPan', 'SeatPlate', 'ArmLeft', 'ArmLeftPlate', 'Shell', 'TopPlate'];
const loadShape = () => (shapeJob ??= (async () => {
  const { scene } = await parse(await source(HallChair.shape));
  return Object.fromEntries(PARTS.map((n) => [n, scene.getObjectByName(n).geometry]));
})().catch((error) => { shapeJob = null; throw error; }));
// 只放圖的廳院檔案
async function loadLook(name, onProgress) {
  const [gltf, geo] = await Promise.all([source(name, onProgress).then(parse), loadShape()]);
  const names = gltf.parser.json.textures.map((t) => t.name);
  const tex = (n, k = '') => gltf.parser.getDependency('texture', names.indexOf(n)).then((t) => { t.colorSpace = k; return t; });
  const [wood, fabric, relief, light, travel] = await Promise.all([tex('wood', THREE.SRGBColorSpace), tex('fabric', THREE.SRGBColorSpace), tex('fabric_normal'), tex('light'), tex('light_travel')]);
  light.channel = 1;
  travel.generateMipmaps = false;
  for (const t of [wood, fabric, relief, light]) t.anisotropy = 8;
  return { set: { wood, fabric, relief, light, travel, parts: gltf.scene.getObjectByName('Chair').userData.fabricParts ?? null }, geo };
}

// 高椅背：整片椅背板，可以從一般高度長上去
let highJob = null;
const loadHigh = () => (highJob ??= (async () => {
  const gltf = await parse(await source('highback'));
  const node = gltf.scene.getObjectByName('HighBack');
  const g = node.geometry;
  g.setAttribute('hcFlapUv', g.getAttribute('uv2'));
  g.setAttribute('hcRise', g.getAttribute('_rise'));
  g.setAttribute('hcLow', g.getAttribute('uv1'));
  g.setAttribute('hcOwn', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  g.deleteAttribute('uv2');
  g.deleteAttribute('_rise');
  const names = gltf.parser.json.images.map((m) => m.name);
  const light = {};
  for (const h of Object.keys(HALLS)) { light[h] = await gltf.parser.getDependency('texture', names.indexOf(`light_${h}`)); light[h].anisotropy = 8; }
  return { geo: g, light, rise: new THREE.Vector3(...node.userData.rise) };
})().catch((error) => { highJob = null; throw error; }));

function loadHall(name, onProgress) {
  if (!cache.has(name)) {
    const job = HallChair.shape ? loadLook(name, onProgress) : (async () => {
      const gltf = await parse(await source(name, onProgress));
      const get = (n) => gltf.scene.getObjectByName(n);
      const wood = get('Frame').material;
      const fabric = get('Backrest').material;
      const set = { wood: wood.map, fabric: fabric.map, relief: fabric.normalMap, light: wood.aoMap };
      set.travel = await gltf.parser.getDependency('texture', get('Chair').userData.light.travel.texture); // 椅墊收合途中的光影，共九個角度
      set.travel.generateMipmaps = false;
      for (const t of [set.wood, set.fabric, set.relief, set.light]) t.anisotropy = 8;
      const geo = {};
      for (const n of PARTS) geo[n] = get(n).geometry;
      // 音樂廳與戲劇院的椅背、椅墊各有一塊布，上下排在同一張貼圖；其他廳共用同一塊。這裡先還原成同一種座標，換廳時才能共用幾何
      set.parts = get('Chair').userData.fabricParts ?? null;
      for (const [n, [from, size]] of Object.entries(set.parts ?? {})) {
        const uv = geo[n].attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) - from) / size);
        uv.needsUpdate = true;
      }
      return { set, geo };
    })();
    job.catch(() => cache.delete(name));
    cache.set(name, job);
  }
  return cache.get(name);
}

/* ------------------------------------------------------------------ 號碼牌 */
// 字形與實物相近的 Carlito Regular（SIL Open Font License 1.1）輪廓：[字寬, 路徑]，1000 單位為一個字高
const GLYPHS = {
  "0": [507, 'M481 -321Q481 -237 463 -175Q446 -113 415 -73Q384 -33 343 -13Q301 7 253 7Q205 7 164 -13Q122 -33 92 -73Q61 -113 43 -175Q26 -237 26 -321Q26 -405 43 -467Q61 -528 92 -569Q122 -609 164 -629Q205 -649 253 -649Q301 -649 343 -629Q384 -609 415 -569Q446 -528 463 -467Q481 -405 481 -321ZM396 -321Q396 -394 384 -444Q373 -493 353 -523Q333 -554 307 -567Q281 -580 253 -580Q225 -580 199 -567Q173 -554 154 -523Q134 -493 122 -444Q110 -394 110 -321Q110 -248 122 -198Q134 -148 154 -118Q173 -88 199 -75Q225 -62 253 -62Q281 -62 307 -75Q333 -88 353 -118Q373 -148 384 -198Q396 -248 396 -321Z'],
  "1": [507, 'M125 -62H258V-496Q258 -515 259 -535L150 -439Q139 -430 128 -433Q117 -436 112 -442L86 -478L273 -644H340V-62H462V0H125Z'],
  "2": [507, 'M45 0ZM263 -649Q304 -649 338 -637Q373 -625 398 -602Q424 -579 438 -545Q453 -512 453 -470Q453 -434 442 -404Q432 -373 414 -345Q396 -317 373 -291Q349 -264 323 -237L159 -66Q177 -71 196 -74Q215 -77 232 -77H436Q449 -77 457 -70Q464 -62 464 -49V0H45V-28Q45 -36 48 -46Q52 -55 60 -63L259 -268Q284 -294 304 -318Q325 -342 339 -366Q353 -390 361 -415Q369 -440 369 -468Q369 -496 360 -517Q352 -538 337 -552Q322 -565 302 -572Q282 -579 259 -579Q236 -579 216 -572Q197 -565 182 -552Q167 -540 156 -523Q145 -505 140 -485Q136 -468 127 -463Q117 -458 100 -460L58 -467Q63 -512 81 -546Q99 -580 126 -603Q153 -625 188 -637Q223 -649 263 -649Z'],
  "3": [507, 'M46 0ZM271 -649Q312 -649 345 -637Q379 -625 403 -604Q428 -583 441 -552Q455 -522 455 -485Q455 -454 447 -430Q439 -406 425 -388Q411 -370 391 -358Q371 -345 346 -337Q407 -321 438 -282Q469 -243 469 -185Q469 -140 452 -105Q436 -69 407 -44Q378 -20 340 -6Q302 7 259 7Q209 7 174 -6Q139 -18 114 -41Q89 -63 73 -93Q57 -124 46 -160L82 -175Q96 -181 109 -178Q122 -176 127 -164Q133 -151 142 -134Q150 -116 165 -100Q180 -84 202 -73Q225 -62 258 -62Q291 -62 314 -73Q338 -84 354 -102Q371 -119 379 -140Q387 -162 387 -182Q387 -208 380 -229Q374 -251 356 -266Q339 -282 308 -291Q277 -299 228 -299V-358Q268 -359 296 -367Q324 -376 341 -391Q359 -405 367 -426Q375 -446 375 -471Q375 -498 366 -518Q358 -539 344 -552Q330 -566 310 -573Q290 -579 267 -579Q243 -579 224 -572Q205 -565 189 -552Q174 -540 164 -523Q153 -505 148 -485Q144 -468 135 -463Q125 -458 108 -460L65 -467Q71 -512 89 -546Q106 -580 134 -603Q161 -625 196 -637Q230 -649 271 -649Z'],
  "4": [507, 'M17 0ZM397 -232H490V-186Q490 -178 486 -173Q481 -168 472 -168H397V0H326V-168H50Q40 -168 34 -173Q27 -178 25 -187L17 -228L321 -642H397ZM326 -494Q326 -517 329 -545L104 -232H326Z'],
  "5": [507, 'M45 0ZM428 -606Q428 -589 417 -578Q406 -566 380 -566H187L159 -400Q183 -406 205 -408Q227 -411 247 -411Q296 -411 333 -396Q371 -381 396 -355Q422 -329 435 -294Q448 -258 448 -217Q448 -166 430 -124Q413 -83 383 -54Q352 -24 311 -9Q269 7 221 7Q193 7 168 1Q143 -4 120 -14Q98 -23 79 -35Q60 -47 45 -61L70 -96Q79 -107 92 -107Q101 -107 112 -101Q123 -94 139 -85Q154 -77 175 -70Q196 -63 226 -63Q258 -63 284 -74Q310 -84 328 -104Q346 -124 355 -151Q365 -179 365 -213Q365 -243 357 -267Q348 -291 331 -308Q314 -325 289 -334Q264 -343 230 -343Q183 -343 129 -326L79 -341L129 -642H428Z'],
  "6": [507, 'M213 -423Q206 -413 199 -403Q192 -394 186 -384Q207 -398 232 -406Q257 -414 287 -414Q324 -414 357 -401Q391 -388 417 -362Q442 -336 457 -299Q472 -261 472 -213Q472 -167 456 -126Q440 -86 412 -56Q383 -26 344 -10Q304 7 255 7Q207 7 168 -9Q129 -25 102 -55Q75 -85 60 -128Q45 -171 45 -224Q45 -268 63 -318Q82 -368 121 -425L278 -655Q284 -664 296 -669Q308 -675 324 -675H400ZM128 -208Q128 -176 136 -150Q145 -123 161 -104Q177 -85 200 -74Q224 -63 254 -63Q284 -63 308 -74Q333 -85 350 -104Q367 -124 377 -150Q386 -176 386 -207Q386 -240 377 -266Q368 -292 351 -311Q334 -329 310 -339Q287 -349 258 -349Q228 -349 204 -337Q180 -326 163 -306Q146 -287 137 -262Q128 -236 128 -208Z'],
  "7": [507, 'M48 0ZM475 -642V-605Q475 -590 471 -580Q468 -570 464 -563L208 -29Q202 -17 191 -9Q181 0 164 0H104L365 -527Q376 -550 391 -566H68Q60 -566 54 -572Q48 -578 48 -586V-642Z'],
  "8": [507, 'M253 7Q206 7 167 -6Q127 -20 99 -45Q71 -70 56 -105Q40 -141 40 -185Q40 -250 71 -292Q102 -334 162 -352Q112 -372 87 -411Q62 -451 62 -505Q62 -542 75 -575Q89 -607 115 -632Q140 -656 175 -669Q210 -683 253 -683Q296 -683 332 -669Q367 -656 392 -632Q417 -607 431 -575Q445 -542 445 -505Q445 -451 420 -411Q395 -372 345 -352Q405 -334 436 -292Q467 -250 467 -185Q467 -141 451 -105Q436 -70 407 -45Q379 -20 340 -6Q301 7 253 7ZM253 -61Q283 -61 306 -70Q329 -79 345 -96Q361 -112 370 -135Q378 -159 378 -187Q378 -221 368 -246Q358 -270 341 -286Q324 -301 302 -309Q279 -316 253 -316Q228 -316 205 -309Q182 -301 165 -286Q148 -270 138 -246Q128 -221 128 -187Q128 -159 137 -135Q145 -112 161 -96Q177 -79 200 -70Q224 -61 253 -61ZM253 -384Q283 -384 303 -394Q324 -404 337 -421Q350 -438 355 -459Q361 -481 361 -504Q361 -527 354 -548Q348 -568 334 -584Q321 -599 301 -608Q280 -617 253 -617Q227 -617 206 -608Q186 -599 173 -584Q159 -568 152 -548Q146 -527 146 -504Q146 -481 151 -459Q157 -438 170 -421Q183 -404 203 -394Q224 -384 253 -384Z'],
  "9": [507, 'M64 0ZM322 -255Q332 -268 340 -279Q348 -291 355 -302Q332 -283 302 -273Q272 -263 239 -263Q204 -263 172 -275Q141 -288 116 -311Q92 -334 78 -369Q64 -403 64 -447Q64 -489 79 -526Q95 -563 122 -590Q150 -618 188 -633Q227 -649 272 -649Q318 -649 355 -634Q392 -619 418 -591Q444 -563 458 -525Q473 -487 473 -441Q473 -413 468 -388Q462 -364 453 -340Q444 -316 430 -292Q417 -269 400 -244L249 -19Q243 -11 232 -5Q221 0 207 0H132ZM394 -451Q394 -480 385 -505Q376 -529 360 -546Q343 -563 321 -572Q298 -581 271 -581Q243 -581 220 -572Q197 -562 180 -545Q164 -528 155 -505Q146 -481 146 -453Q146 -392 178 -359Q210 -326 267 -326Q297 -326 321 -336Q345 -346 361 -364Q377 -381 385 -404Q394 -426 394 -451Z'],
  "A": [579, 'M575 0H506Q495 0 488 -6Q480 -12 477 -21L422 -175H157L103 -21Q100 -13 92 -6Q84 0 73 0H4L245 -642H335ZM180 -238H399L309 -497Q304 -508 299 -524Q294 -540 290 -558Q285 -539 280 -523Q275 -508 271 -496Z'],
  "B": [544, 'M70 0V-642H266Q323 -642 364 -630Q404 -619 430 -597Q457 -575 469 -544Q481 -513 481 -474Q481 -451 474 -429Q467 -407 453 -388Q438 -370 417 -354Q396 -339 366 -330Q433 -317 467 -280Q501 -243 501 -183Q501 -142 487 -108Q473 -75 445 -51Q418 -26 378 -13Q338 0 287 0ZM159 -292V-70H286Q319 -70 344 -79Q368 -87 383 -103Q398 -118 406 -139Q413 -160 413 -185Q413 -234 382 -263Q351 -292 286 -292ZM159 -354H263Q295 -354 320 -363Q344 -371 360 -385Q376 -399 385 -419Q393 -439 393 -463Q393 -520 362 -546Q332 -572 266 -572H159Z'],
  "C": [533, 'M466 -134Q473 -134 479 -128L514 -90Q479 -44 428 -19Q377 7 307 7Q244 7 194 -17Q143 -41 107 -84Q71 -127 52 -188Q33 -248 33 -321Q33 -394 53 -454Q74 -514 111 -558Q148 -601 200 -625Q251 -649 314 -649Q376 -649 423 -627Q470 -605 505 -567L476 -526Q473 -522 469 -519Q464 -516 458 -516Q449 -516 439 -525Q429 -534 413 -544Q397 -555 373 -563Q349 -572 313 -572Q271 -572 237 -555Q202 -538 177 -506Q151 -473 137 -427Q124 -380 124 -321Q124 -261 138 -214Q153 -167 178 -135Q204 -103 238 -86Q272 -69 312 -69Q336 -69 356 -72Q375 -76 391 -83Q408 -90 422 -101Q437 -112 451 -127Q458 -134 466 -134Z'],
  "D": [615, 'M582 -321Q582 -249 561 -189Q540 -130 501 -88Q463 -46 409 -23Q355 0 290 0H68V-642H290Q355 -642 409 -618Q463 -595 501 -553Q540 -511 561 -452Q582 -393 582 -321ZM491 -321Q491 -379 477 -426Q462 -472 436 -504Q410 -536 373 -553Q335 -570 290 -570H157V-72H290Q335 -72 373 -89Q410 -105 436 -137Q462 -169 477 -216Q491 -262 491 -321Z'],
  "E": [488, 'M446 -642V-569H160V-359H390V-289H160V-72H446L446 0H71V-642Z'],
  "F": [459, 'M431 -642V-569H157V-347H390V-275H157V0H67V-642Z'],
  "G": [631, 'M579 -62Q532 -27 479 -10Q426 7 364 7Q289 7 229 -17Q168 -41 126 -84Q83 -127 61 -188Q38 -248 38 -321Q38 -394 60 -454Q82 -515 123 -558Q165 -601 223 -625Q282 -649 354 -649Q392 -649 423 -643Q455 -638 481 -627Q508 -617 531 -602Q554 -586 573 -568L548 -528Q542 -518 533 -516Q523 -513 512 -520Q500 -526 487 -535Q474 -544 455 -552Q437 -561 411 -566Q386 -572 351 -572Q300 -572 259 -555Q218 -537 189 -504Q160 -472 144 -425Q128 -378 128 -321Q128 -261 145 -213Q161 -166 192 -133Q222 -100 265 -82Q308 -65 361 -65Q402 -65 435 -74Q467 -84 498 -101V-242H406Q397 -242 392 -247Q386 -251 386 -259V-309H579V-62Z'],
  "H": [623, 'M555 0H465V-291H158V0H68V-642H158V-356H465V-642H555Z'],
  "I": [252, 'M170 0H82V-642H170Z'],
  "J": [319, 'M263 -222Q263 -168 252 -126Q241 -83 220 -54Q198 -24 167 -9Q135 7 93 7Q74 7 56 4Q37 1 17 -5Q18 -19 19 -32Q20 -45 21 -58Q22 -65 27 -70Q32 -75 41 -75Q47 -75 57 -71Q67 -67 84 -67Q128 -67 151 -104Q174 -140 174 -220V-642H263Z'],
  "K": [520, 'M149 -361H175Q189 -361 198 -366Q208 -370 214 -380L380 -621Q389 -632 398 -637Q408 -642 422 -642H498L303 -366Q287 -345 270 -336Q292 -329 311 -305L512 0H434Q418 0 410 -5Q403 -10 396 -19L226 -272Q218 -284 209 -288Q200 -293 182 -293H149V0H61V-642H149Z'],
  "L": [420, 'M156 -75H404V0H67V-642H156Z'],
  "M": [855, 'M408 -234Q414 -223 419 -211Q424 -199 429 -187Q434 -200 439 -211Q444 -223 450 -234L677 -627Q683 -637 689 -639Q696 -642 708 -642H773V0H695V-468Q695 -478 696 -490Q696 -502 697 -514L468 -112Q457 -92 436 -92H423Q402 -92 391 -112L157 -514Q160 -489 160 -468V0H82V-642H147Q159 -642 165 -639Q172 -637 178 -626L408 -234Z'],
  "N": [646, 'M119 -642Q130 -642 136 -639Q142 -636 149 -626L498 -146Q497 -158 496 -170Q495 -181 495 -191V-642H573V0H528Q518 0 511 -3Q504 -7 497 -16L148 -494Q149 -483 150 -473Q150 -462 150 -453V0H72V-642H119Z'],
  "O": [662, 'M627 -321Q627 -249 606 -188Q584 -128 546 -85Q507 -42 452 -17Q398 7 332 7Q266 7 211 -17Q156 -42 117 -85Q78 -128 57 -188Q35 -249 35 -321Q35 -393 57 -453Q78 -513 117 -557Q156 -601 211 -625Q266 -649 332 -649Q398 -649 452 -625Q507 -601 546 -557Q584 -513 606 -453Q627 -393 627 -321ZM536 -321Q536 -379 522 -426Q507 -473 481 -505Q454 -538 416 -555Q378 -572 332 -572Q285 -572 247 -555Q209 -538 182 -505Q155 -473 141 -426Q126 -379 126 -321Q126 -262 141 -216Q155 -169 182 -136Q209 -104 247 -87Q285 -70 332 -70Q378 -70 416 -87Q454 -104 481 -136Q507 -169 522 -216Q536 -262 536 -321Z'],
  "P": [517, 'M161 -239V0H72V-642H256Q314 -642 358 -627Q401 -613 429 -587Q458 -562 471 -525Q485 -488 485 -442Q485 -397 470 -360Q456 -323 427 -296Q397 -269 355 -254Q312 -239 256 -239ZM161 -310H256Q290 -310 316 -319Q343 -329 361 -347Q378 -364 387 -389Q396 -413 396 -442Q396 -504 362 -538Q327 -572 256 -572H161Z'],
  "Q": [673, 'M632 -321Q632 -236 604 -169Q575 -102 523 -58L689 132H615Q599 132 586 127Q574 123 563 111L454 -16Q400 7 337 7Q271 7 216 -17Q162 -42 123 -85Q83 -128 62 -188Q41 -249 41 -321Q41 -393 62 -453Q83 -513 123 -557Q162 -601 216 -625Q271 -649 337 -649Q403 -649 458 -625Q512 -601 551 -557Q590 -513 611 -453Q632 -393 632 -321ZM542 -321Q542 -379 527 -426Q513 -473 486 -505Q459 -538 422 -555Q384 -572 337 -572Q290 -572 252 -555Q214 -538 188 -505Q161 -473 146 -426Q132 -379 132 -321Q132 -262 146 -216Q161 -169 188 -136Q214 -104 252 -87Q290 -70 337 -70Q384 -70 422 -87Q459 -104 486 -136Q513 -169 527 -216Q542 -262 542 -321Z'],
  "R": [543, 'M161 -267V0H72V-642H248Q306 -642 349 -629Q392 -617 419 -594Q447 -570 460 -537Q473 -504 473 -463Q473 -430 463 -400Q453 -371 434 -348Q416 -324 388 -307Q361 -291 326 -282Q334 -276 342 -270Q349 -263 356 -254L528 0H449Q426 0 414 -18L262 -247Q254 -257 246 -262Q237 -267 220 -267ZM161 -332H244Q279 -332 306 -341Q333 -350 351 -366Q369 -383 378 -406Q387 -429 387 -457Q387 -572 248 -572H161Z'],
  "S": [459, 'M389 -541Q382 -527 369 -527Q362 -527 352 -534Q342 -542 327 -551Q313 -560 293 -568Q272 -575 244 -575Q217 -575 197 -568Q177 -560 163 -547Q150 -533 143 -515Q136 -498 136 -477Q136 -450 149 -433Q161 -415 181 -403Q202 -390 228 -381Q253 -372 280 -362Q307 -352 333 -340Q359 -327 379 -308Q399 -290 412 -262Q424 -235 424 -195Q424 -153 411 -116Q397 -79 371 -52Q345 -24 307 -9Q269 7 220 7Q161 7 111 -16Q62 -39 27 -77L53 -119Q56 -125 61 -128Q66 -131 73 -131Q83 -131 94 -121Q105 -111 123 -99Q140 -87 164 -77Q188 -67 222 -67Q250 -67 272 -75Q294 -83 309 -99Q325 -114 333 -135Q341 -156 341 -182Q341 -211 328 -229Q316 -248 296 -260Q275 -273 250 -281Q224 -290 197 -299Q170 -309 144 -321Q118 -333 98 -352Q78 -372 65 -400Q53 -429 53 -472Q53 -506 65 -538Q78 -570 102 -594Q126 -619 162 -634Q197 -649 243 -649Q294 -649 337 -632Q380 -615 411 -582Z'],
  "T": [487, 'M476 -642V-567H289V0H199V-567H12V-642Z'],
  "U": [642, 'M321 -70Q359 -70 390 -84Q420 -97 441 -121Q462 -146 473 -179Q484 -212 484 -252V-642H573V-252Q573 -196 556 -149Q538 -102 506 -67Q473 -32 426 -12Q379 7 321 7Q262 7 216 -12Q169 -32 136 -67Q104 -102 86 -149Q68 -196 68 -252V-642H157V-252Q157 -212 168 -179Q179 -146 200 -121Q221 -97 252 -84Q282 -70 321 -70Z'],
  "V": [567, 'M3 -642H75Q86 -642 94 -636Q101 -630 104 -621L263 -171Q269 -156 275 -138Q280 -121 285 -101Q289 -121 294 -138Q299 -156 305 -171L463 -621Q466 -629 474 -635Q481 -642 493 -642H564L324 0H244Z'],
  "W": [890, 'M6 -642H81Q92 -642 100 -636Q108 -630 110 -621L235 -178Q242 -155 248 -124Q250 -139 254 -153Q257 -167 261 -179L404 -621Q407 -629 415 -635Q423 -642 435 -642H460Q472 -642 480 -636Q487 -630 490 -621L633 -178Q637 -167 641 -153Q644 -140 647 -125Q650 -140 653 -153Q656 -167 659 -178L783 -621Q786 -629 794 -635Q803 -642 814 -642H884L689 0H608L454 -486Q452 -493 449 -501Q447 -509 445 -519Q443 -509 441 -501Q438 -493 436 -486L281 0H201Z'],
  "X": [519, 'M199 -329 13 -642H102Q111 -642 116 -638Q120 -635 124 -629L265 -379Q269 -388 273 -394L403 -628Q407 -634 411 -638Q416 -642 423 -642H508L321 -334L514 0H425Q416 0 410 -5Q405 -11 401 -17L256 -278Q253 -271 250 -266L111 -17Q107 -10 102 -5Q97 0 88 0H5Z'],
  "Y": [487, 'M288 -256V0H199V-255L0 -642H78Q89 -642 96 -636Q104 -630 108 -621L218 -374Q227 -358 233 -345Q239 -332 244 -318Q249 -332 255 -345Q261 -358 270 -373L378 -621Q382 -628 390 -635Q397 -642 408 -642H487Z'],
  "Z": [468, 'M444 -642V-609Q444 -593 435 -580L135 -72H438V0H27V-35Q27 -42 30 -48Q32 -55 36 -61L336 -569H44V-642Z'],
  "-": [306, 'M37 -319H270V-246H37Z'],
};
const PLATE = 512; // 貼圖邊長；左上：排號，右上：座號，下方：椅背上的長牌
class PlateArt {
  constructor() {
    const c = document.createElement('canvas');
    c.width = c.height = PLATE;
    this.ctx = c.getContext('2d');
    this.texture = new THREE.CanvasTexture(c);
    this.texture.flipY = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }
  draw(color, row, seat) {
    const g = this.ctx;
    g.globalAlpha = 1;
    g.fillStyle = color;
    g.fillRect(0, 0, PLATE, PLATE);
    let n = 7; // 固定的亂數，每次畫出同樣的拉絲紋
    for (let i = 0; i < 900; i++) {
      n = (n * 16807) % 2147483647;
      g.globalAlpha = 0.012 + (n % 97) / 97 * 0.03;
      g.fillStyle = n & 1 ? '#fff' : '#000';
      g.fillRect((n >> 5) % PLATE - 60, (n >> 9) % PLATE, 60 + (n % 140), 1);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#2f2b27';
    this.#text(row, 128, 128, 102, 176);
    this.#text(seat, 384, 128, 102, 176);
    this.#text([row, seat].filter(Boolean).join('-'), 256, 341, 96, 372);
    this.texture.needsUpdate = true;
  }
  #text(text, x, y, height, room) {
    if (!text) return;
    const g = this.ctx;
    const chars = [...text];
    let k = height / 644; // 數字高 644 單位
    const track = 26;
    if (chars.every((c) => GLYPHS[c])) {
      const pad = (c) => (c === '-' ? 70 : 0); // 「排號-座號」的短線兩邊留空
      const width = chars.reduce((w, c) => w + GLYPHS[c][0] + track + pad(c) * 2, -track);
      k = Math.min(k, room / width);
      g.save();
      g.translate(x - (width * k) / 2, y + 322 * k);
      g.scale(k, k);
      for (const c of chars) { g.translate(pad(c), 0); g.fill(new Path2D(GLYPHS[c][1])); g.translate(GLYPHS[c][0] + track + pad(c), 0); }
      g.restore();
      return;
    }
    // 數字與英文字母以外的字（例如「特1」）用頁面字型
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${height * 1.12}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`;
    g.save();
    g.translate(x, y + height * 0.04);
    const fit = Math.min(1, room / g.measureText(text).width);
    g.scale(fit, fit);
    g.fillText(text, 0, 0);
    g.restore();
  }
}

/* ------------------------------------------------------------------ 材質與光線 */
const FOLD = rad(82.2);
const HINGE = { y: 0.3171, z: 0.1597 }; // 轉軸固定不動，位置由壓下與收起的照片反推
const LOW = -8, HIGH = 90; // 俯仰範圍：從貼近地面往上看，到正上方
const CENTER = { x: 0, y: 0.452, z: 0.0885 };
// 三個號碼牌各自的觀看角度
const PLATES = {
  row: { yaw: -74, pitch: 9, zoom: 2, x: -0.197, y: 0.4915, z: 0.118 },
  seat: { yaw: -12, pitch: 5, zoom: 2.05, x: 0, y: 0.4425, z: 0.1475 },
  top: { yaw: -8, pitch: 60, zoom: 2.6, x: 0, y: 0.875, z: -0.187 },
};
const GLSL_HEAD = /* glsl */`
uniform sampler2D hcMapB, hcLightB, hcReliefB, hcTravelA, hcTravelB;
uniform vec3 hcStep, hcPickA, hcPickB;
uniform float hcSide, hcFold, hcWipe, hcHover, hcGloss, hcRelief, hcVelvet, hcDyeA, hcDyeB;
uniform vec3 hcGroundA, hcLeafA, hcGroundB, hcLeafB;
varying float vHcY;
varying vec2 vHcUvB;
float hcAmount;
#ifdef HC_FLAP
uniform sampler2D hcFlapA, hcFlapB; uniform float hcOpen; varying vec2 vHcFlap; varying float vHcOwn;
#endif
// 歌劇院換樓層：把一樓布面的底色與葉子換成該樓層的顏色，織紋不變
vec3 hcDye(vec3 c, vec3 ground, vec3 leaf, float on) {
  if (on < 0.5) return c;
  float t = dot(c - vec3(0.479, 0.0030, 0.0091), vec3(0.328, 0.0365, 0.0376)) / 0.1103;
  return t < 0.0 ? ground * max(0.0, 1.0 + 0.7 * t) : mix(ground, leaf, t);
}
// 椅墊正在動：取前後兩個角度的光影混合，陰影才會跟著椅墊走，不會提早出現
float hcTravel(sampler2D m, vec2 uv) {
  return dot(texture2D(m, vec2(uv.x, (uv.y + hcStep.x) / 3.0)).rgb, hcPickA) + dot(texture2D(m, vec2(uv.x, (uv.y + hcStep.y) / 3.0)).rgb, hcPickB);
}
vec3 hcTone(vec3 c) {
  const float s = 0.76; float p = max(c.r, max(c.g, c.b)); if (p < s) return c;
  float d = 1.0 - s, n = 1.0 - d * d / (p + d - s); c *= n / p;
  return mix(c, vec3(n), 1.0 - 1.0 / (0.15 * (p - n) + 1.0));
}`;
const GLSL_MAP = /* glsl */`
#include <map_fragment>
hcAmount = 0.0;
diffuseColor.rgb = hcDye(diffuseColor.rgb, hcGroundA, hcLeafA, hcDyeA);
if (hcWipe > 0.0) {
  hcAmount = 1.0 - smoothstep(hcWipe * 1.16 - 0.19, hcWipe * 1.16 - 0.03, vHcY);
  diffuseColor.rgb = mix(diffuseColor.rgb, hcDye(texture2D(hcMapB, vHcUvB).rgb, hcGroundB, hcLeafB, hcDyeB), hcAmount);
}`;
const GLSL_NORMAL = /* glsl */`
#include <normal_fragment_maps>
#ifdef USE_NORMALMAP_TANGENTSPACE
if (hcWipe > 0.0) {
  vec3 hcN = texture2D(hcReliefB, vHcUvB).xyz * 2.0 - 1.0;
  hcN.xy *= normalScale;
  normal = normalize(mix(normal, normalize(tbn * hcN), hcAmount));
}
#endif`;
const GLSL_LIGHT = /* glsl */`
{
  vec3 bake = texture2D(aoMap, vAoMapUv).rgb;
  if (hcWipe > 0.0) bake = mix(bake, texture2D(hcLightB, vAoMapUv).rgb, hcAmount);
  float lit = hcFold < 0.5 ? bake.g : bake.b;
  if (hcStep.z > 0.0) {
    float way = hcTravel(hcTravelA, vAoMapUv);
    if (hcWipe > 0.0) way = mix(way, hcTravel(hcTravelB, vAoMapUv), hcAmount);
    // 移動中的光影圖解析度較低，圓角與接縫的細節由高解析度圖補回來；只補壓下與收起兩端一致的部分，椅墊遮住的地方才不會留下痕跡
    vec2 low = vec2(texture2D(hcTravelA, vec2(vAoMapUv.x, vAoMapUv.y / 3.0)).r, texture2D(hcTravelA, vec2(vAoMapUv.x, (vAoMapUv.y + 2.0) / 3.0)).b);
    if (hcWipe > 0.0) low = mix(low, vec2(texture2D(hcTravelB, vec2(vAoMapUv.x, vAoMapUv.y / 3.0)).r, texture2D(hcTravelB, vec2(vAoMapUv.x, (vAoMapUv.y + 2.0) / 3.0)).b), hcAmount);
    vec2 fine = bake.gb - low;
    way = max(0.0, way + max(0.0, min(fine.x, fine.y)) + min(0.0, max(fine.x, fine.y)));
    lit = mix(lit, way, hcStep.z);
  }
#ifndef HC_FLAP
  if (hcSide > 0.0) lit = max(lit, 0.58 * hcSide * hcFold * smoothstep(0.35, 0.9, dot(normalize(vNormal), normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz)))); // 扶手轉開後，光照得到收起的椅墊側邊
#endif
#ifdef HC_FLAP
  vec3 flap = texture2D(hcFlapA, vHcFlap).rgb;
  if (hcWipe > 0.0) flap = mix(flap, texture2D(hcFlapB, vHcFlap).rgb, hcAmount);
  lit = mix(mix(lit, flap.r, vHcOwn), mix(flap.g, flap.b, hcFold), hcOpen); // 闔上時和一般扶手用同一份光影，椅墊的影子才會跟著走
#endif
  lit = lit * lit * 2.0;
  vec3 smoothN = normalize(vNormal);
  vec3 key = normalize((viewMatrix * vec4(-0.62, 0.62, 0.48, 0.0)).xyz);
  float relief = 1.0 + hcRelief * (dot(normal, key) - dot(smoothN, key));
  float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
  reflectedLight.directDiffuse = vec3(0.0);
  reflectedLight.directSpecular = vec3(0.0);
  reflectedLight.indirectDiffuse = diffuseColor.rgb * lit * (relief + hcVelvet * rim) * (1.0 + hcHover);
  reflectedLight.indirectSpecular *= min(1.0, lit * 1.15) * hcGloss;
}`;

function makeMaterial(kind, shared, own, flap = false, rise = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: { wood: 0.4, fabric: 0.9, plate: 0.34, hardware: 0.42 }[kind], metalness: kind === 'plate' ? 0.25 : 0 });
  if (flap) m.defines.HC_FLAP = '';
  if (rise) m.defines.HC_RISE = '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHcY;\nvarying vec2 vHcUvB;\nuniform vec2 hcPartA, hcPartB;\n#ifdef HC_FLAP\nattribute vec2 hcFlapUv; attribute float hcOwn; varying vec2 vHcFlap; varying float vHcOwn;\n#endif\n#ifdef HC_RISE\nattribute float hcRise; attribute vec2 hcLow; uniform float hcLift; uniform vec3 hcUp;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef HC_RISE\ntransformed -= hcUp * hcRise * (1.0 - hcLift);\n#endif')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
#ifdef HC_RISE
  vMapUv = mix(hcLow, vMapUv, hcLift);
#endif
  vHcUvB = vec2(vMapUv.x, hcPartB.x + vMapUv.y * hcPartB.y);
  vMapUv.y = hcPartA.x + vMapUv.y * hcPartA.y;
#endif
#ifdef USE_NORMALMAP
  vNormalMapUv.y = hcPartA.x + vNormalMapUv.y * hcPartA.y;
#endif
#ifdef HC_FLAP
  vHcFlap = hcFlapUv; vHcOwn = hcOwn;
#endif`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHcY = (modelMatrix * vec4(transformed, 1.0)).y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${GLSL_HEAD}`)
      .replace('#include <map_fragment>', GLSL_MAP)
      .replace('#include <normal_fragment_maps>', GLSL_NORMAL)
      .replace('#include <aomap_fragment>', GLSL_LIGHT)
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = hcTone(gl_FragColor.rgb);');
  };
  m.customProgramCacheKey = () => `hall-chair-${kind}${flap ? '-flap' : ''}`;
  return m;
}

// 只供木料反光使用的攝影棚：四面柔光板，位置和烘焙光影時相同
function studio(renderer) {
  const scene = new THREE.Scene();
  const flat = (v, side) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(v), side });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16), flat(0.34, THREE.BackSide)));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(8.9, 40), flat(0.2, THREE.DoubleSide));
  ground.rotation.x = Math.PI / 2;
  ground.position.y = -1.2;
  scene.add(ground);
  for (const [x, y, z, size, power] of [[-2.7, 2.9, 2.3, 2.3, 9], [2.3, 2.1, 2.7, 2.2, 4.2], [2, 2.4, -2.4, 2.1, 6], [-2.1, 1.9, -2.4, 2.1, 4.5], [0, 4.5, 0, 2.6, 2]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), flat(power, THREE.DoubleSide));
    p.position.set(x, y, z);
    p.lookAt(0, 0.4, 0);
    scene.add(p);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return env;
}

const FLOOR = 'data:image/jpeg;base64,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';

// 廳院牆面（選用，加上 wall 屬性才出現）：牆面立在椅子後方，永遠面向鏡頭，紋路隨視角左右滑動；從上方看時只剩地板
const BACK = 1.15; // 牆面離椅子中心的距離，公尺
const WALL = { width: (BACK * Math.PI * 2) / 2, height: 2.7 }; // 圖檔涵蓋的範圍；繞一圈剛好重複兩次，轉再多圈也看不到接縫
const wallCache = new Map();
const loadWall = (url) => {
  if (!wallCache.has(url)) {
    const job = new THREE.TextureLoader().loadAsync(url).then((t) => { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
    job.catch(() => wallCache.delete(url));
    wallCache.set(url, job);
  }
  return wallCache.get(url);
};
function makeWall(size) {
  const w = 9;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, -BACK, w, 0, -BACK, w, 5, -BACK, -w, 5, -BACK, -w, 0, -BACK, w, 0, -BACK, w, 0, w, -w, 0, w], 3));
  g.setAttribute('ground', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
  const color = () => ({ value: new THREE.Vector3() });
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { wallA: { value: null }, wallB: { value: null }, groundA: color(), groundB: color(), edgeA: color(), edgeB: color(), blend: { value: 0 }, turn: { value: 0 }, show: { value: 0 }, size },
    vertexShader: 'attribute float ground; varying vec3 vAt; varying float vGround; void main() { vAt = position; vGround = ground; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // 燈光集中在椅子周圍，往兩側、往上漸暗；牆腳有一道柔和的暗影
    fragmentShader: `
uniform sampler2D wallA, wallB; uniform vec3 groundA, groundB, edgeA, edgeB; uniform vec2 size; uniform float blend, turn, show; varying vec3 vAt; varying float vGround;
void main() {
  vec3 c; float lit;
  if (vGround < 0.5) {
    vec2 uv = vec2((vAt.x - turn) / ${WALL.width.toFixed(4)}, vAt.y / ${WALL.height.toFixed(2)});
    c = mix(texture2D(wallA, uv, 1.2).rgb, texture2D(wallB, uv, 1.2).rgb, blend);
    lit = mix(0.60, 1.04, exp(-vAt.x * vAt.x * 0.42)) * mix(1.0, 0.74, smoothstep(0.7, 2.2, vAt.y)) * mix(0.62, 1.0, smoothstep(0.0, 0.34, vAt.y));
  } else {
    c = mix(groundA, groundB, blend);
    lit = mix(1.04, 0.60, smoothstep(0.35, 2.5, length(vAt.xz))) * mix(0.62, 1.0, smoothstep(0.0, 0.55, vAt.z + ${BACK.toFixed(2)}));
  }
  c *= mix(vec3(1.0), mix(edgeA, edgeB, blend), smoothstep(0.40, 0.68, length(gl_FragCoord.xy / size - vec2(0.5, 0.46))) * smoothstep(0.34, 0.74, gl_FragCoord.y / size.y)); // 畫面上方兩角再暗一些，疊在上面的白色標誌才清楚
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; // 細微雜點，讓漸層看不出一圈圈的色階
  gl_FragColor = vec4(c * lit + grain * 1.5 / 255.0, 1.0) * show;
}`,
  }));
  mesh.position.z = CENTER.z;
  mesh.renderOrder = -2;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ 元件 */
const CSS = /* css */`
:host{display:block;position:relative;aspect-ratio:1;min-width:0;--_a:var(--chair-accent,#1f1f1f);--_o:var(--chair-on-accent,#fff);font-family:var(--chair-font,inherit);-webkit-tap-highlight-color:transparent}
:host([hidden]){display:none}
.stage{position:absolute;inset:0;outline:none;touch-action:none;cursor:grab;border-radius:inherit;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
:host([page-scroll]) .stage{touch-action:pan-y}
.stage.hit{cursor:pointer}.stage.drag{cursor:grabbing}
.stage:focus-visible{box-shadow:inset 0 0 0 3px var(--_a)}
canvas{display:block;width:100%;height:100%;opacity:0;transition:opacity .5s}
.ready canvas{opacity:1}
.load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:14px;text-align:center;opacity:.8;pointer-events:none}
.load i{display:block;width:120px;height:3px;margin:10px auto 0;border-radius:3px;background:color-mix(in srgb,currentColor 22%,transparent);overflow:hidden}
.load b{display:block;height:100%;width:0;background:currentColor;transition:width .2s}
.ready .load{display:none}.bad i{display:none}
.ui{position:absolute;left:12px;right:12px;bottom:14px;display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none}
.act{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 14px}
button{pointer-events:auto;font:inherit;font-size:16px;font-weight:600;line-height:1;min-height:44px;cursor:pointer;touch-action:manipulation;border-radius:999px}
button:focus-visible{outline:3px solid var(--_a);outline-offset:3px}
.fold{padding:0 22px;border:0;background:var(--_a);color:var(--_o);transition:filter .15s,background-color .5s}
.fold:hover{filter:brightness(1.12)}.fold:active{filter:brightness(.92)}
.floors{display:flex;padding:3px;border-radius:999px;background:rgb(255 255 255/.86);color:#241c1a;box-shadow:0 1px 5px rgb(0 0 0/.18)}
.floors[hidden]{display:none}
.floors button{display:flex;align-items:center;gap:7px;min-height:40px;padding:0 13px 0 8px;border:0;background:none;color:inherit;transition:background-color .2s,color .2s}
.floors i{width:22px;height:22px;border-radius:50%;background:linear-gradient(125deg,var(--l) 50%,var(--g) 50.5%);box-shadow:0 0 0 1.5px rgb(255 255 255/.9)}
.floors button:hover{background:color-mix(in srgb,currentColor 10%,transparent)}
.floors button[aria-pressed=true]{background:var(--chair-pick,#241c1a);color:var(--chair-on-pick,#fff)}
.ui.narrow .act{gap:8px}.ui.narrow button{font-size:15px}.ui.narrow .fold{padding:0 15px}
.ui.narrow .floors button{gap:5px;padding:0 9px 0 6px}.ui.narrow .floors i{width:18px;height:18px}
.ui.tiny .act{gap:6px}.ui.tiny button{font-size:14px}.ui.tiny .fold{padding:0 11px}.ui.tiny .floors button{gap:4px;padding:0 6px 0 4px}.ui.tiny .floors i{width:15px;height:15px}
.hint{margin:0;font-size:14px;line-height:1.4;text-align:center;transition:opacity .4s}
.hint.off,.ui.near .hint{opacity:0}.ui.busy .hint{opacity:1}
.ui.small .hint{display:none}.ui.small button{min-height:36px;font-size:14px}.ui.small .fold{padding:0 14px}.ui.small .act{gap:6px}
.ui.small .floors button{min-height:32px;padding:0 8px 0 5px;gap:4px}.ui.small .floors i{width:14px;height:14px}
.ui.wait{visibility:hidden}
:host([no-ui]) .ui{display:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media(prefers-reduced-motion:reduce){canvas,.hint{transition:none}}`;

export class HallChair extends HTMLElement {
  static observedAttributes = ['hall', 'floor', 'row', 'raw', 'seat', 'cushion', 'lang', 'yaw', 'pitch', 'zoom', 'auto-rotate', 'follow', 'wall', 'armrest', 'back'];
  /** 模型所在資料夾 */
  static base = new URL('./models/', import.meta.url).href;
  /** 選用：改由自己提供模型，{ opera: 網址 | ArrayBuffer | () => ArrayBuffer }；也可在載入這支程式前先設定 window.hallChairModels */
  static models = globalThis.hallChairModels ?? {};
  /** 各廳的牆面：{ opera: { image: '牆面圖檔', ground: '#地板色', edge: '#畫面上方兩角疊上的暗色，可省略' }, … }，搭配 wall 屬性使用 */
  static walls = {};
  /** 四廳共用的椅子外形檔名，例如 'chair'：各廳的檔案只放圖，總下載量較小。沒設定時，每一廳的檔案自帶外形 */
  static shape = null;

  #hall = 'opera';
  #floor = '1F';
  #shown = null; // 畫面上正在顯示的 { hall, floor, set }
  #three = null;
  #token = 0;
  #raf = 0;
  #last = 0;
  #visible = false;
  #fold = { up: false, now: 0, from: 0, to: 0, t0: 0, ms: 0 }; // up：放手時該停在哪裡；to：現在正往哪裡動
  #hand = { on: false, t0: 0, wait: 0, back: 0 }; // 用手壓著椅墊
  #wipe = null;
  #high = { now: 0, from: 0, to: 0, t0: 0 }; // 高椅背：now 長高的程度
  #arm = { kind: false, now: 0, from: 0, to: 0, t0: 0 }; // 可開式扶手：kind 是否換上、now 轉開的程度
  #home = { yaw: -42, pitch: 28, zoom: 1 };
  #view = { yaw: -42, pitch: 28, zoom: 1, ...CENTER, panX: 0, panY: 0 };
  #goal = { yaw: -42, pitch: 28, zoom: 1, ...CENTER, panX: 0, panY: 0 }; // panX、panY：平移的像素，以大小 1 計
  #lifted = false; // 為了看座號而收起椅墊，看完要放回去
  #lean = { yaw: 0, pitch: 0 };
  #spin = 0;
  #tapped = -1e4; // 上一次按中鍵的時間
  #rest = 0;
  #brisk = 0; // 鍵盤與滾輪操作後的短時間內，轉動要跟得緊
  #pointers = new Map();
  #hover = 0;
  #hoverGoal = 0;
  #off = [];

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style><div class="stage" tabindex="0" role="group" part="stage"><canvas aria-hidden="true"></canvas><div class="load"><span></span><i><b></b></i></div></div><div class="ui wait"><p class="hint" part="hint"></p><div class="act"><div class="floors" role="group" part="floors" hidden>${Object.entries(FLOORS).map(([f, c]) => `<button type="button" part="floor" data-floor="${f}" style="--g:${c.ground};--l:${c.leaf}"><i></i>${f}</button>`).join('')}</div><button type="button" class="fold" part="button"></button></div></div><span class="sr" aria-live="polite"></span>`;
    this.$ = { stage: root.querySelector('.stage'), load: root.querySelector('.load'), bar: root.querySelector('.load b'), ui: root.querySelector('.ui'), hint: root.querySelector('.hint'), button: root.querySelector('.fold'), floors: root.querySelector('.floors'), say: root.querySelector('.sr') };
  }

  /* ---- 對外介面 ---- */
  get hall() { return this.#hall; }
  set hall(v) { this.setAttribute('hall', v); }
  /** 歌劇院目前的樓層；其他廳是 null */
  get floor() { return this.#hall === 'opera' ? this.#floor : null; }
  set floor(v) { this.setAttribute('floor', v); }
  /** 排號（扶手外側） */
  get row() { return this.#plateText('row'); }
  set row(v) { this.setAttribute('row', v ?? ''); }
  /** 座號（椅墊下方） */
  get seat() { return this.#plateText('seat'); }
  set seat(v) { this.setAttribute('seat', v ?? ''); }
  /** 椅墊：down 壓下、up 收起 */
  get cushion() { return this.#fold.up ? 'up' : 'down'; }
  set cushion(v) { this.setAttribute('cushion', v === 'up' ? 'up' : 'down'); }
  /** 像用手壓一下椅墊，過一會兒放開，椅墊自己彈回 */
  press(ms = 600) { this.#push(); this.#letGo(ms); }
  toggleCushion() { this.#lifted = false; this.cushion = this.cushion === 'down' ? 'up' : 'down'; }
  /** 可開式扶手：null 一般扶手、'closed' 闔上、'open' 轉開 */
  get armrest() { return this.hasAttribute('armrest') ? (this.getAttribute('armrest') === 'open' ? 'open' : 'closed') : null; }
  set armrest(v) { if (v) this.setAttribute('armrest', v === 'open' ? 'open' : 'closed'); else this.removeAttribute('armrest'); }
  toggleArmrest() { this.armrest = this.armrest === 'open' ? 'closed' : 'open'; }
  /** 椅背高度：null 一般、'high' 高椅背 */
  get back() { return this.getAttribute('back') === 'high' ? 'high' : null; }
  set back(v) { if (v === 'high') this.setAttribute('back', 'high'); else this.removeAttribute('back'); }
  toggleBack() { this.back = this.back ? null : 'high'; }
  turnTo({ yaw, pitch, zoom, x, y, z } = {}) {
    const G = this.#goal;
    if (Number.isFinite(yaw)) G.yaw = this.#view.yaw + ((((yaw - this.#view.yaw) % 360) + 540) % 360) - 180; // 走最短的方向
    if (Number.isFinite(pitch)) G.pitch = clamp(pitch, LOW, HIGH);
    if (Number.isFinite(zoom)) G.zoom = clamp(zoom, ...ZOOM);
    Object.assign(G, { x: x ?? CENTER.x, y: y ?? CENTER.y, z: z ?? CENTER.z, panX: 0, panY: 0 });
    this.#spin = 0;
    this.#rest = performance.now() + 12000;
    if (this.#lifted) { this.#lifted = false; this.cushion = 'down'; }
    if (calm()) Object.assign(this.#view, G);
    this.#wake();
  }
  resetView() { this.turnTo(this.#home); }
  /** 轉過去看號碼牌：row 扶手外側、seat 椅墊下方（會先收起椅墊）、top 椅背正上方 */
  lookAt(part) {
    const p = PLATES[part];
    if (!p) return;
    const wasDown = part === 'seat' && (this.cushion === 'down' || this.#lifted);
    const right = part === 'row' && (((this.#view.yaw % 360) + 360) % 360) < 180; // 看離目前角度較近的那一側扶手
    if (part === 'seat') this.#lifted = false;
    const up = part === 'top' && this.back && this.#three?.high ? this.#three.high.rise : { y: 0, z: 0 }; // 高椅背的長牌在更高的地方
    this.turnTo({ ...(right ? { ...p, yaw: -p.yaw, x: -p.x } : p), y: p.y + up.y, z: p.z + up.z });
    this.#rest = Infinity; // 看號碼時先不要自動轉走
    if (wasDown) { this.cushion = 'up'; this.#lifted = true; }
  }
  /** 目前的角度與大小 */
  get view() { const { yaw, pitch, zoom } = this.#view; return { yaw, pitch, zoom }; }
  preload(v) {
    const h = hallName(v);
    if (!h) return Promise.reject(new Error(`沒有這個廳：${v}`));
    if (this.hasAttribute('wall') && HallChair.walls[h]) loadWall(HallChair.walls[h].image).catch(() => {});
    return loadHall(h).then(() => h);
  }
  async prepare(v) {
    const h = await this.preload(v);
    const { set } = await loadHall(h);
    for (const t of [set.wood, set.fabric, set.relief, set.light, set.travel]) { // 一格畫面送一張，不影響正在進行的動畫
      await new Promise((ok) => requestAnimationFrame(ok));
      this.#three?.renderer.initTexture(t);
    }
    return h;
  }
  /** 目前畫面存成圖片（data URL） */
  snapshot(type = 'image/png', quality) { this.#draw(); return this.#three.renderer.domElement.toDataURL(type, quality); }

  attributeChangedCallback(name, old, v) {
    if (old === v) return;
    if (name === 'hall') {
      const h = hallName(v);
      if (!h) { console.warn(`<hall-chair> 沒有這個廳：${v}`); return; }
      this.#hall = h;
      this.#label();
      if (this.#three) this.#show();
    } else if (name === 'auto-rotate') {
      if (v !== null) this.#rest = 0; // 加上這個屬性就馬上開始轉
      this.#wake();
    } else if (name === 'floor') {
      const f = v === null ? '1F' : floorName(v);
      if (!f) { console.warn(`<hall-chair> 沒有這個樓層：${v}`); return; }
      this.#floor = f;
      this.#label();
      if (this.#three) this.#show();
    } else if (name === 'row' || name === 'raw' || name === 'seat') {
      this.#label();
      this.#drawPlates();
    } else if (name === 'cushion') this.#setCushion(v === 'up');
    else if (name === 'wall') this.#paintWall(true);
    else if (name === 'armrest') this.#setArm();
    else if (name === 'back') this.#setBack();
    else if (name === 'lang') this.#label();
    else if (name === 'yaw' || name === 'pitch' || name === 'zoom') {
      const n = parseFloat(v);
      if (Number.isFinite(n)) { this.#home[name] = n; if (this.#three) this.turnTo({ [name]: n }); else this.#view[name] = this.#goal[name] = n; }
    } else this.#wake();
  }

  connectedCallback() {
    this.#label();
    const on = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); this.#off.push(() => el.removeEventListener(type, fn, opt)); };
    const s = this.$.stage;
    on(s, 'pointerdown', (e) => this.#down(e));
    on(s, 'pointermove', (e) => this.#move(e));
    on(s, 'pointerup', (e) => this.#up(e));
    on(s, 'pointercancel', (e) => this.#up(e, true));
    on(s, 'pointerleave', () => { this.#hoverGoal = 0; this.#wake(); });
    on(s, 'mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // 不要出現瀏覽器的自動捲動
    on(s, 'contextmenu', (e) => { if (this.#pointers.size) e.preventDefault(); }); // 手指長按時不要跳出選單
    on(s, 'dragstart', (e) => e.preventDefault());
    on(s, 'wheel', (e) => this.#wheel(e), { passive: false });
    on(s, 'touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false }); // page-scroll 時，雙指仍歸椅子
    on(s, 'keydown', (e) => this.#key(e));
    on(this.$.button, 'click', () => { this.toggleCushion(); this.#pause(8000); });
    on(this.$.floors, 'click', (e) => { const f = e.target.closest('button')?.dataset.floor; if (f) { this.floor = f; this.#pause(4000); } });
    on(window, 'pointermove', (e) => this.#followPointer(e), { passive: true });
    const io = new IntersectionObserver((list) => {
      this.#visible = list[list.length - 1].isIntersecting;
      if (this.#visible) { this.#start(); this.#wake(); }
    }, { rootMargin: '120px' });
    io.observe(this);
    const ro = new ResizeObserver(() => this.#resize());
    ro.observe(this.$.stage);
    ro.observe(this); // 只改 padding 時也要重新安排位置
    this.#off.push(() => io.disconnect(), () => ro.disconnect());
  }

  disconnectedCallback() {
    this.#off.forEach((f) => f());
    this.#off = [];
    cancelAnimationFrame(this.#raf);
    this.#raf = 0;
    this.#token++;
    this.#visible = false;
    if (!this.#three) return;
    const { renderer, env, floor, mats, plates } = this.#three;
    env.dispose(); floor.geometry.dispose(); floor.material.uniforms.map.value?.dispose(); floor.material.dispose();
    Object.values(mats).forEach((m) => m.dispose());
    plates.forEach((p) => p.texture.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.replaceWith(Object.assign(document.createElement('canvas'), { ariaHidden: 'true' }));
    this.#three = null;
    this.#shown = null;
    this.#wipe = null;
    this.$.stage.classList.remove('ready');
  }

  /* ---- 畫面 ---- */
  #t() { return TEXT[(this.getAttribute('lang') || 'zh').toLowerCase().startsWith('en') ? 'en' : 'zh']; }
  #label() {
    const t = this.#t();
    this.$.stage.setAttribute('aria-label', t.label(HALLS[this.#hall], this.floor, this.row, this.seat));
    this.$.floors.hidden = this.#hall !== 'opera';
    this.$.floors.setAttribute('aria-label', t.floors);
    for (const b of this.$.floors.children) b.setAttribute('aria-pressed', b.dataset.floor === this.#floor);
    this.$.button.textContent = this.#fold.up ? t.press : t.fold;
    this.$.hint.textContent = this.$.ui.classList.contains('busy') ? t.loading : t[HINT];
    if (!this.$.load.classList.contains('bad')) this.$.load.firstChild.textContent = t.loading;
  }
  // 沒寫排號與座號時顯示 1 作為樣本；只寫其中一個，另一個就留白
  #plateText(name) {
    const raw = name === 'row' ? this.getAttribute('row') ?? this.getAttribute('raw') : this.getAttribute('seat');
    if (raw !== null) return raw.trim().toUpperCase().slice(0, 4);
    return this.hasAttribute('row') || this.hasAttribute('raw') || this.hasAttribute('seat') ? '' : '1';
  }
  #drawPlates() {
    const T = this.#three;
    if (!T || !this.#shown) return;
    T.plates[0].draw(HALLS[this.#shown.hall].plate, this.row, this.seat);
    if (this.#wipe) T.plates[1].draw(HALLS[this.#wipe.next.hall].plate, this.row, this.seat);
    this.#wake();
  }
  #busy(on) {
    this.$.ui.classList.toggle('busy', on);
    this.$.hint.textContent = on ? this.#t().loading : this.#t()[HINT];
  }
  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true })); }
  #fail(text, error) {
    this.$.load.classList.add('bad');
    this.$.load.firstChild.textContent = text;
    if (this.#shown) this.$.hint.textContent = text; // 已經有椅子時，把訊息放在下方，不蓋住畫面
    this.#emit('chairerror', { error });
  }

  #start() {
    if (this.#three) return;
    const canvas = this.shadowRoot.querySelector('canvas');
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (error) { this.#fail(this.#t().no3d, error); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
    const color = () => ({ value: new THREE.Color() });
    const dye = { hcDyeA: { value: 0 }, hcGroundA: color(), hcLeafA: color(), hcDyeB: { value: 0 }, hcGroundB: color(), hcLeafB: color() };
    const shared = { hcSide: { value: 0 }, hcFold: { value: this.#fold.now }, hcWipe: { value: 0 }, hcGloss: { value: 0.6 }, hcTravelA: { value: null }, hcTravelB: { value: null }, hcStep: { value: new THREE.Vector3() }, hcPickA: { value: new THREE.Vector3() }, hcPickB: { value: new THREE.Vector3() } };
    const env = studio(renderer);
    const mats = {};
    const own = {};
    for (const kind of ['wood', 'fabric', 'plate']) {
      const b = { hcMapB: { value: null }, hcLightB: { value: null }, hcReliefB: { value: null }, hcRelief: { value: kind === 'fabric' ? 0.55 : 0 }, hcVelvet: { value: kind === 'fabric' ? 0.55 : 0 }, ...(kind === 'fabric' ? dye : { hcDyeA: { value: 0 }, hcGroundA: color(), hcLeafA: color(), hcDyeB: { value: 0 }, hcGroundB: color(), hcLeafB: color() }) };
      own[kind] = b;
      for (const part of ['still', 'moving']) {
        const at = { hcPartA: { value: new THREE.Vector2(0, 1) }, hcPartB: { value: new THREE.Vector2(0, 1) } }; // 這個部位用布面貼圖的哪一段
        if (kind === 'fabric') own.at = { ...own.at, [part]: at };
        const m = makeMaterial(kind, shared, { ...b, ...at, hcHover: part === 'moving' ? (own.hover ??= { value: 0 }) : { value: 0 } });
        m.envMap = env;
        m.envMapIntensity = kind === 'fabric' ? 0.35 : 1;
        mats[`${kind}_${part}`] = m;
      }
    }
    // 地面陰影：壓下、收到一半、收起各烘焙一張，依椅墊角度混合
    const g = new THREE.BufferGeometry();
    const e = 1.18, c = 0.0983;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-e, 0, c - e, e, 0, c - e, e, 0, c + e, -e, 0, c + e], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const floor = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { map: { value: null }, mapOpen: { value: null }, open: { value: 0 }, fold: shared.hcFold, dark: { value: 0.62 }, size: { value: new THREE.Vector2(1, 1) } },
      vertexShader: 'varying vec2 vUv2; void main() { vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // 陰影在畫布邊緣淡出，放進任何版面都不會出現切邊
      fragmentShader: 'uniform sampler2D map, mapOpen; uniform float fold, dark, open; uniform vec2 size; varying vec2 vUv2; void main() { vec3 s = texture2D(map, vUv2).rgb; vec2 q = gl_FragCoord.xy / size; float edge = smoothstep(0.0, 0.2, min(q.x, 1.0 - q.x)) * smoothstep(0.0, 0.12, q.y); float a = mix(fold < 0.5 ? s.r : s.g, s.b, 1.0 - abs(2.0 * fold - 1.0)); if (open > 0.0) { vec3 o = texture2D(mapOpen, vUv2).rgb; a = mix(a, mix(o.r, o.g, fold), open); } gl_FragColor = vec4(0.0, 0.0, 0.0, a * dark * edge); }',
    }));
    const tex = new THREE.TextureLoader().load(FLOOR, () => this.#wake());
    floor.material.uniforms.map.value = tex;
    floor.renderOrder = -1;
    this.#three = { renderer, scene, camera, env, mats, own, dye, shared, floor, plates: [new PlateArt(), new PlateArt()], parts: null, ray: new THREE.Raycaster() };
    canvas.addEventListener('webglcontextrestored', () => this.#wake());
    this.#resize();
    this.#show();
  }

  async #show() {
    const want = { hall: this.#hall, floor: this.floor };
    const same = (o) => o && o.hall === want.hall && o.floor === want.floor;
    const token = ++this.#token;
    if (same(this.#wipe?.next ?? this.#shown)) { this.#busy(false); return; }
    this.$.load.classList.remove('bad');
    try {
      const first = !this.#shown;
      const wall = this.hasAttribute('wall') && HallChair.walls[want.hall];
      if (wall) loadWall(wall.image).catch(() => {});
      const wait = setTimeout(() => { if (token === this.#token) this.#busy(true); }, 350); // 換廳時網路較慢才提示
      let model;
      try { model = await loadHall(want.hall, (p) => { this.$.bar.style.width = `${p * 100}%`; }); } finally { clearTimeout(wait); }
      if (token !== this.#token || !this.#three) return;
      this.#busy(false);
      if (first) await this.#paintWall(true); // 牆面和椅子一起出現
      if (token !== this.#token || !this.#three) return;
      if (this.#wipe) this.#commit();
      const next = { ...want, set: model.set };
      const T = this.#three;
      if (first) this.#assemble(model.geo);
      if (first || calm()) this.#put(next);
      else if (!same(this.#shown)) {
        const { own, renderer } = T;
        T.plates[1].draw(HALLS[next.hall].plate, this.row, this.seat);
        for (const t of [next.set.wood, next.set.fabric, next.set.relief, next.set.light, next.set.travel, T.plates[1].texture]) renderer.initTexture(t); // 先把貼圖送進顯示卡，轉場才不會頓一下
        for (const k of ['wood', 'fabric']) { own[k].hcMapB.value = next.set[k]; own[k].hcReliefB.value = next.set.relief; }
        own.plate.hcMapB.value = T.plates[1].texture;
        if (T.arm) { T.renderer.initTexture(T.arm.light[next.hall]); T.arm.at.hcFlapB.value = T.arm.light[next.hall]; }
        if (T.high) { T.renderer.initTexture(T.high.light[next.hall]); T.high.at.hcFlapB.value = T.high.light[next.hall]; }
        for (const k of ['wood', 'fabric', 'plate']) own[k].hcLightB.value = next.set.light;
        this.#dress('B', next);
        this.#wipe = { next, t0: performance.now(), g0: HALLS[this.#shown.hall].gloss, g1: HALLS[next.hall].gloss };
      }
      if (!first) this.#paintWall();
      this.#resize();
      this.#wake();
      const detail = { ...HALLS[want.hall], hall: want.hall, floor: want.floor, ...(want.floor ? { accent: FLOORS[want.floor].accent } : {}) };
      if (first) {
        T.free = T.room;
        this.#draw();
        this.$.stage.classList.add('ready');
        this.$.ui.classList.remove('wait');
        this.#emit('chairready', detail);
      }
      this.#emit('chairchange', detail);
    } catch (error) {
      if (token === this.#token) { console.error(error); this.#busy(false); this.#fail(this.#t().failed, error); }
    }
  }
  async #paintWall(sudden) { // 牆面：第一次出現時直接顯示，換廳時和布面一起淡入
    const T = this.#three;
    if (!T) return;
    const want = this.hasAttribute('wall') ? HallChair.walls[this.#hall] : null;
    if (!want) { this.#showWall(0); return; }
    const image = await loadWall(want.image).catch(() => null); // 讀不到圖檔時，維持原本的底色
    if (!image || this.#three !== T || HallChair.walls[this.#hall] !== want || !this.hasAttribute('wall')) return;
    if (!T.wall) { T.wall = makeWall(T.floor.material.uniforms.size); T.wall.visible = false; T.scene.add(T.wall); }
    const u = T.wall.material.uniforms;
    if (T.fade) { u.wallA.value = u.wallB.value; u.groundA.value.copy(u.groundB.value); u.edgeA.value.copy(u.edgeB.value); }
    sudden ||= !T.wall.visible || calm();
    const side = sudden ? 'A' : 'B';
    const paint = (to, hex) => { const c = parseInt(hex.slice(1), 16); to.value.set((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); };
    u[`wall${side}`].value = image;
    paint(u[`ground${side}`], want.ground);
    paint(u[`edge${side}`], want.edge ?? '#ffffff');
    if (sudden) u.wallB.value = image;
    u.blend.value = 0;
    T.fade = sudden ? 0 : performance.now();
    if (!T.wall.visible || T.veil) { T.wall.visible = true; this.#showWall(1); }
    this.#wake();
  }
  #showWall(to) { // 加上或拿掉 wall 屬性：牆面淡入、淡出；第一次出現時直接顯示
    const T = this.#three;
    if (!T.wall) return;
    const { show } = T.wall.material.uniforms;
    T.veil = this.$.stage.classList.contains('ready') && !calm() ? { from: show.value, to, t0: performance.now() } : null;
    if (!T.veil) { show.value = to; T.wall.visible = to > 0; }
    this.#wake();
  }
  #dress(side, look) { // side：A 目前這一廳、B 正要換上的那一廳
    const { dye: D, own } = this.#three;
    this.#three.shared[`hcTravel${side}`].value = look.set.travel;
    own.at.still[`hcPart${side}`].value.set(...(look.set.parts?.Backrest ?? [0, 1]));
    own.at.moving[`hcPart${side}`].value.set(...(look.set.parts?.Cushion ?? [0, 1]));
    const f = look.floor && look.floor !== '1F' ? FLOORS[look.floor] : null; // 一樓就是模型本身的顏色
    D[`hcDye${side}`].value = f ? 1 : 0;
    if (f) { D[`hcGround${side}`].value.set(f.ground); D[`hcLeaf${side}`].value.set(f.leaf); }
  }
  #put(look) {
    const { mats, shared, plates } = this.#three;
    const { set } = look;
    plates[0].draw(HALLS[look.hall].plate, this.row, this.seat);
    for (const [k, m] of Object.entries(mats)) {
      const kind = k.split('_')[0];
      m.map = kind === 'plate' ? plates[0].texture : kind === 'hardware' ? this.#three.arm.hardware : set[kind];
      m.aoMap = set.light;
      if (kind === 'fabric') m.normalMap = set.relief;
      m.needsUpdate = !m.userData.on;
      m.userData.on = true;
    }
    if (this.#three.arm) this.#three.arm.at.hcFlapA.value = this.#three.arm.light[look.hall];
    if (this.#three.high) this.#three.high.at.hcFlapA.value = this.#three.high.light[look.hall];
    this.#dress('A', look);
    shared.hcGloss.value = HALLS[look.hall].gloss;
    shared.hcWipe.value = 0;
    this.#shown = look;
  }
  #commit() {
    const { next } = this.#wipe;
    const before = this.#shown?.set;
    this.#wipe = null;
    this.#three.plates.reverse();
    this.#put(next);
    if (!ROOMY && before && before !== next.set) [before.wood, before.fabric, before.relief, before.light, before.travel].forEach((t) => t.dispose()); // 釋放上一廳的顯示記憶體，再換回來時會自動重新載入
  }
  #assemble(geo) {
    const T = this.#three;
    const { mats, scene } = T;
    const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
    const still = [mesh(geo.Frame, mats.wood_still), mesh(geo.Backrest, mats.fabric_still), mesh(geo.Plates, mats.plate_still), mesh(geo.Shell, mats.wood_still), mesh(geo.TopPlate, mats.plate_still)];
    const plain = [mesh(geo.ArmLeft, mats.wood_still), mesh(geo.ArmLeftPlate, mats.plate_still)]; // 一般扶手；換上可開式扶手時藏起來
    const moving = [mesh(geo.Cushion, mats.fabric_moving), mesh(geo.SeatPan, mats.wood_moving), mesh(geo.SeatPlate, mats.plate_moving)];
    const seat = new THREE.Group();
    seat.position.set(0, HINGE.y, HINGE.z);
    seat.add(...moving);
    T.parts = { seat, moving, plain, shell: still[3], top: still[4], all: [...still, ...plain, ...moving] };
    scene.add(T.floor, ...still, ...plain, seat);
    this.#pose();
    this.#setArm();
    this.#setBack();
  }
  /* ---- 高椅背 ---- */
  async #setBack() {
    const T = this.#three;
    if (!T?.parts) return;
    const want = this.back;
    if (want && !T.high) {
      let model;
      try { model = await loadHigh(); } catch (error) { this.#emit('chairerror', { error }); return; }
      if (this.#three !== T) return;
      if (!T.high) {
        const { shared, own, env, mats, scene, renderer } = T;
        const at = { hcFlapA: { value: model.light[this.#shown?.hall ?? this.#hall] }, hcFlapB: { value: model.light[this.#wipe?.next.hall ?? this.#hall] }, hcOpen: { value: 0 }, hcLift: { value: 0 }, hcUp: { value: model.rise.clone().normalize() }, hcPartA: { value: new THREE.Vector2(0, 1) }, hcPartB: { value: new THREE.Vector2(0, 1) }, hcHover: { value: 0 } };
        const m = (mats.wood_high = makeMaterial('wood', shared, { ...own.wood, ...at }, true, true));
        m.envMap = env;
        m.envMapIntensity = mats.wood_still.envMapIntensity;
        if (this.#shown) { m.map = mats.wood_still.map; m.aoMap = this.#shown.set.light; }
        m.userData.on = !!this.#shown;
        renderer.initTexture(at.hcFlapA.value);
        const mesh = new THREE.Mesh(model.geo, m);
        mesh.frustumCulled = false;
        mesh.visible = false;
        scene.add(mesh);
        T.high = { ...model, at, mesh };
      }
      if (this.back !== want) { this.#setBack(); return; }
    }
    if (!T.high) return;
    const H = this.#high;
    Object.assign(H, { from: H.now, to: want ? 1 : 0, t0: performance.now() });
    if (!this.$.stage.classList.contains('ready') || calm()) H.now = H.to;
    this.$.say.textContent = this.#t()[want ? 'tall' : 'usual'];
    this.#poseBack();
    this.#wake();
    this.#emit('backchange', { back: want });
  }
  #poseBack() {
    const T = this.#three;
    if (!T.high) return;
    const k = this.#high.now;
    T.high.mesh.visible = k > 0;
    T.parts.shell.visible = k === 0;
    T.high.at.hcLift.value = T.high.at.hcOpen.value = k;
    T.parts.top.position.copy(T.high.rise).multiplyScalar(k); // 椅背上的長牌跟著上去
  }
  /* ---- 可開式扶手 ---- */
  async #setArm() {
    const T = this.#three;
    const A = this.#arm;
    if (!T?.parts) return;
    const want = this.armrest;
    if (want && !T.arm) {
      let model;
      try { model = await loadArm(); } catch (error) { this.#emit('chairerror', { error }); return; }
      if (this.#three !== T) return;
      if (!T.arm) this.#fitArm(model);
      if (this.armrest !== want) { this.#setArm(); return; }
    }
    if (!T.arm) return;
    const first = !this.$.stage.classList.contains('ready') || calm();
    if (want && !A.kind) { A.kind = true; A.now = 0; }
    Object.assign(A, { from: A.now, to: want === 'open' ? 1 : 0, t0: performance.now(), leave: !want });
    if (first) A.now = A.to;
    if (want) this.$.say.textContent = this.#t()[want === 'open' ? 'opened' : 'closed'];
    this.#poseArm();
    this.#wake();
    this.#emit('armrestchange', { armrest: want });
  }
  #fitArm(model) {
    const T = this.#three;
    const { shared, own, env, mats, scene, renderer } = T;
    const at = { hcFlapA: { value: model.light[this.#shown?.hall ?? this.#hall] }, hcFlapB: { value: model.light[this.#wipe?.next.hall ?? this.#hall] }, hcOpen: { value: 0 }, hcPartA: { value: new THREE.Vector2(0, 1) }, hcPartB: { value: new THREE.Vector2(0, 1) }, hcHover: { value: 0 } };
    own.hardware = { ...own.wood, hcMapB: { value: model.hardware } };
    T.arm = { ...model, at };
    for (const kind of ['wood', 'plate', 'hardware']) {
      const m = (mats[`${kind}_flap`] = makeMaterial(kind, shared, { ...own[kind], ...at }, true));
      m.envMap = env;
      m.userData.on = true;
      if (this.#shown) { m.map = kind === 'hardware' ? model.hardware : mats[`${kind}_still`].map; m.aoMap = this.#shown.set.light; }
    }
    for (const t of [model.hardware, at.hcFlapA.value]) renderer.initTexture(t);
    const mesh = (n, kind) => { const o = new THREE.Mesh(model.geo[n], mats[`${kind}_flap`]); o.frustumCulled = false; return o; };
    const swing = new THREE.Group();
    swing.position.copy(model.hinge);
    const turning = [mesh('Swing', 'wood'), mesh('SwingHardware', 'hardware'), mesh('SwingPlates', 'plate')];
    swing.add(...turning);
    T.arm.swing = swing;
    T.arm.turning = turning;
    T.arm.meshes = [mesh('Fixed', 'wood'), mesh('FixedHardware', 'hardware')];
    T.floor.material.uniforms.mapOpen.value = model.floor;
    scene.add(...T.arm.meshes, swing);
  }
  #poseArm() {
    const T = this.#three;
    if (!T.arm) return;
    const A = this.#arm;
    if (A.leave && A.now === 0) A.kind = false; // 闔好之後換回一般扶手
    for (const o of T.parts.plain) o.visible = !A.kind;
    for (const o of [...T.arm.meshes, T.arm.swing]) o.visible = A.kind;
    T.arm.swing.rotation.y = T.arm.open * A.now;
    T.shared.hcSide.value = T.arm.at.hcOpen.value = T.floor.material.uniforms.open.value = A.kind ? THREE.MathUtils.smoothstep(A.now, 0, 1) : 0;
  }
  #pose() {
    const T = this.#three;
    if (!T?.parts) return;
    const f = this.#fold.now;
    T.parts.seat.rotation.x = -FOLD * f;
    const { hcFold, hcStep, hcPickA, hcPickB } = T.shared;
    const at = (hcFold.value = clamp(f, 0, 1)) * 8;
    const k = Math.min(Math.floor(at), 7); // 現在介於第 k 與 k+1 個角度之間；貼圖由上到下三格，每格的 R、G、B 各放一個角度
    hcStep.value.set(Math.floor(k / 3), Math.floor((k + 1) / 3), THREE.MathUtils.smoothstep(Math.min(at, 8 - at), 0, 0.3)); // 停在兩端時，用解析度較高的那一張
    hcPickA.value.set(0, 0, 0).setComponent(k % 3, 1 - (at - k));
    hcPickB.value.set(0, 0, 0).setComponent((k + 1) % 3, at - k);
  }

  /* ---- 椅墊 ---- */
  #setCushion(up) {
    const F = this.#fold;
    const to = up ? 1 : 0;
    if (F.up === up) return;
    F.up = up;
    this.#swing(to, 720);
    this.#label();
    this.$.say.textContent = up ? this.#t().up : this.#t().down;
    if (this.getAttribute('cushion') !== this.cushion) this.setAttribute('cushion', this.cushion);
    this.#emit('cushionchange', { cushion: this.cushion });
    this.#wake();
  }

  #swing(to, ms, hand = false) {
    const F = this.#fold;
    if (F.to === to) return;
    Object.assign(F, { from: F.now, to, hand, t0: performance.now(), ms: this.#three?.parts && !calm() ? ms * Math.max(0.45, Math.abs(to - F.now)) : 0 });
    if (!F.ms) { F.now = to; this.#pose(); }
    this.#wake();
  }
  #push() { // 手壓下去。已經用按鈕壓下時，椅墊不動
    const H = this.#hand;
    clearTimeout(H.back);
    if (!this.#fold.up) return;
    if (!H.on) H.t0 = performance.now();
    H.on = true;
    this.#swing(0, 380, true);
  }
  #letGo(least = 170) { // 手放開，椅墊彈回；點得很快時，也至少壓一小段再彈回
    const H = this.#hand;
    clearTimeout(H.wait);
    if (!H.on) return;
    clearTimeout(H.back);
    H.back = setTimeout(() => { H.on = false; if (this.#fold.up) this.#swing(1, 560); }, Math.max(0, least - (performance.now() - H.t0)));
  }

  /* ---- 迴圈：只有在畫面需要改變時才繪製 ---- */
  #pause(ms) { this.#rest = Math.max(this.#rest, performance.now() + ms); }
  #wake() { if (!this.#raf && this.#three && this.#visible) { this.#last = 0; this.#raf = requestAnimationFrame((t) => this.#tick(t)); } }
  #tick(now) {
    this.#raf = 0;
    const T = this.#three;
    if (!T || !this.#visible) return;
    const dt = this.#last ? Math.min(0.05, (now - this.#last) / 1000) : 1 / 60;
    this.#last = now;
    let busy = false;
    // 椅墊
    const F = this.#fold;
    if (F.now !== F.to && T.parts) {
      const t = F.ms ? clamp((performance.now() - F.t0) / F.ms, 0, 1) : 1;
      let k;
      if (F.to) { const a = clamp(t / 0.8, 0, 1); k = a * a * (3 - 2 * a) - (t > 0.8 ? 0.03 * Math.sin((Math.PI * (t - 0.8)) / 0.2) : 0); } // 收到底時輕輕回彈
      else if (F.hand) k = 1 - (1 - t) ** 3; // 用手壓：馬上跟著動
      else k = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      F.now = t >= 1 ? F.to : F.from + (F.to - F.from) * k;
      this.#pose();
      busy = true;
    }
    // 可開式扶手轉開、闔上
    const A = this.#arm;
    if (A.now !== A.to && T.arm) {
      const t = clamp((performance.now() - A.t0) / 1100, 0, 1);
      A.now = t >= 1 ? A.to : A.from + (A.to - A.from) * t * t * (3 - 2 * t);
      this.#poseArm();
      busy = true;
    }
    // 椅背長高、縮回
    const B = this.#high;
    if (B.now !== B.to && T.high) {
      const t = clamp((performance.now() - B.t0) / 900, 0, 1);
      B.now = t >= 1 ? B.to : B.from + (B.to - B.from) * t * t * (3 - 2 * t);
      this.#poseBack();
      busy = true;
    }
    // 換廳：新的布面與木色由下往上換上
    if (this.#wipe) {
      const w = this.#wipe;
      const t = clamp((performance.now() - w.t0) / 900, 0, 1);
      const k = t * t * (3 - 2 * t);
      T.shared.hcWipe.value = Math.max(0.001, k);
      T.shared.hcGloss.value = w.g0 + (w.g1 - w.g0) * k;
      if (t >= 1) this.#commit();
      busy = true;
    }
    if (T.fade) { // 換廳：牆面淡入
      const u = T.wall.material.uniforms;
      const t = clamp((performance.now() - T.fade) / 900, 0, 1);
      u.blend.value = t * t * (3 - 2 * t);
      if (t >= 1) { u.wallA.value = u.wallB.value; u.groundA.value.copy(u.groundB.value); u.edgeA.value.copy(u.edgeB.value); u.blend.value = 0; T.fade = 0; }
      busy = true;
    }
    if (T.veil) { // 牆面與素色之間切換
      const { from, to, t0 } = T.veil;
      const t = clamp((performance.now() - t0) / 700, 0, 1);
      T.wall.material.uniforms.show.value = from + (to - from) * t * t * (3 - 2 * t);
      if (t >= 1) { T.veil = null; T.wall.visible = to > 0; }
      busy = true;
    }
    // 角度
    const G = this.#goal, V = this.#view;
    const auto = this.hasAttribute('auto-rotate') && !calm() && T.parts;
    if (this.#pointers.size === 0) {
      if (Math.abs(this.#spin) > 0.5) { G.yaw += this.#spin * dt; this.#spin *= Math.exp(-dt * 3.2); busy = true; }
      if (auto) { if (now > this.#rest) G.yaw += (parseFloat(this.getAttribute('auto-rotate')) || 12) * dt; busy = true; }
    }
    const ease = 1 - Math.exp(-dt * 14);
    const slow = 1 - Math.exp(-dt * 5);
    const lean = this.hasAttribute('follow') && this.#pointers.size === 0 ? this.#lean : { yaw: 0, pitch: 0 };
    V.leanYaw = (V.leanYaw || 0) + (lean.yaw - (V.leanYaw || 0)) * slow;
    V.leanPitch = (V.leanPitch || 0) + (lean.pitch - (V.leanPitch || 0)) * slow;
    const pace = this.#pointers.size || this.#spin || now < this.#brisk ? ease : 1 - Math.exp(-dt * 6.5); // 用手操作要緊跟，自動轉過去要從容
    for (const k of ['yaw', 'pitch', 'zoom']) V[k] += (G[k] - V[k]) * pace;
    for (const k of ['x', 'y', 'z', 'panX', 'panY']) V[k] += (G[k] - V[k]) * pace;
    if (Math.abs(G.yaw - V.yaw) + Math.abs(G.pitch - V.pitch) + (Math.abs(G.zoom - V.zoom) + Math.abs(G.x - V.x) + Math.abs(G.y - V.y) + Math.abs(G.z - V.z)) * 50 + (Math.abs(G.panX - V.panX) + Math.abs(G.panY - V.panY)) * 0.1 + Math.abs(lean.yaw - V.leanYaw) + Math.abs(lean.pitch - V.leanPitch) > 0.02) busy = true;
    if (Math.abs(T.room - T.free) > 0.001) { T.free += (T.room - T.free) * slow; busy = true; } else T.free = T.room;
    // 滑鼠移到椅墊上時微亮
    this.#hover += (this.#hoverGoal - this.#hover) * (1 - Math.exp(-dt * 12));
    if (Math.abs(this.#hover - this.#hoverGoal) > 0.004) busy = true; else this.#hover = this.#hoverGoal;
    T.own.hover.value = this.#hover * 0.13;
    this.#draw();
    this.$.ui.classList.toggle('near', V.zoom > 1.35); // 放大時椅子會蓋到提示文字，先收起來
    if (busy) this.#raf = requestAnimationFrame((t) => this.#tick(t));
  }
  #draw() {
    const T = this.#three;
    if (!T?.parts || !T.w) return;
    const V = this.#view;
    const yaw = rad(V.yaw + (V.leanYaw || 0));
    const pitch = rad(clamp(V.pitch + (V.leanPitch || 0), LOW, HIGH));
    const cam = T.camera;
    const t = Math.tan(rad(cam.fov / 2));
    const wide = Math.max(0.2, 1 - (T.pad.left + T.pad.right) / T.w);
    const open = this.#arm.now * clamp((1.6 - V.zoom) / 0.5, 0, 1); // 扶手轉開時，畫面往那一側讓出位置
    const tall = T.high ? this.#high.now * clamp(1 - (Math.abs(V.x - CENTER.x) + Math.abs(V.y - CENTER.y) + Math.abs(V.z - CENTER.z)) / 0.05, 0, 1) : 0; // 高椅背時退後一點、中心往上；看號碼牌時不變
    const d = (Math.max((0.541 + 0.17 * tall) / (t * T.free), (0.462 + 0.07 * open) / (t * cam.aspect * wide)) + 0.354) / Math.min(V.zoom, NEAR);
    cam.zoom = Math.max(1, V.zoom / NEAR);
    const x = V.x + 0.09 * open, y = V.y + 0.162 * tall, z = V.z - 0.028 * tall;
    cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d);
    cam.up.set(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)); // 到正上方時方向也不會亂跳
    cam.lookAt(x, y, z);
    cam.setViewOffset(T.w, T.h, (T.pad.right - T.pad.left) / 2 - V.panX * V.zoom, ((1 - T.free) * T.h) / 2 - T.pad.top - V.panY * V.zoom, T.w, T.h);
    if (T.wall) { T.wall.rotation.y = yaw; T.wall.material.uniforms.turn.value = yaw * BACK; }
    T.renderer.render(T.scene, cam);
  }
  #resize() {
    const T = this.#three;
    if (!T) return;
    const { clientWidth: w, clientHeight: h } = this.$.stage;
    if (!w || !h) return;
    T.w = w;
    T.h = h;
    T.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    T.renderer.setSize(w, h, false);
    T.renderer.getDrawingBufferSize(T.floor.material.uniforms.size.value);
    const small = h < 300 || w < 260;
    this.$.ui.classList.toggle('small', small);
    this.$.ui.classList.toggle('narrow', w < 480);
    this.$.ui.classList.toggle('tiny', w < 360);
    const css = getComputedStyle(this); // 寫在元件上的 padding：椅子與按鈕留在內距以內，畫布仍鋪滿
    const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map((side) => parseFloat(css[`padding${side}`]) || 0);
    Object.assign(this.$.ui.style, { left: `${12 + left}px`, right: `${12 + right}px`, bottom: `${(small ? 8 : 14) + bottom}px` });
    const ui = this.hasAttribute('no-ui') ? 0 : Math.min(this.$.ui.offsetHeight + (small ? 14 : 22), h * 0.42); // 下方留給按鈕的高度，椅子不會被蓋住
    const size = [w, h, top, right, bottom, left].join();
    const fresh = T.size !== size;
    T.size = size;
    T.pad = { top, right, left };
    T.room = Math.max(0.2, (h - ui - top - bottom) / h);
    if (fresh) T.free = T.room; // 視窗改變大小時立刻到位；換廳時按鈕多寡不同，則慢慢縮放
    T.camera.aspect = w / h;
    if (this.#visible) this.#draw();
  }

  /* ---- 操作 ---- */
  #hit(e) {
    const T = this.#three;
    if (!T?.parts) return null;
    const r = this.$.stage.getBoundingClientRect();
    T.ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), T.camera);
    const arm = this.#arm.kind;
    const list = [...T.parts.all.filter((o) => !arm || !T.parts.plain.includes(o)), ...(arm ? [...T.arm.meshes, ...T.arm.turning] : [])];
    return T.ray.intersectObjects(list, false)[0]?.object ?? null;
  }
  #live(hit) { return !!hit && ((this.#fold.up && this.#three.parts.moving.includes(hit)) || (this.#arm.kind && !!this.#three.arm?.turning.includes(hit))); } // 按了會有反應的地方
  #down(e) {
    if (e.pointerType === 'mouse' && e.button > 1) return;
    const pan = e.pointerType === 'mouse' && (e.button === 1 || e.shiftKey);
    this.$.stage.setPointerCapture?.(e.pointerId);
    this.#pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, pan, moved: this.#pointers.size > 0 });
    if (this.#pointers.size > 1) { this.#pointers.forEach((p) => { p.moved = true; }); this.#letGo(0); }
    else if (!pan && e.button === 0 && this.#fold.up && this.#three?.parts.moving.includes(this.#hit(e))) {
      this.#pointers.get(e.pointerId).seat = true;
      clearTimeout(this.#hand.wait);
      this.#hand.wait = setTimeout(() => this.#push(), 90); // 稍等一下，分得出是要按還是要轉
    }
    this.#spin = 0;
    if (this.#rest === Infinity) this.#rest = 0;
    this.#goal.yaw = this.#view.yaw += this.#view.leanYaw || 0;
    this.#goal.pitch = this.#view.pitch = clamp(this.#view.pitch + (this.#view.leanPitch || 0), LOW, HIGH);
    this.#view.leanYaw = this.#view.leanPitch = 0;
    this.#wake();
  }
  #move(e) {
    const p = this.#pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse') {
        const hit = this.#hit(e);
        const live = this.#live(hit);
        this.$.stage.classList.toggle('hit', live);
        const goal = live ? 1 : 0;
        if (goal !== this.#hoverGoal) { this.#hoverGoal = goal; this.#wake(); }
      }
      return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > (e.pointerType === 'mouse' ? 4 : 9)) { p.moved = true; clearTimeout(this.#hand.wait); this.$.stage.classList.add('drag'); this.$.hint.classList.add('off'); } // 已經壓下的椅墊，拖著轉時仍然壓著
    if (this.#pointers.size > 1) {
      const [a, b] = [...this.#pointers.values()];
      const before = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = e.clientX; p.y = e.clientY;
      const after = Math.hypot(a.x - b.x, a.y - b.y);
      if (p === a || p === b) {
        this.#pan(dx / 2, dy / 2); // 兩指的中點移動多少，椅子就移動多少
        if (before > 10) this.#zoomBy(after / before, (a.x + b.x) / 2, (a.y + b.y) / 2, false);
        this.#brisk = performance.now() + 700;
      }
    } else if (p.held && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 14) { // 雙指放開其中一指時，不要馬上變成旋轉
    } else if (p.held) {
      p.held = false; p.x = e.clientX; p.y = e.clientY;
    } else if (p.pan) {
      if (p.moved) this.#pan(e.clientX - p.x, e.clientY - p.y);
      if (p.moved) { p.x = e.clientX; p.y = e.clientY; }
    } else if (p.moved) {
      const k = 210 / Math.max(260, Math.min(this.$.stage.clientWidth, 900)) / Math.max(1, this.#view.zoom / 1.5) ** 0.8; // 放大後轉慢一點，才對得準
      this.#goal.yaw -= dx * k * 1.25;
      this.#goal.pitch = clamp(this.#goal.pitch + dy * k * 0.95, LOW, HIGH);
      const dt = Math.max(8, e.timeStamp - p.t) / 1000;
      this.#spin = this.#spin * 0.6 + clamp((-dx * k * 1.25) / dt, -540, 540) * 0.4;
      p.x = e.clientX; p.y = e.clientY;
    }
    p.t = e.timeStamp;
    this.#pause(8000);
    this.#wake();
  }
  #pan(dx, dy) { // 平移：椅子跟著滑鼠走，留一部分在畫面裡
    const G = this.#goal, { clientWidth: w, clientHeight: h } = this.$.stage;
    const more = 0.45 * Math.min(w, h) * Math.max(0, G.zoom - 1);
    const limit = (v, size) => clamp(v, -(0.36 * size + more) / G.zoom, (0.36 * size + more) / G.zoom);
    G.panX = limit(G.panX + dx / G.zoom, w);
    G.panY = limit(G.panY + dy / G.zoom, h);
  }
  /** 縮放，畫面上 (px, py) 那一點留在原處；沒給就以畫面中央為準 */
  #zoomBy(times, px, py, settle = true) {
    const G = this.#goal, T = this.#three, from = G.zoom, to = (G.zoom = clamp(from * times, ...ZOOM));
    if (to === from) return;
    if (px !== undefined && T?.pad) {
      const r = this.$.stage.getBoundingClientRect();
      const k = 1 / to - 1 / from;
      G.panX += (px - r.left - (T.w + T.pad.left - T.pad.right) / 2) * k;
      G.panY += (py - r.top - T.pad.top - (T.free * T.h) / 2) * k;
    }
    if (settle && to < from && from > 1 && to < 1.8) { const back = clamp((to - 1) / (from - 1), 0, 1); G.panX *= back; G.panY *= back; } // 縮回原來大小時，椅子也回到中間
    this.#pan(0, 0);
  }
  #up(e, cancelled) {
    const p = this.#pointers.get(e.pointerId);
    if (!p) return;
    this.#pointers.delete(e.pointerId);
    if (p.seat && !p.moved && !cancelled) { this.#push(); this.$.hint.classList.add('off'); } // 點一下：壓一小段就彈回
    if (p.seat) this.#letGo();
    if (e.pointerType !== 'mouse') this.#pointers.forEach((q) => { q.held = true; });
    this.$.stage.classList.remove('drag');
    if (e.timeStamp - p.t > 90 || calm()) this.#spin = 0;
    this.#pause(8000);
    if (p.pan) {
      if (!cancelled && !p.moved) { if (e.timeStamp - this.#tapped < 400) this.#goal.panX = this.#goal.panY = 0; this.#tapped = e.timeStamp; }
    } else if (!cancelled && !p.moved) {
      const hit = this.#hit(e);
      if (hit && this.#arm.kind && this.#three.arm?.turning.includes(hit)) this.toggleArmrest();
    }
    this.#wake();
  }
  #wheel(e) {
    if (!this.hasAttribute('immersive') && !e.ctrlKey) return; // 嵌在文章裡時，滾輪仍然捲動頁面
    e.preventDefault();
    const step = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; // 有些瀏覽器以行數計
    this.#zoomBy(Math.exp(-clamp(step, -300, 300) * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
    this.#brisk = performance.now() + 700;
    this.#pause(8000);
    this.#wake();
  }
  #key(e) {
    const G = this.#goal;
    const act = { ArrowLeft: () => { G.yaw += 15; }, ArrowRight: () => { G.yaw -= 15; }, ArrowUp: () => { G.pitch = clamp(G.pitch + 10, LOW, HIGH); }, ArrowDown: () => { G.pitch = clamp(G.pitch - 10, LOW, HIGH); }, '+': () => { this.#zoomBy(1.25); }, '=': () => { this.#zoomBy(1.25); }, '-': () => { this.#zoomBy(1 / 1.25); }, Home: () => this.resetView(), ' ': () => this.toggleCushion(), Enter: () => this.toggleCushion() }[e.key];
    if (!act || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    act();
    if (e.key !== 'Home') this.#brisk = performance.now() + 700;
    this.#spin = 0;
    this.#pause(8000);
    this.#wake();
  }
  #followPointer(e) {
    if (!this.hasAttribute('follow') || e.pointerType === 'touch' || !this.#visible || this.#pointers.size) return;
    const r = this.getBoundingClientRect();
    const max = parseFloat(this.getAttribute('follow')) || 38;
    this.#lean.yaw = -clamp((e.clientX - r.left - r.width / 2) / (innerWidth / 2), -1, 1) * max;
    this.#lean.pitch = -clamp((e.clientY - r.top - r.height / 2) / (innerHeight / 2), -1, 1) * Math.min(7, max / 4);
    this.#wake();
  }
}
if (!customElements.get('hall-chair')) customElements.define('hall-chair', HallChair);
export default HallChair;
