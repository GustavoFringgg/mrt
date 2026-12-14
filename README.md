# 台中捷運控制工程師 考古題練習

純 HTML / CSS / JavaScript（無需任何建置工具），可直接部署到 GitHub Pages。

## 本機預覽

題庫是用 `fetch()` 讀取 JSON 檔案，所以不能直接用瀏覽器打開 `index.html`（file://
會被瀏覽器的 CORS 規則擋下來），需要跑一個簡單的本機伺服器，例如：

```powershell
python -m http.server 8420
```

然後打開 http://localhost:8420/ 即可。

## 資料夾結構

```
MRT/
  index.html          網頁結構（首頁、練習、模擬考、錯題本、統計，各畫面用 <template> 定義）
  css/style.css       版面與 RWD 樣式
  js/storage.js       localStorage 存取（作答紀錄、錯題本、模擬考成績）
  js/app.js           主程式邏輯（路由、題庫載入、作答流程、計時器）
  data/config.json    科目設定與模擬考模式定義
  data/chinese.json   國文題庫
  data/transport.json 運輸題庫
  data/logic.json     數理邏輯題庫
  data/english.json   英文題庫
  assets/images/      題目附圖（表格、地圖、圖形等無法用文字表示的題目截圖）
```

## 題目資料格式

每個科目一個 JSON 檔，格式如下：

```json
{
  "category": "chinese",
  "categoryName": "國文",
  "questions": [
    {
      "id": "chinese-0001",
      "year": 2023,
      "question": "題目文字...",
      "image": "assets/images/chinese-0042.jpg",
      "options": ["選項A", "選項B", "選項C", "選項D"],
      "answer": 0,
      "explanation": "簡短解析（選填，沒有就留空字串）"
    }
  ]
}
```

- `id` 需在同一科目中唯一，建議用 `科目-流水號`（如 `chinese-0042`）。
- `answer` 是正確選項的索引，從 0 開始（0=A, 1=B, 2=C, 3=D）。
  複選題改填陣列，例如 `"answer": [1, 2, 3]` 代表正解是 B、C、D；作答畫面會標示「複選題」，
  要全部選對（不多不少）才算答對。
- `year`、`explanation` 可留空，但建議盡量填寫。
- `image`（選填）：當題目內容是表格、地圖、幾何圖形等很難用純文字表示時使用。
  把考古題中那一題的截圖存成圖檔，放進 `assets/images/` 資料夾（檔名建議對應
  `id`，例如 `transport-0004.jpg`），再把相對路徑填進這個欄位即可，題目畫面、
  模擬考結果回顧、錯題本都會自動顯示這張圖。沒有圖片的題目可以省略這個欄位。

**匯入新題目的方式**：把考古題文字貼給 Claude，請它依照上面的格式整理成 JSON，
加進對應科目的檔案裡（`chinese.json` / `transport.json` / `logic.json` / `english.json`）
即可，不需要改動任何程式碼。

**題庫只收「單句可判斷答案」的單選題**：因為練習／模擬考都是對題庫逐題隨機抽取、
打散順序（見下方「模擬考模式」），所以題庫格式故意維持單純的「一題一組選項」，
不支援「一篇文章＋多個子題」的結構。匯入考古題時：

- 克漏字題如果每個空格單看那一句（不需要參考文章其他部分）就能判斷答案，
  可以拆成多個獨立單選題收錄（`question` 欄位放該空格所在的那一句就好）。
- 如果是真正的閱讀測驗／克漏字（子題必須依賴文章上下文、或跨句才能作答），
  整組直接跳過、不收錄進題庫，避免破壞隨機抽題的設計。

## 模擬考模式

`data/config.json` 的 `examModes` 定義了符合實際考試結構的模擬考：

- **綜合模擬考**：一張考卷，50 分鐘、共 50 題，依序作答，畫面上方會顯示目前所在的科目區塊：
  國文 10 題 → 英文單字 5 題 → 英文文法 5 題 → 數理邏輯 15 題 → 運輸 15 題。
  英文依題目的 `kind`（`vocab` / `grammar`）分段抽題，其他科目不分題型。
  `parts[]` 可選填 `kind`（只抽該 kind 的題）與 `label`（區塊顯示名稱）。

若考試題數或時間之後有調整，直接改 `data/config.json` 裡 `examModes`
對應的 `minutes` / `parts[].count` 即可，不用動程式碼。

單獨練國文、數理邏輯、運輸或英文（不限時、自己挑題數）用首頁的
**練習模式**即可，不需要透過模擬考。

## 功能

- **練習模式**：依科目選擇題，支援隨機 / 依題號順序、全部題目 / 只練錯題，
  答題後立即顯示對錯與解析。
- **限時模擬考**：依上述三種模式作答，考試中不會立即顯示對錯（答案選擇可
  修改），有時限的模式會倒數計時、時間到自動交卷。交卷後的結果頁會把題目
  分成「答錯的題目」「答對的題目」兩組，各自列出完整題目內容、你的答案、
  正確答案與解析。
- **錯題本**：自動記錄答錯的題目，可依科目篩選，並一鍵開始複習錯題。
- **學習統計**：各科正確率 / 作答進度，以及最近的模擬考成績紀錄。

所有紀錄都存在瀏覽器的 `localStorage`，不會跨裝置同步（因為沒有後端）。

## 部署到 GitHub Pages

1. 建立 GitHub repository，將整個資料夾 push 上去。
2. 到 repo 的 Settings → Pages，Source 選擇 `Deploy from a branch`，
   Branch 選 `main` / `(root)`。
3. 存檔後幾分鐘，即可透過 `https://<帳號>.github.io/<repo名稱>/` 存取，
   手機瀏覽器開啟即為 RWD 版面。
