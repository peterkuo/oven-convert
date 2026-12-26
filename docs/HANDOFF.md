# oven-convert 專案交接

## 狀態

**狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

- 專案名稱：`oven-convert`（烤箱氣炸鍋溫時換算器 / `Oven & AirFryer Conv`）
- 本機路徑：`C:\projects\webApp\oven-convert`
- 目前版號：`v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';`，頁首低調顯示 `v001 · Beta · by TaiOne`）
- 類別：Top 100 #068｜美食居家寵物與美妝｜`(C)` 全球可泛化工具（不標記 `data-region`）
- 預計發布目的地（交由「GH 發布員」單線執行）：
  - 儲存庫：`peterkuo/oven-convert`（Public，分支 `main`，Pages 來源 `main` 根目錄）
  - 正式網址：`https://peterkuo.github.io/oven-convert/`
  - About（建議）：`Convert °F/°C and translate oven, convection, and air fryer temperatures & times. Fast, offline, zero ads.`
  - 公開清單名稱：已填妥 `tools/directory-names.json` 全部 18 語系（Beta 標籤同步）
  - 本對話依「新 App 首發 GH 單線解耦」規範，**未**執行 `gh repo create`、**未**執行 `gh-throttle.mjs`、**未**推送 GitHub、**未**修改 `webApps`。

## 目標與使用情境

- 對標全球熱門 App：Air Fryer Calculator。
- 80/20 核心：去除蓋版廣告與繁瑣單位切換，打開即有預設範例（傳統烤箱 `200°C / 392°F · 20 分鐘`），支援華氏攝氏即時互轉、一鍵雙向換算傳統烤箱／旋風烤箱／氣炸鍋溫時，提供一般料理與溫和烘焙兩組規則、氣炸鍋翻面與提早確認提示、`200°C / 400°F` 上限提醒、常用食譜預設、一鍵複製與帶參數分享、本機收藏與 JSON 匯出／匯入備份。

## 施工前查核與適用條件

- 查核日期：2026-12-26（台灣時間）
- 依據：已完整閱讀 `C:\projects\webApp\AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`design` / `languages.md` / `legal.md` / `docs/TASTE.md`。
- 裝置範圍：全裝置（桌面 `1280×800` 三欄結果卡、手機直向 `390×844` 與橫向 `844×390` 單欄排版），觸控鈕 ≥ 44px，頂部安全區外加 `--top-gap`。
- 語言：`en` 預設＋完整 18 語系 UI（含 `zh-TW`、`zh-CN`、`de` 長字、`ar` RTL）與 18 語系 `tools/directory-names.json`。
- 分享二分（R053）：屬帶調理參數換算結果工具，主畫面提供「複製」與「分享」（`?m=&u=&t=&min=&r=`，不含任何個資）。
- 不適用：Siri 捷徑、麥克風／鏡頭硬體、重型 AI 模型或 FFmpeg.wasm。

## 檔案分工、資料保存、版本與快取機制

- 核心檔：`index.html`、`style.css`、`app.js`（純換算引擎＋UI）、`locales.js`（18 語系）、`site.js`（SW 註冊、手動更新守門、GoatCounter）、`download.js`（`Ctrl+S`/`⌘S` 與離線快取下載）、`versions.js`（按需載入歷史版本）、`sw.js`（瀏覽器自動／安裝版手動雙快取隔離）、`manifest.webmanifest`、`icons/app-{180,192,512}.png`（自製陶瓷赤陶溫控旋鈕圖示）。
- 工具：`tools/icons.mjs`、`tools/offline.mjs`、`tools/prepare-preview.mjs`、`tools/preview.mjs`、`tools/verify.mjs`、`tools/directory-names.json`、`tools/directory-names.mjs`、`tools/history.mjs`、`tools/publish.mjs`、`tools/blocked-versions.json`（`[]`）。
- 資料保存：僅使用本機 `localStorage`（`oven-convert.language`、`oven-convert.state`、`oven-convert.saved`），所有讀寫與 `JSON.parse` 皆包於 `try/catch`。
- 單檔離線版：`offline.html` 由 `node tools/prepare-preview.mjs` 內嵌 CSS／JS／完整 MIT 授權並移除 SW／統計／更新按鈕，保留意見許願箱精確前綴連結。
- 歷史版本：`history/index.json` 為 `[]`（首發尚無舊版）。

## 正式站瀏覽統計

- GoatCounter 端點：`https://taione.goatcounter.com/count`，固定路徑 `/oven-convert/`，固定標題 `oven-convert`。
- 僅於 `https://peterkuo.github.io/oven-convert/`（或 `/oven-convert/index.html`）、頂層視窗、連線且可見時送出一次；排除查詢參數、片段與本機／離線開啟。

