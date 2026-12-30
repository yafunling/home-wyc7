# 阿揚世界

[正式網站](https://home.wyc7.workers.dev/) 由 Cloudflare Worker `home` 提供服務。GitHub 專案名稱為 `home-wyc7`。前端使用原生 HTML、CSS 和 JavaScript，不需要編譯前端。

## 在 Antigravity 接續開發

用有權限的 GitHub 帳號複製 `https://github.com/yafunling/home-wyc7.git`，開啟含有 `wrangler.jsonc` 的專案根目錄。建議使用 Node.js 24 或 26 與 npm。在終端機執行

```sh
npm run check
npm run db:init
npm run dev
```

首次執行時，npx 會下載指定版本的 Wrangler。開啟終端機顯示的本機網址，通常是 [localhost:8787](http://localhost:8787/)。可用 `/api/health` 確認服務狀態。結束預覽請按 Ctrl+C。

- `db:init` 只建立本機 D1 的資料表和索引，可重複執行。新環境沒有正式會員、留言、行程或經文資料。
- `dev` 只使用本機綁定。相簿、影片、電影查詢和驗證服務仍會連到外部網站。
- `npm run check:bundle` 會測試 Worker 打包，不會部署。

## 檔案位置

| 要修改的內容 | 檔案 |
| --- | --- |
| 頁面、研究文章、表單及對話框 | [public/index.html](public/index.html) |
| 導覽、相簿、影片、試算、遊戲和 API 呼叫 | [public/assets/app.js](public/assets/app.js) |
| 手機版與深淺色樣式 | [public/assets/style.css](public/assets/style.css) |
| 登入、留言、行事曆、收藏、管理後台及小羊導覽 | [src/index.js](src/index.js) |
| D1 空白資料庫結構 | [schema.sql](schema.sql) |
| Worker 名稱、靜態資源、D1 與流量限制 | [wrangler.jsonc](wrangler.jsonc) |

## 股票行事曆

登入後可輸入台股四位數代碼或美股代碼。美股大小寫皆可，BRK-B 與 BRK.B 視為同一家公司。美股使用美國當地的日期，預估財報日會標示「預估」。未公布的除息日和發放日不按歷史週期推算。

- [src/stocks.js](src/stocks.js) 管理訂閱與事件合併。每個帳號的偏好存於 `stock_preferences`，共用市場資料與同步紀錄存於 `stock_feeds`、`stock_events` 和 `stock_sync`，與私人行程分開。
- [src/stock-dates.js](src/stock-dates.js) 解析台股除權息和月營收。[src/msft.js](src/msft.js) 解析微軟投資人關係網站。每天台灣時間 04:30 由同一個排程啟動（UTC 20:30，30 20 * * *）。
- [src/us-stocks.js](src/us-stocks.js) 讀取 Stock Analysis 的統計與股息頁面，讀取失敗時嘗試 Nasdaq。同一排程接著按上次更新時間排序，每批處理兩個美股代碼，直到處理完整份清單。多個帳號訂閱同一代碼時共用一份資料。
- 執行 `node stocks.test.js` 可用記憶體資料庫及模擬公告測試新增、取消、改期和權限隔離。

## 資料與設定

正式資料庫為 `ayang-world-db`，綁定名稱為 `DB`。主要資料表包含會員與登入狀態（`users`、`sessions`）、留言（`messages`）、行事曆（`calendar_events`）、經文與收藏（`verses`、`verse_favorites`）、電影收藏（`movie_favorites`）和導覽用量（`guide_daily`）。

正式資料與密鑰留在 Cloudflare。測試登入或留言時，複製 [.dev.vars.example](.dev.vars.example) 為 `.dev.vars`，配置開發用 Turnstile 金鑰及符合驗證結果的主機名稱。小羊的 Gemini 回答另需 `GEMINI_API_KEY`。測試資料庫沒有預設帳密。請勿把金鑰或資料庫備份放進 `public/` 或提交到 Git。

這次整理未設定自動部署。正式 Worker 已綁定現有資料庫，後續發佈前請核對目標與密鑰。更新既有資料庫時應另外準備遷移 SQL，`schema.sql` 不會自動更新既有欄位。
