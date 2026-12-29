# NKCA Auditorium Seat（廳院座椅）

四個廳院的 3D 座椅展示網頁。純靜態檔案，不需要建置步驟，不連外部網站。使用聲明見 `NOTICE.md`。

## 功能

- 開啟後自動展示：每秒轉 10 度、每 7 秒換一個廳。有人操作就停下，30 秒沒有動作再繼續。系統設定「減少動態效果」時不自動播放。
- 歌劇院、音樂廳、戲劇院各 8 款布面圖樣，每次換廳就換一款；表演廳是素面。
- 拖曳旋轉，滾輪或雙指縮放，中鍵或雙指平移，椅墊收放，可開式扶手，號碼牌。
- 可離線瀏覽，可加到手機主畫面（名稱「廳院座椅」）。

## 檔案

```
index.html             網頁本體（樣式與頁面程式都在裡面）
hall-chair.js          3D 座椅元件 <hall-chair>，用法寫在檔案開頭
models/                座椅與可開式扶手（glb）
patterns/              布面圖樣：廳名-編號.jpg 是布面，-n.jpg 是立體織紋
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

## 常用設定（都在 index.html）

| 想改什麼 | 找這裡 |
|---|---|
| 換廳秒數、多久沒動作再開始 | `EVERY`、`IDLE`（毫秒） |
| 旋轉速度 | `chair.setAttribute('auto-rotate', '10')`（每秒幾度） |
| 布面圖樣數量 | `PATTERNS`，數字等於 `patterns/` 裡該廳的款數 |

## 在自己的電腦測試

離線功能需要用伺服器開啟，不能直接點兩下 `index.html`：

```
python3 -m http.server 8000
```

再開啟 `http://localhost:8000/`。