## 共用測試清單

- 已於 `webapp-kit` 執行 `node tools/catalog.mjs --add oven-convert` 與 `--refresh` 登記 Local 清單（詳見最終回報與 `catalog.local`）。

## 本機預覽、測試、建置及發布指令

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

- 交由「GH 發布員」建倉推送前請核對：工作區乾淨、分支 `main`、已填 `tools/directory-names.json`、`version.js` 為 `v001`。建倉並啟用 Pages 後再投遞 `directory-queue`（帶 Beta 標籤）。

## 已測項目與結果、實機待測項目

- **靜態與單元測試（`node --test tools/verify.mjs`）**：**20/20 通過**（含 18 語系完整性、18 語系目錄名稱檢核、°C↔°F 與烤箱／旋風／氣炸鍋雙向換算與上限／夾限數學驗證、離線單檔一致與授權完整、SW 雙快取隔離、GoatCounter 隱私隔離、歷史版本封存隔離規則、`preview.mjs` 放行清單、孤兒互動控件檢測）。
- **JS 語法檢查（`node --check *.js`）**：全部零錯誤。
- **嚴格靜態穩定度快篩（`node ../webapp-kit/tools/stability-lint.mjs oven-convert --strict`）**：**0 error(s), 0 warn(s)**。
- **無頭瀏覽器 5 關混沌煙霧測試（`node ../webapp-kit/tools/stability-smoke.mjs oven-convert`）**：**5/5 通過**（乾淨載入、損毀 `localStorage` 自癒、桌機與手機直橫三視窗零溢位、離線互動、連點防呆）。
- **無頭瀏覽器端到端與排版驗收（暫存驗證腳本，測完已刪除）**：0 `console.error` / `pageerror`；桌機 `1280×800` 首屏可見主複製鈕；核心流程（預設 `200°C → 180°C/16m`、`°C↔°F` 互轉、`240°C` 氣炸鍋上限提醒、Cake 烘焙預設、收藏＋重整還原、氣炸鍋反推傳統烤箱、`？` 說明頁與意見許願箱連結、Toast 回饋）全過；極端語系與視窗（`zh-TW@390×844`、`de@390×844`、`ar@390×844` RTL、`zh-TW@844×390`、`de@1280×800`）零溢位、全數通過中心點 Hit-Test 且主控鈕高度 ≥ 44px；`file:// offline.html` 離線單檔互動通過。
- **實機待測項目**：iPhone / iPad Safari 加入主畫面與斷網重開、Android Chrome 安裝與手動更新、實際線上站 GoatCounter 請求與後台入帳。

## 已知限制與下一步

- 待 GH 發布員單線建倉 `peterkuo/oven-convert`、推送 `main`、啟用 GitHub Pages、驗證正式站與 GoatCounter 請求、並投遞公開目錄 `webApps`（含 `Beta` 標記）。
- 實機待測：iPhone／iPad Safari 加入主畫面與斷網重開、Android Chrome 安裝與手動更新、氣炸鍋實測溫時微調回饋。
- 日後擬移除 `Beta` 轉正前，須通過 5 角色黑盒假人驗貨（Persona QA）。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T14:40:33.492Z
- **GitHub 儲存庫**：https://github.com/peterkuo/oven-convert（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/oven-convert/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs oven-convert --sync --queue` 投遞至 `webApps` 待合批收錄。
