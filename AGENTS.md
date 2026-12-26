# oven-convert 專案規則

此為獨立的 GitHub Pages Web App。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文（台灣）溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes oven-convert`，核對收件匣和適用範圍。再按順序讀本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先完整讀完第一、二層且絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- 版號用小寫 `v` 加至少三位十進位整數（`version.js` 維持 `const RELEASE = 'v001';`）。`v001` 試作期頁首低調顯示 `v001 · Beta` 與純文字不可點擊的 `by TaiOne`。
- 交付內容修改後執行 `node tools/prepare-preview.mjs` 準備版號與 `offline.html`，跑 `node --test tools/verify.mjs`，並以 `../webapp-kit/tools/stability-lint.mjs` 與 `stability-smoke.mjs` 檢查靜態與無頭瀏覽器煙霧測試。
- 發布採「GH 單線解耦」：新建／批次首發不各自執行 `gh repo create` 或 `gh-throttle.mjs`，完成本機驗收、`git commit`、Local `catalog.mjs` 登記並釋放鎖後，統一由「GH 發布員」單線建倉與 Pages 發布。

## 本專案特有需求與定位

- **產品名稱**：烤箱氣炸鍋溫時換算器（英文：`Oven & AirFryer Conv`，儲存庫／資料夾／Pages 路徑：`oven-convert`）
- **產品定位**：Top 100 #068｜對標 Air Fryer Calculator。純前端、零廣告、零登入、即時 °F ↔ °C 互轉，並一鍵雙向換算傳統烤箱、旋風烤箱與氣炸鍋的溫度與時間。
- **適用範圍分類**：`(C)` 全球可泛化工具（不標記 `data-region`），已支援全 18 語系 UI 與 `tools/directory-names.json` 18 語系名稱。
- **換算規則透明揭露**：一般料理（Standard）採 `°C` 下旋風 `−15°C / −15%`、氣炸鍋 `−20°C / −20%`；`°F` 下旋風 `−25°F / −15%`、氣炸鍋 `−25°F / −20%`。溫和烘焙（Gentle Bake）採 `°C` 下旋風 `−20°C / −15%`、氣炸鍋 `−25°C / −22%`；`°F` 下旋風 `−30°F / −15%`、氣炸鍋 `−35°F / −22%`。轉換結果四捨五入至 `5°` 旋鈕刻度，並以實際 °C↔°F 公式換算副讀數。氣炸鍋建議溫度超過 `200°C / 400°F` 時顯示家用上限提醒。
- **資料與隱私**：所有換算、收藏食譜與語系偏好僅存於本機 `localStorage`（含 JSON 匯出／匯入備份）；分享連結僅包含調理參數（`m`/`u`/`t`/`min`/`r`），不含個資，且不送入 GoatCounter。
