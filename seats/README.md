# NKCA Auditorium Seat（廳院座椅）

四個廳院的 3D 座椅展示網頁。純靜態檔案，不需要建置步驟，不連外部網站。使用聲明見 `NOTICE.md`。

## 功能

- 開啟後自動展示：每秒轉 10 度、每 7 秒換一個廳。有人操作就停下，30 秒沒有動作再繼續。系統設定「減少動態效果」時不自動播放。
- 拖曳旋轉，滾輪或雙指縮放，中鍵或雙指平移，按住椅墊壓下、放開彈回，用「壓／收」按鈕固定壓下或收起，可開式扶手，高椅背，號碼牌。
- 可離線瀏覽，可加到手機主畫面（名稱「廳院座椅」）。

## 檔案

```
index.html             網頁本體（樣式與頁面程式都在裡面）
hall-chair.js          3D 座椅元件 <hall-chair>，用法寫在檔案開頭
models/                chair.glb 是四廳共用的椅子外形；各廳的 glb 只放布面、木紋與光影；armrest.glb 是可開式扶手；highback.glb 是高椅背
cloth/ room/ fonts/    布面按鈕、牆面、字型
three/                 Three.js r160
icons/ manifest.webmanifest   主畫面圖示與名稱
sw.js                  離線瀏覽
tools/update-sw.mjs    更新 sw.js 的檔案清單與版本
```

## 修改之後一定要做

改了任何檔案（包含 `index.html`），都要在這個資料夾執行一次，再一起提交：

```
node tools/update-sw.mjs
```

沒有執行的話，已經開過網頁的人會一直看到舊版。

有執行的話，開過的人下次連網開啟時，網頁會主動檢查並在背景存好新版，再下一次開啟就換成新版。

## 載入順序

先下載第一張椅子，再依序下載其他廳，全部好了才註冊 `sw.js` 存成離線版。不要把 `sw.js` 的註冊提前，否則會和椅子搶網路，開啟變慢。

## 常用設定（都在 index.html）

| 想改什麼 | 找這裡 |
|---|---|
| 換廳秒數、多久沒動作再開始 | `EVERY`、`IDLE`（毫秒） |
| 旋轉速度 | `chair.setAttribute('auto-rotate', '10')`（每秒幾度） |

## 在自己的電腦測試

離線功能需要用伺服器開啟，不能直接點兩下 `index.html`：

```
python3 -m http.server 8000
```

再開啟 `http://localhost:8000/`。
