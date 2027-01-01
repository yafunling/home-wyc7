# 阿揚世界

[正式網站](https://wyc7.com/) 由 Cloudflare Worker `home` 提供服務。GitHub 專案名稱為 `home-wyc7`。前端使用原生 HTML、CSS 和 JavaScript，不需要編譯前端。

[2027-01-01 正式站備份與還原說明](backup/2027-01-01/README.md)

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

## 影音下載（/media）

沿用本站 ayang_session 與 D1 會員登入。guest 須為有效帳戶。網址查詢透過 Bilibili 影片資料或 Render 查詢公開影片頁取得公開標題及作者，縮圖由瀏覽器載入。查詢網址可能出現在 Workers 請求日誌。

貼上 Bilibili BV 或 av 影片網址，選擇 MP4 或 MP3。無需事先登記影片或存放原檔。僅處理平台允許且有權下載的內容。來源封鎖、登入限制、直播、格式不符或超出資源上限時可能失敗。請勿提供 Bilibili 帳戶 Cookie。

### 本機執行

1. 需 Python 3.13 以上、Node 24 以上、FFmpeg 與 ffprobe。新環境可在虛擬環境執行 python -m pip install -r render-media/requirements.txt。本機已準備的測試套件位於忽略的 .deploy 目錄。
2. 在專案根目錄的獨立 PowerShell 視窗執行 ./render-media/local.ps1。此腳本在缺少設定時寫入 .dev.vars 的 MEDIA_ORIGIN 與隨機 MEDIA_TOKEN，僅監聽 127.0.0.1:8788。健康檢查路徑為 /health。
3. 另一視窗執行 npm run dev，開啟 http://localhost:8787/#media。手動登入需要本機 D1 測試帳戶與 Turnstile 測試設定。正式網站帳號不會自動同步到本機。請勿提交 .dev.vars。
4. 執行 node --test media.test.js stocks.test.js 及 python render-media/test_server.py。後者需要上述依賴，自動生成短片並經本機 HTTP 測試兩種輸出，使用模擬會員、影片資料與瀏覽器元素，不會對外請求。

### 服務邊界

render-media/ 是獨立的 Docker 建置目錄，服務使用 PORT 和 MEDIA_TOKEN。Worker 端以 MEDIA_ORIGIN 指向服務 HTTPS 根網址（不帶尾斜線），同一組至少 32 字元的高熵隨機 MEDIA_TOKEN 應放在雙方的機密設定，正式環境另行產生。瀏覽器不會收到此密鑰。僅 /health 可匿名呼叫，影片端點只接受 Worker 帶憑證的 POST。後端只接受 BV 或 av 編號、選填分集 與 mp4 或 mp3，固定組成 Bilibili 網址。

初版單一程序同時處理一筆，限制影片 20 分鐘、單檔 80 MiB、處理約 90 秒。MP4 最高 720p，MP3 目標 192 kbps。取消接收會停止瀏覽器請求，後端可能繼續至完成或逾時，並清理工作目錄。未設定每月流量限制。部署前應確認實際額度及來源授權。

另保留本機檔案轉 MP3，使用未修改的 @breezystack/lamejs 1.2.7（https://www.npmjs.com/package/@breezystack/lamejs/v/1.2.7），檔案不會上傳。
