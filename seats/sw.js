/* 非官方網頁，非商業用途，僅供教育推廣使用，與場館官方無關。請勿將本網頁、3D 模型、布面圖樣或標誌用於商業用途。
   Unofficial, non-commercial page for educational and outreach purposes only. Not affiliated with the venue. No commercial use of this page, its 3D models, fabric patterns or logo. */
// 離線瀏覽：安裝時存下全部檔案，之後一律先用存好的。
// 網站任何檔案有改動時，要執行 node tools/update-sw.mjs 重新產生清單與版本，使用者才會拿到新版。
const PREFIX = 'nkca-seats-'; // 只清除自己的舊版，不動同網域其他網頁的快取
const VERSION = 'cae4f280d1';
const FILES = [
  "cloth/concert.jpg",
  "cloth/opera-2F.jpg",
  "cloth/opera-3F.jpg",
  "cloth/opera-4F.jpg",
  "cloth/opera.jpg",
  "cloth/playhouse.jpg",
  "cloth/recital.jpg",
  "fonts/hall-sans-400.woff2",
  "fonts/hall-sans-700.woff2",
  "fonts/hall-sans-900.woff2",
  "hall-chair.js",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "index.html",
  "manifest.webmanifest",
  "models/armrest.glb",
  "models/concert.glb",
  "models/opera.glb",
  "models/playhouse.glb",
  "models/recital.glb",
  "patterns/concert-1-n.jpg",
  "patterns/concert-1.jpg",
  "patterns/concert-2-n.jpg",
  "patterns/concert-2.jpg",
  "patterns/concert-3-n.jpg",
  "patterns/concert-3.jpg",
  "patterns/concert-4-n.jpg",
  "patterns/concert-4.jpg",
  "patterns/concert-5-n.jpg",
  "patterns/concert-5.jpg",
  "patterns/concert-6-n.jpg",
  "patterns/concert-6.jpg",
  "patterns/concert-7-n.jpg",
  "patterns/concert-7.jpg",
  "patterns/opera-1-n.jpg",
  "patterns/opera-1.jpg",
  "patterns/opera-2-n.jpg",
  "patterns/opera-2.jpg",
  "patterns/opera-3-n.jpg",
  "patterns/opera-3.jpg",
  "patterns/opera-4-n.jpg",
  "patterns/opera-4.jpg",
  "patterns/opera-5-n.jpg",
  "patterns/opera-5.jpg",
  "patterns/opera-6-n.jpg",
  "patterns/opera-6.jpg",
  "patterns/opera-7-n.jpg",
  "patterns/opera-7.jpg",
  "patterns/playhouse-1-n.jpg",
  "patterns/playhouse-1.jpg",
  "patterns/playhouse-2-n.jpg",
  "patterns/playhouse-2.jpg",
  "patterns/playhouse-3-n.jpg",
  "patterns/playhouse-3.jpg",
  "patterns/playhouse-4-n.jpg",
  "patterns/playhouse-4.jpg",
  "patterns/playhouse-5-n.jpg",
  "patterns/playhouse-5.jpg",
  "patterns/playhouse-6-n.jpg",
  "patterns/playhouse-6.jpg",
  "patterns/playhouse-7-n.jpg",
  "patterns/playhouse-7.jpg",
  "room/concert.jpg",
  "room/opera.jpg",
  "room/playhouse.jpg",
  "room/recital.jpg",
  "three/LICENSE",
  "three/addons/loaders/GLTFLoader.js",
  "three/addons/utils/BufferGeometryUtils.js",
  "three/three.module.min.js"
];
const CACHE = PREFIX + VERSION;

addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const rest = [...FILES];
    const work = async () => {
      while (rest.length) {
        const file = rest.shift();
        const response = await fetch(new Request(file, { cache: 'no-cache' }));
        if (!response.ok) throw new Error(`${file} ${response.status}`);
        await cache.put(file, response);
      }
    };
    await Promise.all(Array.from({ length: 4 }, work));
    await skipWaiting();
  })());
});
addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    await clients.claim();
  })());
});
addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const page = request.mode === 'navigate' && [registration.scope, `${registration.scope}index.html`].includes(request.url.split(/[?#]/)[0]);
    return (await cache.match(page ? 'index.html' : request, { ignoreSearch: true })) ?? fetch(request);
  })());
});
