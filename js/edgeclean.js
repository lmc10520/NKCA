import * as THREE from 'three';

// 「彩色＋線／白模／線稿」的邊線是 EdgesGeometry 依角度自動抓的。屋面這類大曲面在 Fusion 裡由好幾個實體拼成
// （Roof_South 和 Roof_Main_M15 等），減面後又會留下很細的摺角三角形，結果屋頂上出現一條條不是真的邊的線。
// 這裡對指定物件的每條邊，在邊的兩側各取一點往下（或往上，給天花板）打射線：
// 兩側都打到同一片高度、朝向相近、顏色相同的面 → 表面其實是連續的，這條線不畫。
// 真正的邊（屋頂邊緣、天窗開口、溝槽、草地邊界）至少一側會落空、高度跳開、朝向或顏色不同，會保留。
const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const rc = new THREE.Raycaster();
rc.firstHitOnly = true;   // three-mesh-bvh：每個物件只找最近的一個交點
const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3(), side = new THREE.Vector3();
const o = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();

export function edgeCleaner(targets, { offset = 0.1, reach = 0.5, tol = 0.12, cosMax = 0.82, sameLook } = {}) {
  for (const m of targets) if (!m.geometry.boundsTree && m.geometry.computeBoundsTree) {
    try { m.geometry.computeBoundsTree(); } catch { /* 沒有 BVH 也能跑，只是慢 */ }
  }
  const look = sameLook || ((x, y) => x.material === y.material);
  const probe = (p, down, n) => {
    o.copy(p).addScaledVector(UP, down ? reach : -reach);
    rc.set(o, down ? DOWN : UP); rc.near = 0; rc.far = reach * 2;
    const h = rc.intersectObjects(targets, false)[0];
    if (!h || !h.face || Math.abs(h.point.y - p.y) > tol) return null;
    n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
    return h;
  };
  const p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  // a、b 為世界座標；回傳 true ＝ 表面連續、這條線不用畫
  const isFake = (wa, wb) => {
    side.subVectors(wb, wa).cross(UP);
    const len = wa.distanceTo(wb);
    if (len < 1e-5) return true;
    if (side.length() < 0.2 * len) return false;   // 接近垂直的邊（牆角）不處理
    side.normalize().multiplyScalar(offset);
    mid.addVectors(wa, wb).multiplyScalar(0.5);
    for (const down of [true, false]) {
      const h1 = probe(p1.copy(mid).add(side), down, n1); if (!h1) continue;
      const h2 = probe(p2.copy(mid).sub(side), down, n2); if (!h2) continue;
      if (Math.abs(n1.dot(n2)) < cosMax) continue;
      if (h1.object !== h2.object && !look(h1.object, h2.object)) continue;
      return true;
    }
    return false;
  };
  // 傳入 mesh 與它的 EdgesGeometry（區域座標），回傳過濾後的線段座標陣列
  return (mesh, eg) => {
    const src = eg.attributes.position.array, out = [];
    mesh.updateWorldMatrix(true, false);
    const mw = mesh.matrixWorld;
    for (let i = 0; i < src.length; i += 6) {
      a.fromArray(src, i).applyMatrix4(mw); b.fromArray(src, i + 3).applyMatrix4(mw);
      if (isFake(a, b)) continue;
      for (let k = 0; k < 6; k++) out.push(src[i + k]);
    }
    return out;
  };
}
