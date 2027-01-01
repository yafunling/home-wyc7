# wyc7.com 正式站備份 · 2027-01-01

Cloudflare Worker `home` 版本 `9b8a8c4a-7c66-4de0-887a-a7142fc6ddd4`。本分支從 `4e26e635c8a301ac5f6fceb7bc2c9de260c684b9` 建立。

- [home.mjs](home.mjs) 是從正式環境下載的 Worker 模組。要繼續開發，請使用根目錄下的 src、public 和 wrangler.jsonc。靜態資源、資料表結構和 render-media 沿用原 Git 版本，沒有從線上環境重新匯出。
- MSFT 以微軟投資人關係網站為主。財報以 SEC 申報紀錄備援，股息另查 Stock Analysis、Nasdaq、ChartExchange 與 Slickcharts。分別檢查財報及成對的除息、發放日期。缺少有效資料時保留舊紀錄並提示。排程為 UTC 20:30（台灣時間隔日 04:30）。
- 還原前先核對 Cloudflare 帳號、D1 的 DB 綁定、ASSETS、GUIDE_LIMIT 和排程。若沿用現有環境，請保留現有資料庫。全新環境需另行建立資源與還原資料，schema.sql 只提供結構。
- 在 Cloudflare 另外設定 GEMINI_API_KEY、TURNSTILE_SECRET、MEDIA_ORIGIN 和 MEDIA_TOKEN。Turnstile 的網站金鑰必須與秘密金鑰匹配，並在控制台允許 wyc7.com 和 home.wyc7.workers.dev。還原到其他環境時請替換公開網站金鑰及相應資源設定。
- 正式站使用 wyc7.com 自訂網域，保留原 workers.dev 網址。www 使用代理 A 記錄 192.0.2.1，搭配站區 Single Redirect，條件為 `http.host eq "www.wyc7.com"`，目標為 `concat("https://wyc7.com", http.request.uri.path)`，狀態 301 並保留查詢字串。這兩項要在站區另外設定。
- 執行 `npm run check`、`node --test media.test.js stocks.test.js` 和 `npm run check:bundle`，在測試環境驗證後再部署。若需使用線上模組，請在設定檔副本中將 main 指向 backup/2027-01-01/home.mjs，保留靜態資源與各項綁定。
- 部署後檢查 /api/health、/#calendar、/#guestbook 和 www 轉址。請分開管理機密、D1 資料和外部影音服務。此備份不含這些服務的私有內容。
