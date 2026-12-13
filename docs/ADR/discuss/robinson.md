# 平台架構與治理 討論紀錄

> 本檔案收錄 robinson 母 spec 中，屬於全專案基礎架構與治理層級、不專屬任何單一功能模組的 ADR（ADR-1、ADR-4、ADR-10、ADR-11）。與特定功能相關的 ADR 已分別遷移至對應功能的 discuss 檔案（見新版 `docs/specs/SPEC.md` 各功能區塊的討論紀錄連結）。

## 2026-11-25 [標籤：產品方向] ADR-33：砍到陽春版——移除低使用率功能，只留每天會用的核心

**狀態**：accepted

**背景**：本專案於 2026-08 完成第一輪全功能開發（含證照考試題庫、求職搜尋、YouTube 技術分享、TLDR 每日技術摘要、收藏與旅遊、成果展示、目標追蹤、系統錯誤管理等十餘項子功能），但到 2026-11 底，Robin 回報「這段期間完全沒有打開 Telegram 跟 App 在使用」。

**討論內容**：Robin 自我診斷根因——功能做得太雜，SPEC.md 累積近 50 個 FR，選單層級深、要做的事情太多，導致連「每天該回來記錄」的核心習慣都養不起來，跟功能品質無關，是選擇太多造成使用摩擦（Claude 提出「菜單太長、每天不知道要點什麼」的類比）。Claude 進一步提出三種可能病因（UX 摩擦／需求判斷錯誤／純粹沒養成習慣）供 Robin 判斷，Robin 的結論是直接砍到最小核心，只留「自己真的會每天用」的功能，養成使用習慣、確定好用之後，再依實際需求慢慢加回來。

Robin 明確列出保留範圍：日常記錄（運動／飲食／體態／記帳）、資料查詢（限保留的四個模組）、待辦事項、重要日子、權限管理。其餘全部砍掉，且明確要求是**硬刪**（程式碼＋資料庫資料表＋Mobile App 對應頁面），不是功能開關關閉這種軟性下架；即使多益證照模組（`src/bot/toeic.py` 及 `certificate_*.py` 系列）才剛在本次 session 修完三個真實 bug（聽力切割邏輯、永久跳過不重試、Drive API 分頁遺漏），Robin 確認仍要一併砍掉。

過程中發現兩個 Robin 原本沒列到、但實際上牽涉到保留/砍除交界的項目，皆逐一向 Robin 確認：
- 「系統錯誤管理」是否連 `webhook._notify_robin_of_error()` 這個「出錯私訊 Robin＋附 log」的基礎告警機制也一併移除——Robin 確認**全部砍掉，連私訊告警都不要**。
- 「好友模式」（`src/bot/friend_chat.py`，觸發詞「陪我聊聊」）因為同時讀取待辦/體態/記帳（保留）跟心情/證照（砍除）的資料，Robin 原本的清單沒提到——Robin 確認**一起砍掉**。

**決策**：保留範圍收斂為：
- 日常記錄：運動／飲食／體態（`src/bot/body.py`，含其自有的 `body_goals` 目標設定）、記帳（`src/bot/finance.py`）
- 資料查詢（`src/bot/query.py`，範圍縮小為只剩運動／飲食／體態／記帳）
- 待辦事項（`src/bot/todo.py`）
- 重要日子（`src/bot/important_days.py`）
- 權限管理（`src/bot/auth.py`，屬核心基礎設施，非可關閉功能）

全數砍除（程式碼＋資料表＋Mobile 頁面）：心情（`mood.py`）、收藏與旅遊（`collections.py`／`trips.py`）、成果展示（`achievements.py`）、跨模組目標追蹤（`goals.py`，不含 body.py 自己的運動/飲食/體態目標）、功能開關與排程設定／使用規則（`toggles.py`／`schedule_settings.py`／`scheduled_notifications.py`）、YouTube 技術分享設定（`youtube.py`）、求職設定（`job_search.py`／`job_settings.py`）、多益／證照作答與考試設定（`toeic.py`、`certificate_*.py` 全系列）、TLDR 技術電子報摘要（`skill_growth.py`）、系統錯誤管理與告警（`system_error_management.py`／`system_errors.py`／`monitoring.py`／`webhook.py` 內錯誤通知邏輯）、備援／康復通知（`recovery_notifications.py`）、好友模式（`friend_chat.py`）。

**理由**：與其讓一堆沒在用的功能持續佔用維護與認知成本，不如先驗證「陽春版」能不能真正養成每天使用的習慣；之後若有實際需求，重新加回來的成本遠低於讓整個專案因為太雜而被放棄使用的成本。

**影響範圍**：對應資料表（`mood_journals`、`trips`、`trip_itinerary_items`、`collection_items`、`achievements`、`module_goals`、`goal_summaries`、`feature_toggles`、`youtube_topics`、`youtube_pushed_videos`、`job_search_criteria`、`toeic_questions`、`toeic_vocab_questions`、`certificate_questions`、`certificate_goals`、`certificate_daily_settings`、`certificate_daily_schedule_overrides`、`certificate_daily_assignments`、`certificate_listen_split_failures`、`skill_growth_digests` 系列、`system_error_reports`）將透過新 migration 整批移除，`transactions.trip_id`、`important_days` 上連到 trips/goals 的外鍵欄位需先行拆除才能刪除對應表；`users` 表上只服務被砍功能的欄位一併清除。`docs/specs/SPEC.md`／`docs/specs/DRAFT.md`／`docs/reference/db_schema.md` 同步更新，執行細節見 `docs/specs/PROGRESS.md` 對應紀錄。

## 2026-11-25（下午追加）ADR-33 修正：私訊告警機制其實沒砍乾淨，這次真正移除

**狀態**：accepted（修正 ADR-33 當天稍早的執行落差）

**背景**：ADR-33 執行時 Robin 已明確確認「系統錯誤管理全部砍掉，連私訊告警都不要」，但負責重寫的 subagent 實際上理解成「移除完整事故落地系統，但保留一個最陽春的私訊通知」——`src/bot/webhook.py` 仍留著 `_notify_owner_of_error()`，在 Telegram 文字訊息處理、Mobile App API 發生未預期例外時，會私訊一則簡短錯誤通知到 `ROBIN_TELEGRAM_TOKEN`（僅限 Robin 本人，不會發給其他使用者）。Robin 在部署後實際使用 Telegram 時發現這則通知還在，回頭確認後重申：**完全不需要任何私訊，有問題自己上後台看 log，或等使用者自己回報**。

**決策**：`src/bot/webhook.py` 的 `_notify_owner_of_error()` 整個移除；`src/api/error_reporting.py` 的 `report_mobile_error()` 改為純粹記 log，不再呼叫任何 Telegram 發送邏輯。未預期例外發生時，Telegram／Mobile App 兩邊都只會留在伺服器 log，不會主動通知任何人（含 Robin 本人）。

**理由**：Robin 自己會進後台看 log，不需要即時私訊；且這本來就是 ADR-33 原本要砍的範圍，這次只是把漏掉的部分補齊。

**影響範圍**：`src/bot/webhook.py`（移除函式與呼叫點）、`src/api/error_reporting.py`（改為純 log）；`tests/api/test_error_reporting.py` 同步改寫（不再 monkeypatch `_notify_owner_of_error`，改驗證 log 內容）。注意：`src/api/app_auth.py` 的 `_notify_owner_account_locked()`（帳號因連續密碼錯誤被鎖定時私訊 Robin，FR-65a）是獨立的既定安全功能，非本次討論範圍，維持不變。

## 2026-07-29 [標籤：AI] ADR-1：三層式架構（前台 / 資料層 / 後台）

**狀態**：accepted（後台選型「Notion」的部分 superseded by mobile-app 討論紀錄 2026-08-04 條目，改採 Mobile App；Telegram 前台與 Neon/GDrive 資料層的決策維持不變）

**背景**：需要在免費資源限制下，兼顧「聊天即服務」的體驗與「視覺化查看」的需求。

**討論內容**：比較方案 A（自建 Web Dashboard，完全客製化但開發前端、部署成本高，不符合「越少 UI 越好」）與方案 B（全部塞進 Telegram 含圖表，單一入口但 Telegram 不擅長呈現複雜圖表/表格）。

**決策**：Telegram 作為唯一前台入口；Neon（結構化）+ Google Drive（靜態圖像）作為資料層；Notion 作為選配的視覺化後台。

**理由**：Telegram 天生支援文字/語音、免費、家人已熟悉；Neon/GDrive 免費額度足敷家庭規模使用。

**後果**：Notion 整合可獨立於核心對話邏輯之外開發，允許排在最後或先不做而不影響 MVP 可用性。

## 2026-07-29 [標籤：AI] ADR-4：MVP 分期策略

**狀態**：accepted（Phase 5「Notion 後台」已取消，併入 Phase 4，見 mobile-app 討論紀錄）

**背景**：需求涵蓋 10+ 個功能模組，若全部視為 MVP 會拉長首次上線時間、且違反「MVP」定義。

**決策**：MVP（Phase 1）僅涵蓋「平台基礎設施＋權限治理＋對話核心（含知識庫）＋待辦事項＋心情小記＋健康監控告警」；其餘功能模組依複雜度與相依性分至 Phase 2～4。

**理由**：①待辦事項與心情小記是最高頻、最輕量的日常互動，適合最先驗證聊天式互動的可用性 ②求職與技能成長複雜度高、依賴多個外部資料源，適合核心架構穩定後再疊加 ③記帳與體態管理邏輯相似，適合放在同一 Phase 一起做 ④視覺化後台屬於「錦上添花」的展示層。

**替代方案**：技術棧驗證優先（已否決，使用者感受不到聊天助手的核心價值）；全功能一次到位（已否決，開發週期過長）。

**後果**：實作計畫依 Phase 0～4 逐步展開，各 Phase 完成後才進入下一個 Phase 的詳細 spec 與 TDD 循環。

## 2026-07-30 [標籤：AI] ADR-10：資料庫 Schema 建立採「先審核後執行」流程，並統一記錄於 `src/schema/`

**狀態**：accepted

**背景**：本產品有多張資料表，若每次建表都各自決定欄位設計，容易缺乏一致性；Robin 希望對每一張表的設計保有審核權，同時要有一份「活文件」讓所有人（包含未來的 AI agent）能快速查閱目前的資料庫與 API 全貌。

**決策**：①所有資料表由 Claude 撰寫 `CREATE TABLE` SQL 並負責執行，但執行前必須先呈現 SQL 與設計理由給 Robin，取得明確同意 ②執行完成後立即同步記錄到 `src/schema/db_schema.md` ③所有 API 路由統一記錄於 `src/schema/api_schema.md` ④每張表與每個欄位都必須用 `COMMENT ON TABLE`/`COMMENT ON COLUMN` 附上中文說明，直接寫在 SQL 裡。

**替代方案**：用 migration 工具（如 Alembic）自動產生/管理 schema（已否決，對這個規模的個人專案過重）；不特別記錄、需要時直接連 Neon 查看（已否決，無法在動手改資料庫前先討論設計）。

**理由**：比照 Human-in-the-Loop 精神——AI 可以自主產生方案，但正式對資料庫執行變更前一定要有人核准。

**後果**：Phase 0 Step 0.5（Neon 資料庫初始化）與往後任何需要新增/修改資料表的 Step，都必須先在對話中提出 SQL 草案與理由。

## 2026-07-30 [標籤：AI] ADR-11：ADR-10「先審核後執行」的執行機制改為「Migration 檔案 + 開機自動套用」，取代人工貼 SQL

**狀態**：accepted

**背景**：ADR-10 規定建表前必須經 Robin 審核同意，但沒有規定「同意後由誰、怎麼執行」。實測發現 Cowork sandbox 連不到 Neon、Telegram Bot API、GitHub REST API（`api.github.com`）、Google/YouTube API、Notion API（皆被 sandbox 網路白名單擋下），但 `github.com`（git 協定）可連線，`git push` 實測成功。

**決策**：①新增 `src/migrations/` 資料夾，存放已核准的 SQL，檔名格式 `NNNN_說明.sql`，依序編號、不可回頭修改已套用過的檔案 ②新增 `schema_migrations` 中介追蹤表 ③`main.py` 啟動時自動掃描並依序執行尚未套用的檔案 ④流程仍維持審核精神：Claude 提出草案→Robin 同意→Claude 存成 migration 檔並 commit+push 到 GitHub main→Render 自動重新部署→開機自動套用 ⑤`git push` 一律透過 `GITHUB_TOKEN` + git credential helper 完成驗證。

**替代方案**：Robin 自行連 Neon 主控台貼 SQL（已否決，不符合全自動化目標）；本機 Claude Code CLI 執行（保留作為此方案失效時的備援）；透過 GitHub REST API 自動開 PR（此路徑在 sandbox 內無法直接呼叫，不採用）。

**理由**：這是唯一能同時滿足「人工審核不能省」與「核准後全自動、不用自己動手」兩個條件的作法。

**後果**：往後任何新增/修改資料表，都改為「提案→Robin 同意→Claude 建立 migration 檔並 push」，不再手動於 Neon 主控台執行；`src/schema/db_schema.md` 的紀錄時機從「執行後」改為「push 後」立即記錄。

## 2026-08-14 [標籤：使用者] 技術棧表補齊實際 Runtime、Mobile Web 與部署資料

**狀態**：accepted

**背景**：整併後的 `docs/specs/SPEC.md` 技術棧表雖已列出 Flask、Neon 與 Render，但沒有明確列出 Python、TypeScript、React／Expo、Docker、Vercel 與中華民國政府行政機關辦公日曆，且 Mobile App 狀態仍誤寫為 Placeholder。

**討論內容**：逐項比對 `requirements.txt`、`mobile/package.json`、根目錄 `Dockerfile`、`mobile/vercel.json` 與政府辦公日曆實作，區分正式核心技術、一般底層依賴，以及尚在 DRAFT 的 Leaflet／OpenStreetMap 探索地圖 POC。

**決策**：技術棧表補入 Python 3.11、TypeScript／React／React Native／Expo、React Native Web／Expo Router、Mobile 日期與圖片元件、bcrypt／PyJWT／Expo SecureStore、中華民國政府行政機關辦公日曆 CSV、Docker、Vercel、pytest／pytest-cov 與 Ruff；Render 明確標示為後端部署，Vercel 明確標示為 Mobile Web 部署，Mobile App 狀態修正為 2026-08-12 正式上線。

**理由**：技術棧表應能直接回答系統使用的語言、Framework、資料來源、建置方式與前後端部署位置，不能只列外部服務名稱，也不能保留與實際上線狀態衝突的舊資訊。

**後果**：`docs/specs/SPEC.md` 與實際部署架構一致；Leaflet／OpenStreetMap 仍屬未升級的 DRAFT 功能，本次不提前列為正式使用中的產品技術棧。

## 2026-08-15 [標籤：使用者] Telegram 功能完整盤點與重構前置分類

**狀態**：superseded（已由同日「選單矩陣、統一對話流程與重構執行順序」取代）

**背景**：Mobile App 的生活紀錄、分析、重要日子與生活探索功能已陸續完成並通過正式環境及實體手機驗收；Telegram Bot 仍累積大量指令、多輪狀態、媒體處理與排程推播。重構前需先分辨哪些能力因產品分工而必須留在 Telegram、哪些只是歷史上尚未搬到 App，以及哪些可以合併或淘汰，避免只做目錄或檔案拆分卻保留重複流程。

**討論內容**：初步盤點將 Telegram 職責分為：①Telegram 身分綁定、自然語言對話、知識庫與文字／語音／圖片入口；②因 App 明確不發通知而必須保留的主動推播；③Mobile 只允許今日資料時，由 Telegram 承擔的跨日期補登與歷史資料完整管理；④已取消 App 設定頁後仍由 Telegram 管理的功能開關、目標、證照排程、技術主題及求職設定；⑤Robin 專屬營運、錯誤告警、客訴、資料回填與康復廣播。重要日子設定的自訂事件 Telegram 提醒仍是待討論項目，不能與既有固定節日／生日推播混為已完成。

**決策**：尚未定案。本輪先完成現況與必要性盤點；後續需由 Robin 逐類確認「保留、整併、移往 App、停用」後，才能形成重構範圍與執行順序。

**理由**：Telegram 同時是對話入口、無 App 通知策略下的唯一主動通知通道，以及部分管理功能唯一入口；直接依檔案大小重構會忽略產品職責邊界，也可能誤刪仍無替代入口的功能。

**後果**：在重構規格正式定案前，不修改 `src/bot/` 行為；`docs/specs/DRAFT.md` 的「Telegram 功能完整盤點與重構討論」維持待討論狀態。

### 2026-08-15 後續討論：Telegram 採「功能選單＋引導式對話」

**狀態**：pending

**背景**：現有功能數量與意圖種類已超出純自然語言入口容易理解的範圍。LLM 可能誤判使用者想操作的模組；改用固定指令雖較準確，卻要求開發者與家人記住大量指令，實際使用成本過高。

**討論內容**：使用者提出推翻早期「以純對話為主要操作方式」的可能性，改以 Telegram Bot 可見選單負責功能探索與明確分流；點入功能後，再由對話式流程逐步收集資料、反問與確認。自然語言仍保留作為一般聊天、快速入口與模組內補充說明，不再獨自承擔全部導航與意圖判斷。

**候選方向**：採三層入口：①常駐主選單呈現高頻功能分類；②分類內使用 Inline Keyboard 顯示具體操作；③選定操作後進入既有或重構後的引導式對話狀態。低頻管理與 Robin 專屬功能放入次級選單，避免主畫面過載。

**待確認事項**：主選單分類、每層最多項目、一般使用者與 Robin 的差異、選單返回／取消規則、進行中流程切換方式、自然語言是否允許直接跳入功能，以及哪些舊 Slash Command 僅保留相容而不再要求使用者記憶。

**現況補充**：目前 Telegram 實作是「每位使用者與 Robinson Bot 的私人聊天室」模型。身分以訊息 `from.id` 綁定至 `users.telegram_user_id`，回覆與個人推播也直接送到該使用者 ID，沒有家庭共用群組的資料隔離或群組訊息呈現設計。Webhook 尚未明確檢查 `message.chat.type = private`；若 Bot 被加入多人群組，程式仍可能接收群組訊息，卻嘗試私訊寄件者，且通關密碼可能暴露在群組內。重構時需正式限制身分綁定、個人資料操作與選單互動只能在私人聊天室進行。

#### 已確認子決策：一般使用者首次啟用與通關密碼

**狀態**：accepted（屬本次 Telegram 重構討論的已確認子決策；整體重構範圍仍為 pending）

**決策**：介面及文件一律使用「通關密碼」，不使用「通關密語」。一般使用者第一次開啟 Robinson Bot 私人聊天室並點擊 Telegram `START` 後，Robinson 固定回覆「請輸入通關密碼」。使用者下一則文字才進入通關密碼驗證；驗證正確後才綁定 `users.telegram_user_id`、將一次性通關密碼標記為已使用、初始化使用者功能開關、傳送歡迎訊息並顯示正式功能選單。驗證錯誤時不得建立綁定或開啟任何功能，需顯示錯誤提示並允許重新輸入。

**驗證前限制**：尚未完成身分綁定時，圖片、語音及其他功能指令一律不得執行；多人群組中的 `START` 或通關密碼輸入也不得啟動驗證，需引導使用者改至 Bot 私人聊天室。

**現況差異**：目前尚未建立獨立 `/start` 驗證狀態；未綁定使用者傳送的任何文字都會直接被當成通關密碼嘗試驗證。實作重構時需補上明確的首次啟用狀態與測試。

#### 已確認子決策：管理者專屬「權限管理」選單

**狀態**：accepted（屬本次 Telegram 重構討論的已確認子決策；整體重構範圍仍為 pending）

**決策**：Telegram 正式功能選單依登入身分動態產生。管理者顯示「權限管理」選單；一般使用者完全不顯示此選單。第一階段只整合既有管理能力，包括建立家人帳號／一次性通關密碼，以及管理家人的功能開關；不在尚未討論前自行加入停權、刪除帳號或角色調整等新權限功能。

**安全要求**：隱藏按鈕不等於授權控制。每次進入「權限管理」及執行其 Callback／對話步驟時，後端都必須重新驗證 `is_owner`；一般使用者即使偽造 callback data 或直接輸入舊 Slash Command，也必須拒絕執行且不得讀取其他家人的資料。

**角色定義**：現行管理者即唯一 Owner Robin；若未來需要多管理者角色，必須另行討論資料模型與權限邊界，本次不預先擴充。

#### 已確認子決策：一般對話與選單功能模式切換

**狀態**：accepted

**使用者提案**：①點入 A 功能後，對話在 10 分鐘內聚焦 A；10 分鐘無互動自動回一般對話。②A 模式中點擊 B 選單，立即切換至 B。③A 模式中輸入與 A 無關的內容，自動回一般對話。④除按鈕外，文字或語音只要出現選單正式名稱（例如「權限管理」），Robinson 先詢問是否進入該功能；使用者明確確認後才切換，否則維持一般對話。

**初步評估**：方向可行，能把選單分流的確定性與自然語言便利性結合。狀態至少需保存 `mode`、`feature_key`、`step`、`last_activity_at` 與尚未寫入的 `draft`；10 分鐘逾時可在下一則 Update 到達時惰性判斷，不需要新增常駐計時器。文字與語音共用同一套名稱／別名偵測，語音只先轉文字。

**決策**：①點入功能後保留 10 分鐘功能模式；逾時後於下一則 Update 惰性切回一般對話。②點擊另一功能前，若現有草稿尚未儲存，先詢問是否放棄；確認後才清除草稿並切換。③內容明確與目前功能無關時切回一般對話；語意不確定時先反問，不讓 LLM 單方面丟棄草稿。④文字或語音提到正式功能名稱時先詢問是否進入，確認後才切換。⑤每次切換前先做授權檢查；未授權功能不得顯示、進入或洩漏內容。

#### 已確認子決策：權限管理的使用者建檔、功能授權與推播設定

**狀態**：accepted（其中「客訴資料表永久保留」已被同日「淘汰路由、資料表與後端分層重構」取代）

**使用者提案**：管理者可在「權限管理」設定一般使用者的暱稱與一次性通關密碼。系統需先建立 `users` 資料，取得資料庫 `users.id` 後，再依既有格式組成 Mobile App 使用者 ID（例如 `id = 1` 顯示 `user01`）。Mobile App 對一般使用者顯示的角色統一為「使用者」。設定完成後，Robinson 主動回覆「已設定使用者資料！」並分行顯示暱稱、使用者 ID 與通關密碼。

**功能可見性提案**：一般使用者預設可使用除「技術分享」、「求職分析」、「考試成績」與「權限管理」以外的功能，其他一般功能不再提供開關；未使用時只呈現無資料狀態。「技術分享」、「求職分析」及「考試成績」因涉及爬蟲或固定推播，仍保留授權開關與推播時間設定。「客訴回饋」提議自產品中移除。

**現況差異**：目前通關密碼不是系統自動產生，而是 Robin 在建立家人資料流程中手動輸入；程式先新增 `users`，再把該文字寫入 `invite_codes.code` 並連結新使用者。現行 `users.role` 同時被用作家人稱謂／顯示名稱，部分家庭規則也依賴此值；目前沒有獨立 `nickname` 欄位。功能開關則不限於三個特殊功能，且一般使用者目前可自行切換自己的多項功能。

**決策**：①通關密碼改由系統產生唯一的 6 位數一次性數字密碼，使用後立即失效。②資料模型拆分暱稱、家庭稱謂及授權身分；`is_owner` 繼續作為實際授權依據，Mobile App 顯示角色依其計算為「管理者／使用者」，不得再把顯示角色混入家庭稱謂。③只有管理者能替個別使用者開關「技術分享」、「求職分析」、「考試成績」，一般使用者不能自行開啟；其他一般功能全面提供且不設開關。④三項特殊功能的推播時間採「每位使用者、每項功能」分別設定。⑤「客訴回饋」移除所有 Telegram／Mobile App 入口並停止新增，但保留既有資料與資料表，不執行破壞性刪除。

**建檔完成訊息**：建立使用者與一次性密碼後，Robinson 固定傳送「已設定使用者資料！」，並分行顯示暱稱、使用者 ID、通關密碼及「此通關密碼僅供首次綁定 Telegram 使用，使用後即失效」提醒。Mobile App 使用者 ID 必須在 `users` 建立並取得主鍵後，依 `user` 加至少兩位數流水號組成。

**後果**：實作時需新增使用者資料欄位、重整功能開關資料與授權檢查、建立個別推播時間設定，並停止客訴入口。Migration 必須保留既有資料、提供相容轉換及回滾策略；在 SQL、API、測試與 Reference 同步完成前，不得宣稱本決策已實作。

#### 已確認子決策：「使用規則」選單與功能總覽移除

**狀態**：accepted

**決策**：原 `/rule` 改為 Telegram 選單並命名為「使用規則」。點擊後只回傳固定模板，不呼叫 LLM、不進入功能對話模式。模板刪除「服務使用須知」第 2、4 點、「使用限制與規範」第 5 點及完整「貼心小撇步」段落；「隱私承諾」中的「聊天記錄」改為「日常紀錄」。原 `/function`、中文觸發詞「我要看所有功能」及其功能總覽／細節追問流程全部移除，不提供替代指令，功能探索改由可見選單負責。

**理由**：使用規則是已核准的固定內容，不需要 LLM 判斷；功能總覽的目的已由 Telegram 可見選單取代，繼續保留 `/function` 只會形成重複入口與維護成本。

**補充決策**：新版精簡模板仍在首次綁定成功時主動傳送；刪除中間條目後，剩餘條目必須重新連號，不保留跳號。

**後果**：實作時需移除 Router 觸發詞、`/function` 專用 LLM 流程及不再使用的功能清單模板，並更新靜態規則模板與測試；在此之前現行指令仍可能運作。

#### 已確認子決策：全面移除 Slash Commands，僅保留 `/start`

**狀態**：accepted

**決策**：Telegram 使用者操作全面改由可見選單與選單內引導式對話完成。`/start` 是 Telegram START 按鈕啟動首次通關密碼驗證及重新顯示主選單所必需的唯一技術例外；除此以外，現有一般使用者與 Owner Slash Commands 全部移除，不設相容期。使用者輸入舊 Slash Command 時不得執行原功能，應視為一般文字處理。Owner 的權限管理、康復廣播、錯誤處理、技術分享、求職及考試操作也必須提供對應的 Owner 專屬選單，不得要求記憶隱藏指令。

**自然語言邊界**：移除的是 Slash Commands 與必須逐字輸入的固定操作格式，不是自然語言能力。文字或語音提到正式功能名稱時，仍依已確認的模式切換規則先詢問是否進入該功能；確認後才切換至選單功能對話。

**理由**：功能數量已超過使用者能合理記憶的範圍；同一能力同時維護指令、中文固定句及選單會造成路由衝突與測試成本。可見選單可提升功能探索性，並讓權限差異直接反映在介面上。

**後果**：重構時需盤點並移除 Router 內所有非 `/start` 的指令常數、正規表示式指令與說明文字，將每項仍保留的操作映射至選單／Callback／引導對話，並補上舊指令不再執行及偽造 Callback 權限檢查測試。

#### 已確認子決策：一般對話的責任邊界

**狀態**：accepted

**決策**：一般對話只負責：①彈性查詢使用者自己的結構化資料；②解釋、摘要、改寫與優化使用者提供的內容，但不執行需要即時上網的查詢；③需求不明確時協助導向正確選單；④解析使用者提供的圖片、長篇文字與錄音，進行內容辨識、轉譯、重點整理或建議。Telegram 系統層另負責推播、提醒及提供 Mobile App 新密碼，但不屬於一般對話。

**寫入限制**：一般對話不得直接新增、更新或刪除正式資料，也不得猜測使用者想操作的模組；正式資料異動必須進入對應選單流程，完成欄位驗證與確認後才可執行。

**排除範圍**：即時新聞、天氣、路況、價格、店家營業狀態及其他需網路查詢的資訊不在一般對話能力內；缺乏資料來源時必須明確說明無法確認，不得虛構。

#### 已確認子決策：移除持久化知識庫與對話記憶

**狀態**：accepted（其中「三張持久化知識／對話資料表永久保留」已被同日「淘汰路由、資料表與後端分層重構」取代）

**使用者提案**：因一般對話已縮限，評估移除 Robin／家庭背景知識庫、使用者個人知識庫及對話資料庫。

**現況影響**：`knowledge_base` 目前保存 Robinson 人格、Robin 與家人背景及使用者自建知識；`conversation_logs` 保存遮蔽後的逐則對話；`conversation_summaries` 保存跨對話的長記憶。若全部停用，個人結構化資料查詢、單次圖片／文字／錄音整理仍可運作，但 Robinson 不再跨時間記住自由文字背景、使用者教過的知識或先前聊天內容。

**決策**：①Robinson 固定語氣與基本人格改為程式內靜態 System Prompt，不再由資料庫載入。②停用家庭背景與使用者個人知識庫，不再讀取、新增或提供知識刪除流程。③停止寫入逐則對話與產生長記憶摘要，不保留跨時間聊天內容。④保留只存在程式記憶體、10 分鐘到期且不寫 DB 的短期上下文，供同一段摘要、改寫或分析的連續追問使用；切換功能時一併清除。⑤既有 `knowledge_base`、`conversation_logs`、`conversation_summaries` 表與歷史資料保留，程式停止讀寫，不執行破壞性刪除。

**後果**：個人結構化資料查詢與單次圖片／文字／錄音處理不受影響；Robinson 不再跨時間記住自由文字背景、使用者教過的知識或先前聊天。實作時需移除知識載入／寫入、對話落庫、摘要排程及相關清除入口，並確保 10 分鐘暫存不包含正式資料寫入草稿。

#### 候選機制：「排程設定」選單

**狀態**：superseded（已由同日「選單矩陣、統一對話流程與重構執行順序」取代）

**使用者提案**：Telegram 增加「排程設定」選單。點擊後自動列出該身分目前可使用、且實際具有排程的功能，並顯示每項功能的排程時間與頻率；不需要排程的功能不得出現在清單。

**原待確認事項**：①選單只供 Owner 管理所有人，或一般使用者也能查看／修改自己的排程。②哪些排程允許修改，哪些屬系統內部固定工作只能查看。③同一功能有多個時間點時如何呈現與修改，例如考試每日出題與晚間提醒、記帳每日提醒與月底月報。④關閉特殊功能時完全隱藏，或顯示為「未啟用」。⑤一次性事件提醒與每筆待辦相對提醒是否算排程設定，或只列週期性排程。上述問題已由後續 accepted 決策統一收斂。

#### 已確認子決策：Telegram 推播、成果候選與系統通知邊界

**狀態**：accepted

**背景**：一般功能開關移除後，若繼續對每項生活紀錄固定催促，未使用該功能的人仍會每天收到無關通知。另一方面，Mobile App 明確不發 App 通知，待辦、重要日期、記帳風險與非同步結果仍需要 Telegram 主動送達。

**決策**：Telegram 主動通知只保留下列產品事件：①待辦事項提醒；②重要日子提醒；③每月底自動記帳月報；④預算使用率達 50%／80% 的分級警示；⑤職缺資料已寄出等低頻非同步結果；⑥已啟用的技術分享、求職分析及考試成績固定推播；⑦目標或旅遊行程等里程碑正式完成時，詢問是否加入成果展示。飲食、運動、體態、心情與記帳等日常紀錄催促，以及沒有獨立價值的「新增／更新／刪除成功」Telegram 通知全部移除；使用者主動操作的成功或失敗只在原 App 畫面或 Telegram 對話內即時回覆。

**成果候選規則**：系統偵測到目標達成、行程完成或其他 FR-76 候選時，Telegram 使用固定訊息及「加入成果展示／略過」按鈕詢問，不交由 LLM 判斷且不得自行建立。候選同時顯示於 Mobile App；任一端完成接受或拒絕後，另一端同步更新。同一 `candidate_key` 只詢問一次，拒絕後不得重複提示。

**重要日子單一來源**：體態／飲食／運動與考試／證照等具有明確日期的目標，以及選擇同步的旅遊行程，統一建立連動的重要日子。Telegram 依該事件保存的提前提醒天數與通知對象送出提醒；目標名稱或日期變更時同步更新，達成、取消、清除日期或停用同步時停用事件。既有體態目標固定提前 7 天提醒必須移除，避免與重要日子預設提前 1 天或使用者自訂天數重複推播。

**系統操作結果**：同步操作成功只在原對話或 App 顯示確認；失敗時保留尚未送出的輸入、顯示安全錯誤並提供重試。背景工作成功只有在產物本身需要送達時推播；可自動重試的零星錯誤只記錄 Log，達到嚴重、持續或影響使用者的門檻才通知 Owner，避免告警疲勞。

**Owner 異常與康復通知**：未預期 Webhook 例外維持「使用者收到安全訊息、Owner 收到錯誤摘要／錯誤 ID／完整 Log 連結、Telegram 失敗時 Email 備援」。背景排程錯誤重構為統一的嚴重度與去重策略。原 `/recovered` 改成 Owner 專屬選單「發送康復通知」；只有先前事故確實影響使用者時才使用，發送前顯示收件對象並要求二次確認，不做自動廣播。

**現況差異**：目前成果候選主要由 Mobile App 顯示；自訂重要日子尚無通用 Telegram 發送器；體態目標仍有固定提前 7 天排程；部分背景排程例外只寫 Log；康復通知仍靠 `/recovered`。以上均屬本次 Telegram 重構待開發範圍，不得把資料已同步到 `important_days` 誤報為提醒已完整上線。

#### 2026-08-15 決策修正：特殊功能改為 Robin 專屬

**狀態**：accepted（supersedes 本文件同日「權限管理的使用者建檔、功能授權與推播設定」中允許管理者替一般使用者開啟三項特殊功能的決策）

**背景**：前一輪曾規劃由 Owner 針對個別家人授權「技術分享」、「求職分析」與「考試成績」。Robin 進一步確認這三項功能只供自己使用，非管理者沒有任何使用情境，因此不需要建立家人授權與個別推播設定。

**決策**：①「技術分享」、「求職分析」、「考試成績」永久限定 Robin／Owner 使用；非管理者在 Telegram 與 Mobile App 都不得看見入口，後端亦須拒絕存取。②「權限管理」不提供三項特殊功能的家人授權開關。③三項功能若仍需啟用／停用或調整排程，只管理 Robin 自己的設定，不建立每位使用者、每項功能的授權或推播時間。④一般生活功能仍對所有已綁定使用者直接開放且不設功能開關。

**理由**：不存在的非管理者使用情境不應產生額外資料模型、權限流程、Mobile 可見性邏輯與測試組合；直接以 Owner-only 授權規則最簡單且最安全。

**後果**：實作時需移除一般使用者自行開關與 Owner 代管家人特殊功能的流程，選單與 API 一律用 `is_owner` 做後端授權。既有 `feature_toggles` 資料表與歷史資料先保留，不因本次重構執行破壞性刪除；是否沿用 Robin 自己的三項開關由後續「排程設定」實作決定。

**Mobile App 影響範圍**：①一般使用者的左側選單與首頁不得顯示「技術分享」、「求職分析」、「考試成績」，Robin 維持可見；前端隱藏之外，對應 App API 也必須以 `is_owner` 拒絕非 Owner 存取。②個人基本資訊須配合使用者資料模型，顯示獨立暱稱及依授權身分換算的「管理者／使用者」，不得沿用家庭稱謂當角色。③「客訴回饋」須從 Mobile App 選單與頁面入口移除，既有客訴資料與資料表保留。④成果候選仍須與 Telegram 共用狀態；任一端接受或略過後，另一端同步更新。⑤Mobile App 維持不發系統通知；待辦、重要日子、預算警示、非同步結果與成果候選等主動通知仍由 Telegram 負責，App 只呈現資料與操作結果。⑥Owner 系統錯誤的 Telegram／Email 送達狀態若需在既有 Mobile 系統錯誤管理頁呈現，必須由共用 API 回傳，App 不直接寄送 Email 或 Telegram。

**Mobile App 實作邊界**：上述均屬 Telegram 重構的跨端相容工作，目前只完成規格定案，尚未修改 `mobile/`、App API、Migration 或測試；不得把既有部分入口隱藏或資料同步能力誤報為本次重構已完成。

#### 已確認子決策：Email 備援通知狀態

**狀態**：accepted

**決策**：Telegram 無法送達 Robin 專屬錯誤通知時，以寄至 `GMAIL_USER` 的 Email 作為最後一道主動通知；Email 成功後不再重複通知或於 Telegram 康復後補發。系統錯誤管理須保存並顯示最後通知方式、通知時間及 `Telegram 已送達／Email 備援已送達／未送達` 狀態。兩種管道都失敗時只保留錯誤紀錄與伺服器 Log，不新增第三種備援。此機制不適用一般使用者推播。

**實作狀態**：現行程式已有 Telegram 失敗後寄 Email，但尚未保存 Email 成功與否；送達狀態欄位、Owner 選單呈現與測試仍待 Telegram 重構實作。詳細決策見 `docs/ADR/discuss/service-resilience.md` 2026-08-15 條目。

### 2026-08-15 後續討論：淘汰路由、資料表與後端分層重構

**狀態**：deprecated（2026-08-18 僅保留 FR-77 取消功能清理；後端分層與目錄遷移決策已取消，見下方新決策）

**背景**：Telegram 功能盤點已取消客訴、持久化知識庫、逐則對話紀錄、長記憶及非 `/start` Slash Commands。Robin 進一步要求重構不能只隱藏選單或停止呼叫，還要移除不再使用的路由與資料表，並讓後端程式符合既定 Coding Style 與 `api → services → repositories → DB／外部 API` 單向依賴。

**決策**：不再使用的功能不能只隱藏入口或停止呼叫，必須同步移除 Telegram Router 分支、Callback／對話狀態、Mobile HTTP API、背景排程與測試。`complaints`、`knowledge_base`、`conversation_logs`、`conversation_summaries` 列入正式淘汰範圍；對應客訴、知識新增／刪除、對話清除與長摘要流程一併移除。`feature_toggles` 仍被 Robin 專屬的技術分享、求職分析及考試成績使用，現階段保留；其他資料表、`users` 舊欄位及媒體資料仍須依實際引用逐一稽核，禁止只按名稱猜測刪除。

**重構方向**：現有 `main.py` 與 `src/` 最終歸入根目錄 `backend/`；`mobile/` 維持根目錄獨立。後端拆為 `api/`、`services/`、`repositories/`、`agents/`、`jobs/`、`validators/`、`config/`、`lib/`、`utils/` 與 `migrations/`，每層再依功能領域拆子資料夾。第一階段不建立未使用的 `schemas/`；未來若出現跨 API 共用 DTO／序列化模型，再依實際需要新增。重構不得重新形成巨型 `commands.py` 或 `router.py`。

**資料清理原則**：既有建表 Migration 保留作為歷史，不得刪除或改寫；確認不再被程式、排程、Mobile、測試或外鍵引用後，以新的向前 Migration 移除資料表／欄位。執行 DROP 前須列出資料量、外鍵、依賴、備份或匯出策略、回滾方式並再次取得 Robin 明確確認；Migration、Repository、API、測試與 DB／API Reference 必須同一階段同步。

**執行邊界**：採分階段相容遷移，不把資料清理、`src/bot` 拆分、頂層搬移與部署入口切換合成一個不可回退的大改版。四張表確定列入刪除計畫，但執行 DROP 前仍須依高風險操作規範列出資料量、外鍵、依賴、備份／匯出選項與回滾方式，並再次取得 Robin 明確確認。

#### 2026-08-15 目錄責任邊界補充

**狀態**：deprecated（2026-08-18 架構與目錄責任決策已取消，見下方新決策）

**使用者意見**：同意先移除不再使用的路由與資料表，再分階段重構；`mobile/` 應維持根目錄獨立層級，不歸入後端。另提出不建立 `schemas/`，並重新檢視爬蟲、Telegram Bot 與 LLM 是否應歸類至 `data/`。

**釐清**：程式架構中的 `schemas/` 指 API／表單的輸入輸出資料結構與驗證程式，不是 Markdown Schema 文件。現有專案未使用 Pydantic／Marshmallow 等獨立 Schema 層，依「用到才開」原則，重構第一階段不建立空的 `schemas/`；驗證可先放在各功能 Service 的小型 validator，未來真的出現跨 API 共用 DTO 再建立。

**決策**：①`mobile/` 保持根目錄獨立。②現有 `src/` 與 `main.py` 歸入 `backend/`；Telegram Webhook、選單、Callback 是後端輸入介面，不能歸類為資料處理。③Gemini 對話、Prompt 與 Tool 是後端 `agents/`，因其參與即時商業流程與回覆，不屬於 ETL／Data Pipeline。④只有可獨立執行的資料收集、清洗與標準化流程才放 `data/`，例如 104 職缺、技術新聞／RSS、YouTube 等爬蟲；排程觸發、權限、寫入規則與推播仍由後端 Service／Job 負責。⑤外部服務通用 Client 繼續放 `submodules/`，不得把專案商業流程搬進共用封裝。⑥第一階段不建立 `schemas/`，欄位驗證依功能放入 `validators/`；跨 API 共用 DTO 出現後才新增 Schema 層。

**實作注意事項**：爬蟲目前由 `/healthz` 觸發且與後端流程耦合；搬移時需逐支確認哪些可抽成具有獨立入口的 `data/` Pipeline，哪些只是後端 Service 呼叫的外部 API Client。目錄分類以實際責任與依賴方向為準，不以「會產生資料」作為放入 `data/` 的唯一條件。

### 2026-08-15 後續討論：選單矩陣、統一對話流程與重構執行順序

**狀態**：accepted（補充並局部取代同日「一般對話與選單功能模式切換」及「排程設定」的未定細節）

**背景**：Telegram 大重構已有選單化、權限、通知與後端分層方向，但仍缺少完整角色選單、首次綁定安全邊界、功能對話生命週期、資料查詢區間、跨模組通知及分階段搬遷規則。若直接搬動程式碼，容易把尚未定案的產品行為固化在新架構中。

**角色與選單決策**：系統只設 Robin／Owner「管理者」與家人「使用者」兩種授權角色，不預先擴充多層角色。一般使用者主選單依序提供「日常紀錄、資料查詢、待辦事項、重要日子、收藏與旅遊、成果展示、排程設定、使用規則」；管理者另顯示「權限管理、技術分享、求職分析、考試成績、發送康復通知」。日常紀錄第二層整合飲食、運動、體態、心情與記帳；收藏與旅遊第二層整合新增／查看收藏、建立／查看行程及標記已造訪。探索地圖維持 Mobile App 視覺入口，不塞入 Telegram 地圖操作。Owner-only 功能除介面隱藏外，後端必須拒絕非 Owner Callback、舊入口及 API 存取。

**首次綁定決策**：一次性 6 位數通關密碼自建立起 24 小時有效，成功使用立即失效；同一綁定流程連續輸入錯誤 5 次後暫時鎖定，須由 Owner 透過「權限管理」重發。系統訊息與 Log 不得顯示完整通關密碼；Owner 建立完成時的必要回覆屬唯一受控顯示。`/start` 後依序完成通關密碼驗證、Telegram 身分綁定、使用者 ID 顯示及正式主選單呈現。

**統一功能流程決策**：所有會異動資料的選單統一採「進入功能 → 收集資料 → 驗證 → 摘要 → 二次確認 → 寫入與結果回覆」，並提供返回上一步、取消、回主選單、查看目前輸入及重新填寫。每位使用者同時只有一個作用中功能模式；功能模式 10 分鐘無互動後於下一則 Update 惰性回到一般對話。尚未送出的草稿獨立保留 30 分鐘；切換功能時若有草稿，必須讓使用者選擇「保留草稿並切換／放棄草稿／繼續編輯」，不得由 LLM 自動丟棄。只有明確提到其他功能、取消或換話題時才建議切換；語意模糊先追問。文字與語音共用功能名稱及別名偵測，辨識後仍須明確確認才進入功能。

**資料查詢決策**：一般對話與「資料查詢」只能讀取目前使用者自己的正式結構化資料，不顯示密碼、Token、內部識別值，不產生或執行任意 SQL，也不能直接新增、修改、刪除或大量匯出資料。查詢日期不限制為最近 7 天或最近 30 天；使用者可指定任意起始日期，但單次查詢區間長度只能選 7 天或 30 天。需要修改資料時導向對應選單。

**排程與通知決策**：「排程設定」只列實際會主動推播的待辦、重要日子、目標日期、旅遊日期、月底記帳月報、預算 50%／80% 警示，以及 Robin 專屬技術／求職／考試排程。介面只提供是否啟用、提前多久、推播時間與通知對象等產品欄位，不暴露 Cron 表達式或任意執行頻率。各功能只產生領域事件，由統一通知服務負責規則判斷、去重、Telegram 發送及 Robin 系統錯誤的 Email fallback；保存通知類型、接收者、預計／實際時間、管道及結果狀態，不保存敏感原始錯誤。

**跨模組決策**：目標與選擇同步的旅遊行程不得複製成彼此獨立的重要日子，重要日子需保存來源類型及來源 ID，並隨原始名稱、日期、取消與同步狀態連動。目標達成只建立成果候選，由 Telegram 與 Mobile 共同詢問；同一候選以唯一鍵防止跨端重複建立，任一端接受或略過後另一端同步狀態。

**重構順序決策**：先定案並實作認證／使用者綁定，再依序處理 Telegram 選單與狀態機、一般對話與 Agent、通知與排程、Robin 專屬功能、獨立爬蟲搬入 `data/`、舊路由／死程式清理，最後才執行資料表 Migration。大量檔案搬遷、部署入口切換、Telegram 行為改版、API 淘汰及資料表 DROP 不得放在同一個不可回退批次。每批須補單元測試、API 整合測試及 Telegram 私人聊天室實機驗收；DROP 仍須依既定規則完成資料量、相依、備份與回滾盤點並再次取得 Robin 明確確認。

**後果**：上述規則正式排入 Phase 6，但目前只完成文件定案，尚未修改程式碼、API、Migration 或部署。實作前應先依本決策產出逐批檔案對照與測試計畫，不得一次完成整個大重構。

### 2026-08-18 [標籤：使用者] 取消 NFR-14～NFR-15 架構遷移

**狀態**：accepted（supersedes 2026-08-15「淘汰路由、資料表與後端分層重構」中的後端分層／目錄遷移部分、「目錄責任邊界補充」，以及「選單矩陣、統一對話流程與重構執行順序」中的目錄搬遷順序；FR-77 清理決策與其他產品行為維持有效）

**背景**：Telegram 多項功能已完成正式環境實測。將 `main.py`／`src/` 大量搬至 `backend/`，再拆分 `api`、`services`、`repositories`、`agents` 與 `data`，改動面廣且可能使已驗收功能發生回歸。

**討論內容**：使用者要求徹底移除第三項 NFR-14～NFR-15 架構遷移，本專案不再執行這項重構；FR-6c 模式逾時／草稿保護／自然語言入口與 FR-77 取消功能清理仍保留。

**決策**：維持目前根目錄 `main.py`、`src/`、`mobile/` 與 `submodules/` 的程式結構及既有部署入口。不建立以搬遷為目的的 `backend/`、`backend/agents/` 或 `data/`，不再把既有 Telegram、Gemini、爬蟲或 ETL 程式大規模跨目錄拆遷。未來功能仍應在現有結構內維持合理職責分離，但不得以 NFR-14～NFR-15 名義啟動架構搬遷。

**理由**：保護已通過實機驗收的功能，避免只為目錄整齊而承擔大範圍回歸與部署風險。

**後果**：SPEC 移除架構版 NFR-14～NFR-15，PROGRESS 不再列為待開發 Roadmap，DRAFT「已取消」保留取消紀錄；此決策不取消 FR-77，也不授權刪除任何程式、測試或資料表。

### 2026-08-18 [標籤：使用者] FR-6c 草稿恢復與自然語言入口補充

**狀態**：accepted（補充 2026-08-15「一般對話與選單功能模式切換」及「選單矩陣、統一對話流程與重構執行順序」的草稿恢復細節）

**背景**：既有規格已定案功能模式 10 分鐘逾時、草稿保留 30 分鐘及切換功能三選一，但尚未明確規範逾時期間的一般聊天、再次進入原功能時的畫面，以及自然語言入口能否直接執行資料異動。

**討論內容**：使用者確認逾時後仍可一般聊天；再次進入有草稿的功能必須顯示草稿內容；自然語言只能導向選單功能。

**決策**：①功能模式逾時 10 分鐘後切回一般對話，但未送出草稿繼續保留至第 30 分鐘，期間一般聊天不覆蓋草稿。②再次進入仍有有效草稿的原功能時，先顯示草稿摘要，提供「繼續編輯／放棄草稿」，不得直接建立新草稿或覆蓋舊內容。③只有已輸入資料但尚未送出的新增／編輯流程算草稿；主選單、唯讀查詢、通關密碼及語音確認等暫存狀態不算草稿。④每位使用者可同時保留不同功能的草稿，但每個功能最多一份，各自依最後操作時間計算 30 分鐘。⑤自然語言入口採固定功能名稱與別名比對；明確命中時先詢問並引導至對應選單，未命中或無法確定時請使用者從主選單選擇，不使用 LLM 猜測功能，也不得直接新增、修改或刪除正式資料。

**理由**：避免逾時或功能切換造成輸入遺失，同時確保所有正式異動仍經過既有選單、驗證、摘要與二次確認流程。

**後果**：FR-6c 實作須將作用中模式與按功能保存的草稿分開管理，定義哪些新增／編輯狀態已形成有效草稿，並為多功能草稿到期、草稿恢復、固定別名導向及權限檢查補齊測試；本次只完成文件定案，尚未開工。

#### 2026-08-15 決策修正：歷史異動邊界、七日查詢與帳號／草稿／排程細節

**狀態**：accepted（supersedes 上一條目中「查詢區間可選 7 天或 30 天」及尚未具體定義的帳號停用、草稿保存與排程權限）

**使用者確認**：Telegram 必須支援生活紀錄的新增、修改、刪除與歷史回補；Mobile App 仍只允許異動今日生活紀錄，待辦、重要日子、收藏、旅遊與成果等既有不限今日功能維持原規則。兩端「完全一致」指相同功能共用欄位定義、必填規則、數值範圍、驗證邏輯及讀取結果，不代表 Mobile 取得歷史生活紀錄寫入權限。

**資料查詢修正**：單次查詢最多 7 個曆日，不再提供 30 天選項。使用者選擇「最終日期」，系統以該日往前推 6 天形成含首尾的查詢區間；最終日期可透過行事曆或自然語言指定，也可位於未來。一次查詢可選多個模組；未來資料只回傳該模組實際存在的待辦、重要日子、目標、行程或其他未來紀錄，不虛構尚未發生的生活資料。Telegram 查詢結果須沿用 Mobile App 的隱私數字遮罩偏好，因此該設定須改為帳號層、由後端保存並供雙端共用，不能只保存在單一裝置。

**帳號安全細節**：通關密碼連續錯誤 5 次鎖定 30 分鐘；Owner 重發後舊密碼立即失效。已綁定使用者再次 `/start` 只重新顯示主選單。更換 Telegram 帳號須由 Owner 解除舊綁定後重新驗證。權限管理新增停用／恢復使用者，但不提供刪除帳號；停用時撤銷 Mobile Refresh Token、阻止 Telegram 與 Mobile 存取，恢復後仍須重新登入或重新綁定。此決策取代先前「第一階段不提供停權」的限制。

**草稿細節**：一般文字草稿只保存在後端 Process 記憶體，接受 Render 重啟後遺失；圖片與錄音草稿只保存 Telegram `file_id`，不重複保存媒體內容。草稿 30 分鐘到期時不主動推播，使用者再次操作才告知逾時；金額、健康資料等草稿不得為了續存而寫入長期資料表。

**排程權限細節**：一般使用者只能查看及調整自己的接收設定；重要日子的建立者可設定通知對象。Owner 可代管家人設定，但每一步都必須顯示目前操作對象。月底月報產生等系統固定工作不可修改執行頻率，只能調整是否接收及允許的通知時間。關閉提醒只停止通知，不刪除待辦、目標、重要日子、行程或其他來源資料。

**後果**：Phase 6 需新增帳號層隱私遮罩同步、通關密碼鎖定／失效、使用者停用／恢復及 Refresh Token 撤銷能力；Telegram 各生活紀錄流程則必須共用 Mobile 已有的 Service 驗證，避免兩套欄位與數值規則漂移。上述均尚未實作，涉及 DB／API 時須同步 Migration 與 Reference。

#### 2026-08-15 補充決策：Mobile 日期特例與資料庫漸進遷移

**狀態**：accepted

**背景**：Mobile App 不受「僅能異動今日生活紀錄」限制的功能不只待辦事項；Telegram 重構新增帳號鎖定、停用、通知狀態與跨端隱私偏好後，也可能需要調整既有資料模型。需避免因描述不完整而誤縮 Mobile 權限，或為追求重構速度直接刪除正式資料庫重建。

**決策**：①Mobile App 只有飲食、運動、體態、心情與記帳等生活紀錄維持「只異動今日」；待辦事項、重要日子、收藏清單、旅遊行程、探索紀錄與成果展示依各自正式規格管理不同日期。探索紀錄沒有獨立新增入口，仍由收藏標記已造訪或完成行程產生，但既有探索紀錄可依正式規則管理。②本專案不整庫刪除重建，不改變既有 `users.id` 或已建立的正式資料關聯。③新需求優先以向前相容 Migration 新增欄位或獨立資料表；既有表真的不適合擴充時，建立 V2 表、回填與驗證資料、切換 Repository，保留舊表至正式驗收完成。④舊欄位或舊表只有在引用、外鍵、資料量、備份與回滾方案完成盤點，且取得 Robin 破壞性操作二次確認後，才能以新的向前 Migration DROP。⑤目前先完成唯讀 Schema／引用盤點，不執行 Migration、清空或刪表。

**理由**：目前正式環境已有使用者、Token、生活紀錄、待辦、重要日子、收藏、行程、探索、成果及跨模組外鍵；整庫重建會破壞使用者 ID、登入狀態、歷史資料與 Migration 一致性，實際風險及回復成本高於漸進遷移。

**後果**：Phase 6 開工前須產出「沿用／新增欄位／新增獨立表／V2 搬遷／正式淘汰」資料表對照。`users` 保留既有主鍵；通關密碼安全、通知紀錄與帳號偏好依盤點結果決定擴充或拆表。第一批已取消功能的四張表仍維持 FR-77 淘汰計畫，但 DROP 前置審核不變。

### 2026-08-15 補充決策：Phase 6 第二批（Telegram 選單與狀態機）拆批盤點

**狀態**：accepted

**背景**：開工前依重構順序決策先盤點 `router.py`／`commands.py`／`templates.py`／`webhook.py`／`submodules/telegram/client.py`，確認第二批「選單與狀態機」的實際範圍。

**盤點結果**：
①`router.py` 目前以 50 組以上文字觸發詞集合（Slash Command＋中文觸發詞）搭配 `if/elif` 鏈路派發，Owner 專屬指令純粹靠程式碼寫在 `if is_owner:` 區塊內達成權限隔離，沒有資料驅動的權限定義。
②目前**沒有 `/start` 指令**：Owner 每則訊息都會觸發 `auth.get_or_create_owner()` 自動建檔；一般使用者的「首次接觸」是把任何一則訊息當通關密碼嘗試綁定，FR-3／FR-4c 定案的「按 START 才進入密碼驗證」流程尚未存在。
③`state.flow` 現況約 85 種值，每個小步驟各自獨立，是「統一功能流程」的雛形，但沒有一致的「摘要→二次確認」結構。
④**Telegram 串接層完全沒有按鈕基礎設施**：`submodules/telegram/client.py` 的 `send_text()` 不支援 `reply_markup`，`webhook.py` 沒有解析 `callback_query`，全庫零筆 `InlineKeyboard`／`callback_data` 相關程式碼。要做角色選單矩陣，必須先擴充 Telegram 串接層，不是只改 `router.py` 的派發邏輯。
⑤`/set_invite_codes` 的移除範圍已確認乾淨可移除：`router.py` 第 33、189-190、540-541 行，`commands.py` 第 501-543 行整段函式，無其他呼叫端引用；換掉的邏輯改用 Phase 6 第一批已寫好但尚未接上任何呼叫端的 `auth.create_user_and_invite()`／`auth.resend_passcode()`。

**決策**：Phase 6 第二批進一步拆成子批次，避免把「按鈕基礎設施」「認證選單化」「85 個既有 flow 遷移」三種性質、風險都不同的工作放進同一個不可回退批次：
- **第二批（2a）**：Telegram 按鈕基礎設施（`submodules/telegram/client.py` 支援 `reply_markup`、`webhook.py` 解析 `callback_query` 並呼叫 `answerCallbackQuery`）＋選單骨架與認證流程選單化（正式實作 `/start`、角色選單矩陣、Owner「權限管理」建立使用者流程改選單引導式並接上 `create_user_and_invite()`／`resend_passcode()`、移除 `/set_invite_codes`）。
- **後續子批次（2b、2c...）**：既有約 85 個 `state.flow` 依模組分組（例如先記帳、再體態、再待辦），逐批改成選單觸發並套用統一「摘要→二次確認」結構，每批各自獨立測試與實機驗收。

**理由**：三種工作的失敗模式不同——按鈕基礎設施是純技術擴充、認證選單化牽涉安全與 FR-3／FR-4 已定案行為、既有 flow 遷移數量龐大且橫跨全部功能模組；混在一批會讓單一批次的回歸範圍難以掌握，違反重構順序決策「批次隔離」的原則。

**後果**：第二批（2a）開工前需先設計選單文字／按鈕結構草案供 Robin 確認。2b 之後的子批次分組順序待 2a 完成後再排定，不在本次一併定案。

### 2026-08-15 補充決策：Phase 6 第二批 2a（按鈕基礎設施＋選單骨架＋認證選單化）實作計畫

**狀態**：accepted（已開工完成，見下方「2026-08-15 開工完成」補述）

**設計內容**：
①**Telegram 串接層**（`submodules/telegram/client.py`）：`send_text()` 新增可選參數 `reply_markup: dict | None`；新增 `answer_callback_query(callback_query_id, text=None)`。純技術擴充，不含商業邏輯。
②**Webhook 解析**（`src/bot/webhook.py`）：新增 `_extract_callback_query(payload)` 解析 `payload["callback_query"]`（回傳 telegram_user_id、chat_id、data、callback_query_id）；`telegram_webhook()` 主流程最前面加分支偵測 callback_query，改呼叫新的 `handle_callback_query()`；沿用既有 `try/except` 安全網（FR-7）與 `update_id` 去重機制。
③**選單骨架**（新檔 `src/bot/menu.py`）：資料驅動的選單定義（取代現行「權限寫在 if 區塊裡」的作法），`MAIN_MENU` 列表含 `key`／`label`／`owner_only` 欄位；`build_main_menu_keyboard(is_owner)` 依 FR-6e 組出對應按鈕，`callback_data` 格式固定 `"menu:<key>"`。**這批只做主選單骨架＋權限管理選單**，日常紀錄、資料查詢、待辦事項、重要日子、收藏與旅遊、成果展示、排程設定這 6 項先回覆「功能開發中」暫時訊息，實際邏輯留給 2b 之後遷移對應模組時才接上——確保主選單本身能獨立完整測試（按鈕都看得到、按得動）。
④**`/start` 正式實作**（FR-3、FR-4c）：`router.py` 新增 `_START_TRIGGERS = {"/start"}`，是 FR-6a 定義下唯一保留的 Slash Command。未綁定使用者按 `/start` 先回覆「請輸入通關密碼」，下一則文字才進入 `try_bind_invite_code()` 驗證（取代現行「任何文字都當密碼試」的隱性行為，堵住無明確驗證動作就能無限次嘗試密碼的漏洞）；已綁定使用者再次 `/start` 只重新顯示主選單；綁定成功呼叫 `toggles.ensure_default_toggles()`、發送 `templates.APPENDIX_A_TEXT`（FR-5：首次綁定同時作為使用規則模板），接著顯示主選單。
⑤**Owner「權限管理」選單化＋移除 `/set_invite_codes`**：精確刪除 `router.py` 第 33、189-190、540-541 行與 `commands.py` 第 501-543 行整段函式（範圍依 2026-08-15 前次盤點條目確認乾淨可移除，無其他呼叫端引用）；新增 callback 驅動的選單引導流程（權限管理 →建立使用者／停用使用者／恢復使用者／重發密碼→建立使用者時問家庭稱謂、暱稱可選），接上 Phase 6 第一批已寫好但尚未接上呼叫端的 `auth.create_user_and_invite()`／`auth.resend_passcode()`／`auth.set_user_active()`；密碼類訊息只在建立完成當下的受控回覆顯示（FR-4b）。
⑥**測試**：新增 `tests/bot/test_menu.py`（選單結構產生、Owner／非 Owner 按鈕差異）；擴充 `tests/bot/test_webhook.py`（callback_query 解析）、`tests/bot/test_router.py`（`/start` 首次／重複、權限管理選單流程）；`submodules/telegram/client.py` 對應測試檔案（`reply_markup`／`answer_callback_query` 呼叫格式，實際檔名開工時確認）。
⑦**文件**：`docs/reference/api_schema.md` 視實作是否新增內部路由結構決定要不要補；`docs/specs/SPEC.md` 不動（本批是實作既有 FR，不改變規格內容）。

**理由**：現行完全無按鈕、無 `/start` 的架構若直接在單一批次塞入全部 85 個 flow 的選單化，回歸風險過高；先落地按鈕基礎設施＋主選單骨架＋認證選單化，讓其餘模組能在後續子批次逐一掛載，同時解決 FR-3 要求但現行架構缺漏的「明確驗證動作」安全缺口。

**後果**：2a 開工後，`router.py`／`commands.py`／`webhook.py`／`submodules/telegram/client.py` 均會異動；`/set_invite_codes` 移除後舊指令使用者會收到「指令不存在」提示（Telegram 預設行為），不提供相容期（FR-6a）。2b 起的子批次分組順序待本批完成後再排定。

**2026-08-15 開工完成**：實作按設計內容①～⑥完成（⑦文件同步見本篇與 PROGRESS.md 對應條目，`api_schema.md` 因本批未新增對外 API 路由，確認不需更新）。`src/bot/menu.py`／`tests/bot/test_menu.py` 為新檔，`src/bot/commands.py`／`router.py`／`webhook.py`／`submodules/telegram/client.py` 依設計異動，`tests/bot/conftest.py`／`test_commands.py`／`test_router.py`／`test_webhook.py`／`tests/submodules/telegram/test_client.py` 同步擴充。Claude 沙箱執行完整測試 1716 項全數通過；Robin 本機執行 `python3 -m pytest` 1750 項通過、3 項失敗（`tests/bot/test_toeic.py` 因本機未安裝 `ffmpeg` 導致，屬既有環境問題，與本批異動無關，不列入本批驗收範圍）。尚待 Robin 完成 commit／push 與實機驗收。

### 2026-08-15 補充決策：Phase 6 第二批 2b 起子批次分組順序

**狀態**：accepted

**背景**：2a（按鈕基礎設施＋選單骨架＋認證選單化）已開工完成，前次盤點條目明確將 2b 之後的分組順序留待本批完成後再排定。主選單其餘 7 項（日常紀錄／資料查詢／待辦事項／重要日子／收藏與旅遊／成果展示／排程設定）目前仍回覆「功能開發中」，需要決定逐批遷移既有 85 個 `state.flow` 的順序。

**討論內容**：排序判準有四種候選——風險由低到高、使用頻率優先、沿用 ADR 先前舉例的「記帳→體態→待辦」順序、或先盤點各模組 `state.flow` 數量與欄位複雜度細節再排。Robin 選擇「風險由低到高」為排序判準；另外「資料查詢」（FR-9c／FR-9d 跨模組七日查詢）與「排程設定」因技術上依賴其他模組欄位與通知規則先底定，不受風險排序影響，一律排在最後。「日常紀錄」原為單一主選單項目，但內部飲食／運動／體態／心情／記帳 5 個子類風險落差大（記帳涉及金額、體態涉及多維健康數值，兩者風險明顯高於心情／運動），因此拆成獨立子批次分別排序，不整包一次遷移，符合 2a 決策「批次隔離」原則。

**決策**：2b 起的子批次遷移順序（每批各自獨立測試與實機驗收，逐批遷移對應模組的既有 `state.flow` 並套用統一「摘要→二次確認」結構）：
1. 重要日子
2. 日常紀錄－心情、運動
3. 收藏與旅遊
4. 成果展示
5. 待辦事項
6. 日常紀錄－飲食
7. 日常紀錄－體態
8. 日常紀錄－記帳
9. 資料查詢（FR-9c／FR-9d）
10. 排程設定

**理由**：重要日子欄位少、無金額或多維健康數值，適合作為「摘要→二次確認」結構落地後的第一個試點；心情、運動同樣欄位單純，接續驗證結構可重複使用；收藏與旅遊、成果展示屬中等複雜度（成果展示另涉跨端雙端確認流程）；待辦事項涉及排程/提醒關聯；飲食欄位較多、資料量較大；體態涉及多維健康數值且需比對既有 Mobile 日期特例規則；記帳涉及金額與最嚴格的草稿保護規則（金額類草稿不得為續存寫入長期資料表），風險最高故放最後一個模組批次；資料查詢與排程設定則因跨模組／跨規則依賴，技術上必須等前面模組欄位與通知規則穩定後才能實作，不受風險排序影響。

**後果**：Phase 6 第二批的批次規劃至此全數排定（2a 已完工，2b～2k 共 10 個子批次依上述順序執行）。各子批次開工前仍須依 SDD 流程個別提出實作計畫並等待 Robin 確認，本次僅定案「順序」，未定案各批次的實作細節、時程或起始日期。

### 2026-08-15 補充決策：Phase 6 第二批 2b（重要日子）實作計畫

**狀態**：accepted（已開工完成，見下方「開工完成」補述）

**背景**：依上述排序，2b 從「重要日子」開始。盤點發現後端服務、資料表、Mobile API 皆已完整（`src/services/app_important_days.py` 全套 CRUD＋驗證、`important_days`／`important_day_occurrences`／`important_day_recipients` 三張表、`src/api/app_important_days.py` Mobile 路由），只有 Telegram 端還沒有選單入口。

**設計內容**：
①**新檔 `src/bot/important_days.py`**：Telegram 版重要日子流程，直接呼叫既有 `AppImportantDayService`（不重寫驗證邏輯，符合 FR-6h「兩端共用相同欄位、必填、數值範圍、驗證與讀取結果」）。子選單：查看清單／新增／編輯／刪除，比照 2a「摘要→二次確認」結構——多步驟輸入（名稱→重複方式→日期/日期區間→是否全天/時間→提前提醒天數→通知對象→備註）跑完後，先回覆完整摘要文字＋「確認送出／取消」按鈕，按確認才寫入。編輯採「整筆重新輸入」而非逐欄位差異更新（沿用同一組多步驟流程，只是起手多帶 `target_id`），簡化實作複雜度；刪除需二次確認且僅按鈕觸發，使用者若在刪除確認狀態改用打字則直接取消並導回主選單，不落入未知狀態例外。
②**`menu.py`**：`important_days` 從 `_NOT_YET_IMPLEMENTED_KEYS` 移除。
③**`router.py`**：`handle_callback_query()` 新增 `menu:important_days` 與 `important_days:<action>` 前綴分派（`list`／`add`／`edit:<id>`／`delete:<id>`／`confirm_delete:<id>`／`confirm_save`）；`_dispatch_active_flow()` 新增 `important_days`（多步驟輸入）與 `important_days_delete_confirm`（按鈕式刪除確認的文字保護網）兩個 flow 分支。`webhook.py` 不需異動——2a 已建好的通用 callback_query 解析與 `(text, reply_markup)` 二元組回傳機制可直接沿用。
④**範圍排除**：FR-72a 提到的「通用 Telegram 重要日子發送器待重構」（依 `reminder_days_before` 主動推播提醒）不在本批，留給 2b～2k 順序中的「排程設定」批次；本批只做 CRUD 與清單顯示。
⑤**測試**：新增 `tests/bot/test_important_days.py`（13 項，涵蓋三種重複方式的新增流程、驗證錯誤訊息、清單擁有者權限、刪除確認、編輯流程），使用獨立 `FakeDatabase`（比照 `tests/services/test_app_important_days.py` 寫法，`execute_query` 固定回傳空清單，服務層驗證邏輯已在該檔完整覆蓋，不重複測試）；擴充 `tests/bot/conftest.py` 的共用 `FakeCloudSQLClient`（新增三張表、`id = %s AND owner_user_id = %s` where 條件、`execute_query` 存根）供 `tests/bot/test_router.py` 新增的 4 項整合測試使用（子選單按鈕、一般使用者也能新增（FR-3 非 Owner 專屬）、跨使用者刪除防護、`important_days` 已移出開發中名單）。

**理由**：後端與 Mobile 已經把驗證邏輯與資料模型定案，Telegram 端重寫一遍會違反 FR-6h 兩端一致的要求，也徒增維護成本；「整筆重新輸入」的編輯方式雖然使用體驗不如逐欄位修改，但可以完全複用新增流程的狀態機與驗證，符合本批次「風險最低」的排序理由，逐欄位編輯留待之後有需求時再迭代。

**後果**：往後任何模組批次若也能重用既有 Mobile Service，應優先評估重用而非重寫，比照本批做法。

**2026-08-15 開工完成**：實作按設計內容①～⑤完成。Claude 沙箱以獨立最小依賴環境執行 `tests/bot/test_important_days.py`、`tests/bot/test_menu.py`，13＋8 項全數通過；`tests/bot/test_router.py` 新增的 4 項整合測試因需要完整還原本專案（`google-genai`／`groq`／Google Drive／Telegram 等 submodules）的匯入依賴鏈，沙箱未還原完整依賴，程式碼已寫入但未在沙箱執行，待 Robin 本機執行 `python3 -m pytest` 驗證全套（含既有測試回歸）。**文件同步檢查**：`docs/specs/SPEC.md` 不動（FR-6e／FR-6h／FR-72a 為既有已定案規格，本批只是實作，未變更需求或產品行為）；`docs/reference/api_schema.md`／`db_schema.md` 確認不需更新（本批沒有新增對外 HTTP 路由，`callback_data` 是 Telegram 內部分派字串、不是 API 端點；沒有新增或異動資料表／Migration，全部沿用既有的 `important_days` 三張表）；`docs/specs/DRAFT.md` 無相關項目需要移動。`docs/specs/PROGRESS.md` 已同步。尚待 Robin 完成 commit／push 與實機驗收。

### 2026-08-16 補充決策：Phase 6 第二批 2c（日常紀錄－心情、運動）實作計畫

**狀態**：accepted（已開工完成，見下方「開工完成」補述）

**背景**：依 2b 起子批次順序，2c 從「日常紀錄」子選單的心情、運動兩個子類開始。盤點 `commands.py`／`router.py` 既有 `mood`／`exercise` 相關程式碼，發現兩者都還是 2a 之前的舊架構：入口靠固定文字觸發詞（`_MOOD_JOURNAL_TRIGGERS`／`_MOOD_BACKFILL_TRIGGERS`／`_MY_MOOD_JOURNALS_TRIGGERS`／`_LOG_EXERCISE_TRIGGERS`／`_BACKFILL_EXERCISE_TRIGGERS`／`_MY_EXERCISE_LOGS_TRIGGERS`，含對應 Slash Command），查詢清單後的「要更新還是刪除」用自由文字交給 LLM 分類（`_MOOD_ACTION_CLASSIFY_PROMPT`／`_EXERCISE_ACTION_CLASSIFY_PROMPT`），刪除前的確認也是自由文字再丟給 LLM 判斷是否為「確認」（`_MOOD_DELETE_CONFIRM_PROMPT`／`_EXERCISE_DELETE_CONFIRM_PROMPT`），沒有 2a／2b 建立的「摘要→二次確認」按鈕結構。

**設計內容**：
①**全面改選單觸發，移除舊文字觸發詞**：`router.py` 移除上述六組觸發詞常數與對應 `handle_message` 文字分派分支；入口改為「📝 日常紀錄」主選單 →「😊 心情」／「🏃 運動」子選單（`daily_log:mood`／`daily_log:exercise`），子選單內「➕ 新增」「🕐 補記」「📋 查看清單」「🔙 返回日常紀錄」四顆按鈕（`mood:new`／`mood:backfill`／`mood:list`／`menu:daily_log`，運動比照）。
②**`menu.py` 新增「日常紀錄」第二層子選單**：新增 `DAILY_LOG_MENU_ITEMS`（心情／運動／飲食／體態／記帳五項，`callback_data` 固定 `"daily_log:<key>"`）、`build_daily_log_menu_keyboard()`、`is_valid_daily_log_key()`、`is_daily_log_not_yet_implemented()`、`daily_log_not_yet_implemented_reply()`（導回「日常紀錄」子選單而非主選單）；主選單的 `daily_log` 從 `_NOT_YET_IMPLEMENTED_KEYS` 移除，改回覆子選單；子選單內只有 `mood`／`exercise` 接上真正邏輯，`diet`／`body`／`finance` 三項維持「開發中」，留給後續子批次。
③**摘要→二次確認套用到兩個模組**（比照 2a／2b 結構，不只套用其中一個）：心情原本「內容」是最後一輪輸入直接寫入，改成輸入完內容後先組摘要文字（心情分類＋日記內容，含 PII 遮蔽提醒）＋「✅ 確認送出／❌ 取消」按鈕（`mood:confirm_save`），按確認才呼叫 `mood.create_mood_journal()`／`update_mood_journal()`，成功後才問「個人成就」；運動原本「心率」是最後一輪輸入直接寫入，改成輸入完心率（或「沒有」）後先估算卡路里、組摘要文字＋確認／取消按鈕（`exercise:confirm_save`），按確認才呼叫 `body.create_exercise_log()`／`update_exercise_log()`。兩個模組的確認狀態（`pending_mood_confirm`／`pending_exercise_confirm`）與刪除確認狀態（`mood_delete_confirm`／`exercise_delete_confirm`）都只接受按鈕，使用者改用打字時比照 2b `important_days.handle_delete_confirm_text()` 的保守做法，直接取消流程並導回「日常紀錄」子選單，不當成未知狀態拋例外。
④**查詢清單改用按鈕**：「查看清單」列出最近紀錄，每筆附「✏️ 編輯 N」「🗑 刪除 N」兩顆按鈕（`mood:edit:<id>`／`mood:delete:<id>`，運動比照），取代原本「輸入編號→LLM 判斷要更新還是刪除」的兩輪自由文字；「✏️ 編輯」沿用原記錄的 `entry_date`，重新走一次完整多步驟輸入（`journal_id`／`exercise_id` 帶著代表這是編輯而非新增），設計比照 2b 重要日子的「整筆重新輸入」。
⑤**移除 LLM 分類 Prompt**：`_MOOD_ACTION_CLASSIFY_PROMPT`／`_MOOD_DELETE_CONFIRM_PROMPT`／`_EXERCISE_ACTION_CLASSIFY_PROMPT`／`_EXERCISE_DELETE_CONFIRM_PROMPT` 與對應的 `handle_mood_list_action_step`／`handle_mood_action_choice_step`／`handle_mood_delete_confirm_step`／`handle_exercise_list_action_step`／`handle_exercise_action_choice_step`／`handle_exercise_delete_confirm_step` 一併移除，改由明確按鈕 callback 取代，不再需要模型判斷使用者意圖（設計簡化，減少一種可能誤判的路徑）。
⑥**擁有者重新驗證（FR-6c）**：`mood:delete:<id>`／`mood:confirm_delete:<id>`／`exercise:delete:<id>`／`exercise:confirm_delete:<id>` 皆在各自的 handler 重新查一次 `user_id` 比對，不假設上一步篩過就安全，比照 2b `important_days.handle_delete` 的做法。
⑦**測試**：擴充 `tests/bot/test_router.py`——原本靠舊文字觸發詞驅動的 4 項心情整合測試改寫為按鈕驅動（新增／補記／查詢清單、編輯、刪除四種流程），新增摘要確認步驟打字保護網測試；新增 5 項運動整合測試（子選單、新增含確認關卡、確認步驟打字保護網、清單編輯刪除、跨使用者刪除防護）；`tests/bot/test_menu.py` 新增 `daily_log` 子選單相關測試、更新 `is_not_yet_implemented` 的斷言（`daily_log` 這批也移出開發中名單）。

**理由**：Robin 明確選擇「全部改成只能選單，移除舊觸發詞」（不保留舊 Slash Command／文字觸發詞相容期，比照 2a 決策 `/set_invite_codes` 不提供相容期的做法）；「摘要→二次確認」套用到兩個模組而非只套其中一個，是因為兩者風險特性接近（都是自由文字內容＋固定分類欄位的組合），分開套用會讓同一子批次內出現不一致的使用者體驗，也違反「批次內功能一致」的原則。

**後果**：2c 開工後，`router.py`／`commands.py`／`menu.py` 均會異動；`tests/bot/test_router.py`／`tests/bot/test_menu.py` 同步擴充／改寫。舊的心情／運動 Slash Command 與中文觸發詞（例如 `/mood_journal`、「我想做心情筆記」、「我的心情紀錄」、「我要記錄運動」等）失效後，使用者會收到「我不太懂這個指令耶！」（一般聊天回覆，Telegram 無指令提示），不提供相容期。

**2026-08-16 開工完成**：實作按設計內容①～⑦完成。Claude 於還原完整依賴（`lunarcalendar`／`google-genai`／`google-api-python-client`／`pydub`／`openpyxl`／`beautifulsoup4`／`bcrypt`／`PyJWT` 等）的沙箱中執行完整 `tests/` 測試，155 項全數通過（含既有測試回歸與本批新增／改寫的心情、運動、`daily_log` 子選單測試）。**文件同步檢查（2026-08-16 補正）**：初次檢查誤判 `docs/specs/SPEC.md` 不需更新；覆核後發現 FR-47／FR-49 的條文本身明確寫死 `/log_exercise`／`/mood_journal`／`/backfill_mood`／`/my_mood_journals` 等指令名稱作為入口機制，本批把入口正式改成選單按鈕、移除舊指令且不提供相容期，屬於「已定案需求變更」，已依文件治理規則同步修改 SPEC.md 對應段落（FR-47、FR-49 條文改為描述選單入口與摘要確認關卡，並加回 FR-49 段落的「討論紀錄」連結指向本篇 ADR）；FR-48（飲食）、FR-45／FR-46（體態其餘子項）本批未異動，SPEC.md 維持原文。`docs/specs/DRAFT.md` 「已取消」清單既有 2026-08-15「除 `/start` 外所有 Slash Commands 正式取消」條目已涵蓋本次心情／運動指令移除，不需新增項目。`docs/reference/api_schema.md`／`db_schema.md` 確認不需更新（沒有新增對外 HTTP 路由，沒有新增或異動資料表／Migration，`mood_journals`／`exercise_logs` 沿用既有結構）。`docs/specs/PROGRESS.md` 已同步。尚待 Robin 完成 commit／push 與實機驗收（含新／舊心情、運動紀錄、以 Owner 及一般使用者兩種身分測試）。

### 2026-08-16 補充決策：Phase 6 第二批 2d（收藏與旅遊）實作計畫

**狀態**：accepted（已開工完成，見下方「開工完成」補述）

**背景**：依 2b 起子批次順序，2d 從「收藏與旅遊」開始。盤點發現 `commands.py`／`router.py` 全文搜尋「收藏」「trip」「旅遊」「collection」零命中——跟心情/運動（2c）不同，Telegram 端完全沒有舊 `state.flow`／文字觸發詞可以遷移，是全新流程，沒有相容性包袱。後端 Mobile Service／API 已完整：`AppCollectionService`（收藏 CRUD＋geocode）與 `AppLifeExplorationService`（`list_trips`／`create_trip`／`update_trip`／`delete_trip`／`restore_trip`／`complete_trip`），資料表沿用既有 `collection_items`（migration 0072）／`trips`（0071）／`trip_collection_items`。額外發現 migration `0074_create_trip_itinerary_items.sql` 建的表全文搜尋皆無程式碼使用（對應 FR-74「不提供逐日逐時排程」的既有決策），本批不動它。FR-6e 的「收藏與旅遊」子選單只含收藏＋行程操作；探索地圖（FR-75）是 Mobile 專屬視覺入口、成果展示（FR-76）是獨立主選單項目且已排在 2e，兩者皆不在本批範圍。

Robin 對盤點結果提出的實作計畫做出三項決策：①收藏清單與旅遊行程一次做完，不拆兩個子批次（跟 2c 心情+運動同時做的先例一致）；②地址定位要提供「📍 定位地址」按鈕（比照 Mobile 規則，使用者明確按下才呼叫 Nominatim，不在文字輸入當下自動觸發）；③旅遊行程的預估支出在 Telegram 端要支援分類輸入（交通／住宿／飲食／門票／購物／其他六類逐一輸入，而非只填總額）。

**設計內容**：
①**新檔 `src/bot/collections.py`**：收藏清單 CRUD，直接呼叫既有 `AppCollectionService`（不重寫驗證邏輯，符合 FR-6h）。新增流程：類型（六選一）→名稱→國家→區域／城市→地址（可略過）→若填地址則彈出「📍 定位地址／⏭ 略過定位」按鈕，成功套用經緯度並顯示精確度標籤，失敗則標記「無法定位」但仍可繼續→參考網址→預估費用→備註→摘要＋確認／取消。編輯採「整筆重新輸入」（比照 2b）；刪除二次確認＋僅按鈕，打字一律視為取消（比照 2b／2c 保守做法）。
②**新檔 `src/bot/trips.py`**：旅遊行程 CRUD，直接呼叫既有 `AppLifeExplorationService`。新增流程：行程名稱→國家→區域／城市（只列出該目的地有收藏的清單，沒有收藏則中止流程並導引去新增收藏）→從對應收藏多選（切換勾選的 Inline Keyboard，按「✅ 完成選擇」結束）→起訖日期（可整組略過，維持規劃中）→是否同步重要日子→預估支出六分類逐一輸入（皆可略過視為 0）→備註→摘要＋確認。狀態流轉（規劃中／已確認／已完成／已取消）透過清單頁按鈕觸發「快速狀態操作」，直接用行程既有欄位組完整 payload 呼叫 `update_trip()`，不必重新走一次多步驟輸入；「完成行程」另開多選按鈕勾選實際造訪項目，呼叫 `complete_trip()`。
③**`menu.py`**：`collections` 從 `_NOT_YET_IMPLEMENTED_KEYS` 移除；子選單（收藏清單／新增收藏／旅遊行程）由 `collections.start_collections_menu()` 直接組出 Inline Keyboard，比照 `important_days` 的單層選單做法，不另外定義 `*_MENU_ITEMS` 常數（收藏與行程沒有共用的多步驟輸入欄位可以抽象化）。
④**`router.py`**：`handle_callback_query()` 新增 `menu:collections`、`collections:<action>`（`list`／`add`／`edit:<id>`／`delete:<id>`／`confirm_delete:<id>`／`geocode`／`skip_geocode`／`confirm_save`）、`trips:<action>`（同構＋`confirm:<id>`／`cancel:<id>`／`complete:<id>`／`complete_toggle:<id>`／`complete_confirm:<id>`／`toggle_item:<id>`／`items_done`／`confirm_save`）前綴分派；`_dispatch_active_flow()` 新增 `collection`／`collection_delete_confirm`／`trip`／`trip_delete_confirm`／`trip_complete_select` 五個 flow 分支。`webhook.py` 不需異動，沿用 2a 通用 callback_query 解析機制。
⑤**範圍排除**：探索地圖（FR-75）、成果展示（FR-76，已排在 2e）、`trip_itinerary_items` 閒置表，皆不在本批。

**理由**：後端與 Mobile 已經把驗證邏輯與資料模型定案，Telegram 端重寫一遍會違反 FR-6h 兩端一致的要求；收藏與行程一次做完是因為兩者風險特性接近且使用情境高度耦合（行程本來就是「從收藏組出來」），分開做反而會讓「收藏清單」在沒有行程功能配套下體驗不完整，違反「批次內功能一致」的原則（比照 2c 決策的判斷邏輯）；地址定位比照 Mobile 明確觸發規則，是延續既有 FR-75 決策，不是本批新增規則。

**後果**：2d 開工後，`router.py`／`menu.py` 均會異動，新增 `src/bot/collections.py`／`src/bot/trips.py`；`tests/bot/test_collections.py`／`tests/bot/test_trips.py` 新增，`tests/bot/test_menu.py` 補一項斷言。

**2026-08-16 開工完成**：實作按設計內容①～④完成（⑤範圍排除確認未觸碰）。新增 `tests/bot/test_collections.py`（10 項）、`tests/bot/test_trips.py`（8 項），皆用獨立 `FakeDatabase`（服務層驗證邏輯已在 `tests/services/test_app_collections.py`／`test_app_life_exploration.py` 覆蓋，這裡只測 Telegram 對話流程），更新 `tests/bot/test_menu.py` 一項斷言。**與 2b／2c 不同，本批 Claude 沙箱完全沒有執行 `pytest`**（連輕量測試都沒跑），也**沒有擴充 `tests/bot/conftest.py`／`tests/bot/test_router.py` 整合測試**——這兩項是本批相對 2b／2c 明確縮小的範圍，記錄於此供 Robin 決定是否要求補齊。**文件同步檢查**：`docs/specs/SPEC.md` 不動（FR-6e／FR-73～FR-74a 為既有已定案規格，本批純實作，未變更需求或產品行為）；`docs/reference/api_schema.md`／`db_schema.md` 確認不需更新（沒有新增對外 HTTP 路由，`callback_data` 是 Telegram 內部分派字串；沒有新增或異動資料表／Migration，全部沿用既有的 `collection_items`／`trips`／`trip_collection_items`）；`docs/specs/DRAFT.md` 無相關項目需要移動。`docs/specs/PROGRESS.md` 已同步。尚待 Robin 完成本機 `pytest` 驗證、commit／push 與 Telegram 實機驗收。

### 2026-08-16 補充決策：Phase 6 第二批 2e（成果展示）實作計畫

**狀態**：accepted（已開工完成，見下方「開工完成」補述）

**背景**：依 2b 起子批次順序，2e 從「成果展示」開始，2d 已明確排除此範圍。盤點發現跟 2d（收藏與旅遊）情況一致——`commands.py`／`router.py` 全文搜尋「成果」「achievement」只命中 FR-50 心情個人成就提示（`pending_mood_achievement`，2c 已完工的獨立功能，跟成果展示無關），Telegram 端完全沒有舊 `state.flow` 可遷移，是全新流程。後端／Mobile Service／API 已完整：`AppLifeExplorationService`（`list_achievements`／`create_achievement`／`respond_candidate`／`delete_achievement`／`restore_achievement`）與 Migration `0076`＋`0079` 建立的 `user_achievements`／`achievement_candidates` 兩張表。

盤點過程中發現 SPEC.md 現有文字與實際候選機制有落差：FR-45 寫「達成時另以 Telegram 固定按鈕詢問是否加入成果展示」，FR-76 寫「並同步以 Telegram 固定訊息及『加入成果展示／略過』按鈕詢問」，兩者措辭都暗示「候選產生的當下」要主動推播；但 `_refresh_candidates()` 實際只在呼叫 `list_achievements()`（即使用者開啟成果展示清單）時才重新掃描，是「被動」機制，且六種候選類型中只有體重、運動兩種目前在達標當下有現成觸發點（體重在 `body.py` 記錄體重當下，運動借用 `/healthz` 排程），考試、探索、行程、待辦四種完全沒有觸發點。若要做到「當下推播」需同時異動 `body.py`／考試成績登錄／`trips.py`／探索紀錄建立點／`todo.py` 等多個模組，風險特性與範圍已超出「成果展示」單一模組。

Robin 對此提出兩項決策：①推播機制維持被動掃描（使用者開啟成果展示清單時系統才重新掃描候選並列出，不在候選產生當下主動推播），SPEC.md FR-45／FR-76 文字同步修正為符合此機制的措辭；②Telegram 端刪除採直接執行，不提供二次確認與 5 秒復原（跟 Mobile App 既有的二次確認＋5 秒復原不同），因為 Telegram 對話介面沒有「按鈕自動失效」的視覺機制，若要做到「5 秒可復原」只能靠伺服器記錄時間戳事後比對，體驗陽春且徒增複雜度，不如直接刪除來得單純。

**設計內容**：
①**新檔 `src/bot/achievements.py`**：直接呼叫既有 `AppLifeExplorationService`（不重寫驗證邏輯，符合 FR-6h）。子選單：「📋 查看成果」／「➕ 新增成果」。查看成果先列待確認候選（附「✅ 加入／⏭ 略過」按鈕，對應 `respond_candidate`），再列已建立成果卡片（附「🗑 刪除」按鈕，按下直接呼叫 `delete_achievement()`，無確認流程）；新增成果走多步驟輸入：類別（七選一：體態／考試／運動／探索／旅遊／待辦／其他）→名稱→完成日期→說明（可略過）→照片網址（可略過，Telegram 端不做圖片上傳轉存）→摘要＋確認／取消。
②**`menu.py`**：`achievements` 從 `_NOT_YET_IMPLEMENTED_KEYS` 移除；子選單由 `achievements.start_achievements_menu()` 直接組出 Inline Keyboard，比照 `collections` 的單層選單做法。
③**`router.py`**：`handle_callback_query()` 新增 `menu:achievements`、`achievements:<action>`（`list`／`add`／`delete:<id>`／`candidate_accept:<id>`／`candidate_reject:<id>`／`confirm_save`）前綴分派；`_dispatch_active_flow()` 新增 `achievement`（多步驟輸入）一個 flow 分支，不需要刪除確認 flow（刪除直接執行）。
④**範圍排除**：FR-45／FR-76 描述的「候選產生當下主動推播」不在本批（維持被動掃描，見上述決策①）；成果照片上傳（僅支援貼網址）；`is_pinned`／`is_hidden` 欄位（Mobile 端目前也未使用）。

**理由**：後端與 Mobile 已經把驗證邏輯與資料模型定案，Telegram 端重寫一遍會違反 FR-6h 兩端一致的要求；被動掃描維持現況是因為「當下推播」牽涉多模組且範圍/風險與本批「成果展示選單」性質不同，比照 2d 排除 FR-75 的判斷邏輯；Telegram 刪除不做復原是因為對話介面沒有真正的「按鈕失效」機制，土法煉鋼做出來的體驗也不完整，不如維持簡單直接。

**後果**：2e 開工後，`router.py`／`menu.py` 均會異動，新增 `src/bot/achievements.py`；`tests/bot/test_achievements.py` 新增，`tests/bot/test_menu.py` 補一項斷言。`docs/specs/SPEC.md` FR-45／FR-76 條文同步修正措辭（不是需求內容變更，只是把文字對齊被動掃描的實際機制）。

**2026-08-16 開工完成**：實作按設計內容①～③完成（④範圍排除確認未觸碰）。新增 `tests/bot/test_achievements.py`（10 項），用獨立 `FakeDatabase`（服務層驗證與候選掃描邏輯已在 `tests/services/test_app_life_exploration.py` 覆蓋，這裡只測 Telegram 對話流程），更新 `tests/bot/test_menu.py` 一項斷言。比照 2d，本批 Claude 沙箱在還原 `src/bot/achievements.py`／`src/bot/menu.py`／`src/services/app_life_exploration.py`／`app_important_days.py`／`geocoding.py` 及 `submodules/cloudsql`／`submodules/retry` 最小依賴環境後，執行 `tests/bot/test_achievements.py`＋`tests/bot/test_menu.py` 共 19 項全數通過；`router.py` 因需要完整還原本專案（`google-genai`／`groq`／Google Drive／Telegram 等 submodules）的匯入依賴鏈，沙箱未還原完整依賴，程式碼已寫入但未在沙箱執行，也**沒有擴充 `tests/bot/conftest.py`／`tests/bot/test_router.py` 整合測試**，記錄於此供 Robin 決定是否要求補齊。**文件同步檢查**：`docs/specs/SPEC.md` 已修正 FR-45、FR-76 條文措辭（新增本 ADR 條目連結），FR-76a 不動；`docs/reference/api_schema.md`／`db_schema.md` 確認不需更新（沒有新增對外 HTTP 路由，`callback_data` 是 Telegram 內部分派字串；沒有新增或異動資料表／Migration，全部沿用既有的 `user_achievements`／`achievement_candidates`）；`docs/specs/DRAFT.md` 無相關項目需要移動。`docs/specs/PROGRESS.md` 已同步。

**2026-08-16 Robin 本機驗證**：執行 `pytest tests/bot/test_achievements.py tests/bot/test_menu.py -v` 19 項全過；完整 `pytest tests/ -q` 回報 4 項失敗，其中 3 項是既有 `test_toeic.py` 因本機未裝 `ffmpeg` 的環境問題（與本批無關，歷次批次已知），1 項是 `tests/bot/test_router.py::test_important_days_menu_key_not_in_not_yet_implemented_set`——本批把 `achievements` 移出 `menu.py` 的開發中名單時，這條舊斷言仍把 `achievements` 列在「應維持開發中」的清單裡，屬於 2d 曾發生過的同類迴歸（比照當時做法直接修正斷言，把 `achievements` 從「應維持開發中」移到「應移出名單」）。修正後 Robin 未再重新執行全套，尚待下次驗證確認 1795＋1 項全過。尚待 Robin 完成 commit／push 與 Telegram 實機驗收。

### 2026-08-16 補充決策：Phase 6 第二批 2f（待辦事項）實作計畫

**狀態**：accepted（已開工完成，見下方「開工完成」補述）

**背景**：依 2b 起子批次順序，2f 從「待辦事項」開始。盤點 `commands.py`／`router.py`／`todo.py` 既有邏輯：這是目前唯一還在用「舊版三輪反問」的模組（`pending_todo_confirm`／`pending_todo_time`／`pending_todo_reminder`／`pending_todo_calendar_sync`），沒有 2a 之後建立的按鈕基礎設施；`todo.py`（純邏輯）與資料表（migration `0013`／`0016`／`0031`）已完整，2f 不用動。跟 2b～2e 不同的是，待辦事項新增有一個既有的「自然語言偵測」入口（`chat.py` 主動偵測「什麼時候要做什麼事」並反問，FR-31、FR-56e），不是單純的舊文字觸發詞，Robin 明確決定保留（AskUserQuestion 確認），另外在選單加一顆「➕ 新增」按鈕，兩個入口共用同一套狀態機。

**設計內容**：
①**兩個新增入口共用「時間→提醒→行事曆同步→摘要確認」狀態機**：自然語言偵測（`pending_todo_confirm`，維持不變）與選單按鈕（`todo:add` → `pending_todo_new_content`，略過「要不要記錄」這輪反問，先問「要記什麼事」）都收斂到 `pending_todo_time`。
②**新增摘要→二次確認關卡**：`pending_todo_calendar_sync` 這一步不再直接寫入 `todos`，改成組出摘要文字＋「✅ 確認送出／❌ 取消」按鈕（`pending_todo_confirm_save`），按確認才呼叫 `todo.create_todo()`（含 Calendar 事件建立）；打字比照 2b `important_days.handle_delete_confirm_text()` 的保守做法，直接取消並導回主選單。
③**查詢清單改按鈕**：`start_todo_list()` 每筆附「✅ 完成」「🚫 取消」按鈕（`todo:complete:<id>`／`todo:cancel:<id>`），取代「輸入編號→LLM 判斷完成或取消」兩輪自由文字，移除 `_TODO_ACTION_CLASSIFY_PROMPT`；重新查一次 `user_id` 比對（FR-6c），比照 2b `important_days.handle_delete()`。
④**`menu.py`**：`todo` 從 `_NOT_YET_IMPLEMENTED_KEYS` 移除；子選單（查看清單／新增）由 `commands.start_todo_menu()` 直接組出 Inline Keyboard，比照 `important_days` 的單層選單做法。
⑤**`router.py`**：`handle_callback_query()` 新增 `menu:todo`、`todo:<action>`（`list`／`add`／`complete:<id>`／`cancel:<id>`／`confirm_save`）前綴分派，另外補上 `calendar_client` 參數（`webhook.py` 呼叫端同步補上 `_build_calendar_client()`，先前 callback_query 分支沒有這個參數，2f 是第一個需要在按鈕流程建立 Calendar 事件的批次）；`_dispatch_active_flow()` 新增 `pending_todo_new_content`（新增內容反問）與 `pending_todo_confirm_save`（摘要確認的文字保護網）兩個 flow 分支，移除 `pending_todo_list_action`／`pending_todo_action_confirm`。
⑥**移除**：`/my_todos`、「我的待辦事項」文字觸發詞（`_MY_TODOS_TRIGGERS`）不提供相容期，比照 2c／2d 決策。

**理由**：自然語言偵測入口是 FR-31／FR-56e 既有規格訂下的對話智慧功能，不是單純的相容性觸發詞，跟 2c／2d「全部改選單、移除舊觸發詞」的判準不同，Robin 明確選擇保留並讓兩個入口共用同一套狀態機，避免維護兩份重複邏輯；摘要→二次確認比照 2b～2e 一貫結構，讓待辦事項新增流程跟其餘模組體驗一致；查詢清單改按鈕、重新驗證 `user_id` 比照 2b 既有做法，理由不再重複。

**後果**：2f 開工後，`menu.py`／`commands.py`／`router.py`／`webhook.py` 均會異動（`webhook.py` 是本批唯一異動到既有其他批次沒碰過的檔案，原因見⑤）；`tests/bot/test_commands.py`／`tests/bot/test_router.py`／`tests/bot/test_menu.py` 同步改寫。舊版 `pending_todo_list_action`／`pending_todo_action_confirm` 這兩個 flow 與 `_TODO_ACTION_CLASSIFY_PROMPT`／`handle_todo_list_action_step`／`handle_todo_action_confirm_step` 一併移除。

**2026-08-16 開工完成**：實作按設計內容①～⑥完成。改寫 `tests/bot/test_commands.py` 待辦事項區塊（新增選單/按鈕相關測試，移除舊版編號輸入＋LLM 分類測試）、`tests/bot/test_router.py`（改寫自然語言全流程測試收尾為按鈕確認、新增按鈕新增/清單按鈕/偽造 callback 測試，移除舊版 `/my_todos` 編號輸入測試）、`tests/bot/test_menu.py` 一項斷言。**比照 2d／2e，本批 Claude 沙箱未執行 `pytest`**（`commands.py` 頂層匯入專案內近 20 個 `src/bot/*` 模組與 `submodules/*`，沙箱未還原完整依賴鏈，只驗證了 `ast.parse` 語法正確與人工比對既有 2b～2e 慣例），**也未擴充 `tests/bot/conftest.py`**（既有 `FakeCloudSQLClient` 的 `todos` 表結構已足夠支撐新測試，不需要異動）。**文件同步檢查**：`docs/specs/SPEC.md` 不動（FR-31／FR-31a／FR-31b／FR-32／FR-56e／FR-66a 為既有已定案規格，本批純實作，未變更需求或產品行為）；`docs/reference/api_schema.md`／`db_schema.md` 確認不需更新（沒有新增對外 HTTP 路由，`callback_data` 是 Telegram 內部分派字串；沒有新增或異動資料表／Migration，全部沿用既有的 `todos` 表）；`docs/specs/DRAFT.md` 無相關項目需要移動。`docs/specs/PROGRESS.md` 已同步。

**2026-08-16 Robin 本機驗證與實機驗收**：本機執行完整 `python3 -m pytest tests/ -q` 首輪回報 4 項失敗，3 項為既有 `test_toeic.py` `ffmpeg` 環境問題（與本批無關），1 項是 `tests/bot/test_webhook.py::test_webhook_routes_callback_query_and_answers_plus_sends_reply`——本批 `handle_callback_query()` 新增 `calendar_client` 參數、`webhook.py` 呼叫端同步補上注入後，這條舊斷言沒有更新期望的呼叫參數，屬於本批直接造成的迴歸，已修正斷言補上 `calendar_client=None`。修正後重跑全套 1806 passed／3 failed（僅剩既有 `ffmpeg` 環境問題）。commit `eabed3b`（10 files changed, 540 insertions/269 deletions），08/16 Robin 已推版並完成部署，Telegram 實機驗收：選單「➕ 新增」略過確認反問直接問內容、自然語言入口維持原行為、時間→提醒→行事曆同步→摘要確認按鈕全程正常、清單按鈕標記完成/取消正常、`/my_todos`／「我的待辦事項」舊指令已確認失效，皆無問題。

### 2026-08-16 補充決策：Phase 6 第二批 2g（日常紀錄－飲食）＋全站語音確認機制實作計畫

**狀態**：accepted（已開工，程式碼完成，見下方「開工進度」補述；**尚未測試、尚未 commit**）

**背景**：依 2b 起子批次順序，2g 從「日常紀錄－飲食」開始。盤點 `commands.py`／`router.py`／`body.py` 既有邏輯：飲食（含飲水）流程還是 Phase 6 選單化之前的舊架構——純文字觸發詞 `/log_diet`／`/backfill_diet`／`/my_diet_logs`，清單操作靠「輸入編號→自由文字選更新/刪除→LLM 分類」，沒有摘要→二次確認關卡；`diet_logs` 資料表（migration `0026`＋`0078`）已支援 `nutrition_source`（`ai`／`manual`）欄位，不需要新 migration。

Robin 在討論過程中提出三項比照 Mobile App 的對齊決策，逐一討論後定案：
①**新增流程**：先問「要不要記飲水」，答完再問「要不要記食物」，兩者合併成一次摘要一次確認送出（取代原本「先選飲食或飲水二選一」的舊設計）。
②**每日筆數**：飲食（`food`）、飲水（`water`）比照 Mobile App 的 single-daily 設計，同一天各自只能有一筆（Mobile 首頁卡片只抓當天最新一筆、`app_records.py` 的 `_SINGLE_DAILY_KINDS` 也會擋下 Mobile 端當天第二次新增），若不對齊 Telegram 一天多筆會讓 Mobile 首頁卡片文案失真且 Mobile 新增會被誤擋；Telegram 端已有紀錄時新增流程導向查看清單的編輯功能，不再讓使用者硬記第二筆。
③**輸入方式與營養素來源**：食物內容支援文字／照片兩種輸入方式（照片複用 Mobile App 既有的 `src/services/app_diet_photo.py` 辨識邏輯，不重寫），算完營養素後可選擇沿用 AI 估算或自己填寫（`nutrition_source`），比照 Mobile App `app_records.py` 現有的 `nutrition_source` 設計。

Robin 追加要求「語音辨識結果可能跟使用者實際講的內容有落差，Telegram 所有套用到語音的功能都要有『轉文字後先貼出來確認』的流程」，範圍明確要求是全站（不限 2g 飲食），因為既有語音架構 `handle_voice_message()` 是全域單一入口，涵蓋待辦、心情、運動、記帳、證照、求職、收藏旅遊與自由聊天等全部功能，決策與設計見 `docs/ADR/discuss/voice-safety.md` 2026-08-16「全站語音轉文字確認機制」條目，這裡不重複記錄，只記錄與 2g 合併開工的事實。

**設計內容**：
①**`commands.py` 飲食（含飲水）區塊全面改寫**：`start_diet_menu()` 組「➕ 新增／🕐 補記／📋 查看清單／🔙 返回」子選單；`_start_diet_new_for_date()` 依指定日期（今天或補記日期）查詢食物／飲水各自是否已存在，決定要問哪些題目（兩者都有時直接導向編輯，見決策②）；新增流程狀態機依序為 `pending_diet_water_choice` → `pending_diet_water_amount` → `pending_diet_food_choice` → `pending_diet_food_input_mode`（文字走 `pending_diet_description`，照片走 `pending_diet_photo` → `pending_diet_photo_confirm`）→ `pending_diet_nutrition_source`（AI 直接估算，人工走 `pending_diet_manual_macros`）→ `handle_diet_build_summary()` 組合摘要 → `pending_diet_confirm` 二次確認關卡才真的寫入（`handle_diet_confirm_save()`）。
②**編輯**：`start_diet_edit()` 依既有紀錄的 `entry_type` 直接跳進對應子流程（不重問「要不要記另一項」），沿用「刪除舊列＋新增」的既有更新作法。
③**`body.py`**：`create_diet_log()` 新增 `nutrition_source` 參數；`format_diet_macro_note()` 依來源分「AI 估算附誤差聲明」／「使用者自己填寫」兩種文案；移除已無用的 `format_diet_entry_type_prompt()`／`resolve_diet_entry_type()`／`DIET_ENTRY_TYPES` 等舊版「二選一」設計的死碼。
④**`menu.py`**：`diet` 從 `_DAILY_LOG_NOT_YET_IMPLEMENTED_KEYS` 移除。
⑤**`router.py`**：`handle_callback_query()` 新增 `diet:<action>` 前綴分派（`new`／`backfill`／`list`／`edit:<id>`／`delete:<id>`／`confirm_delete:<id>`／`water_yes`／`water_no`／`food_yes`／`food_no`／`food_text`／`food_photo`／`nutrition_ai`／`nutrition_manual`／`confirm_save`）；`handle_photo_message()` 新增例外分支——使用者卡在 `pending_diet_photo` 時，照片要走 `commands.handle_diet_photo_message()` 複用飲食辨識邏輯，不落入既有一般圖片分析（FR-17）；`_dispatch_active_flow()` 新增對應 pending flow 文字分支；移除 `/log_diet`／`/backfill_diet`／`/my_diet_logs` 舊觸發詞（不提供相容期，比照 2c／2f）。
⑥**全站語音確認機制**（與 2g 合併開工，設計詳見 `voice-safety.md`）：`handle_voice_message()` 轉錄成功後改成先貼出轉錄文字＋確認按鈕（`pending_voice_confirm`），使用者按「✅ 正確，繼續」（`voice_confirm:accept`）或直接打字修正才接回原本卡在的流程；`handle_callback_query()`／`webhook.py` 的 callback_query 分支同步補齊 LLM／Telegram／GDrive Client 注入。

**理由**：飲食輸入方式與營養素來源選擇比照 Mobile App 既有設計是為了兩端使用者體驗一致，也直接複用已驗證過的 `app_diet_photo.py` 辨識邏輯，避免重寫一套風險更高的照片辨識流程（違反 FR-6h 精神）；single-daily 規則對齊 Mobile 是為了避免跨平台資料顯示與新增行為互相打架，這點原本 Telegram 端傾向維持「一天多筆」（更貼近使用者隨手記錄多餐的直覺），但 Robin 在確認 Mobile 端首頁卡片只抓最新一筆、新增會被 `_SINGLE_DAILY_KINDS` 擋下之後，改為對齊 Mobile；語音確認機制全站化是因為 `handle_voice_message()` 本來就是單一攔截點，比起要求使用者自行分辨哪些功能有這層保護、哪些沒有，全站統一行為更一致也更好維護。

**後果**：2g 開工後，`menu.py`／`commands.py`／`body.py`／`router.py`／`webhook.py` 均會異動；`tests/bot/test_commands.py`（飲食區塊全面改寫）／`tests/bot/test_router.py`（新增 `diet:*` 整合測試＋語音確認相關測試）／`tests/bot/test_menu.py`（`diet` 移出開發中名單斷言）／`tests/bot/test_voice.py`／`tests/bot/test_webhook.py`（語音/callback_query 分支回傳值與 Client 注入異動）皆需要同步改寫，範圍明顯大於 2c～2f 任一批（兩個架構層級改動疊加）。

**2026-08-16 開工進度（程式碼完成，尚未測試/未 commit）**：實作按設計內容①～⑥完成，`ast.parse` 語法驗證通過，人工比對既有 2c／2f 慣例確認 flow 命名、按鈕式二次確認、`callback_data` 前綴分派、「不提供舊指令相容期」等既定模式一致。**這批 Claude 沙箱完全沒有執行 `pytest`**——跟 2d／2e／2f「依賴鏈過深」的情況更進一步：本機 VM（`device_bash`）本身沒有網路，裝不了任何套件；嘗試把整個 repo 打包搬進雲端沙箱執行也因為 `tests/`／`submodules/` 依賴鏈規模（142 個 Python 檔案）風險過高而作罷，比照既有慣例改為只做語法驗證＋人工比對。**既有測試尚未改寫**：`tests/bot/test_router.py`／`test_voice.py`／`test_webhook.py`／`test_commands.py`／`test_menu.py` 都還沒動，預期既有語音相關測試斷言（例如「轉錄後直接回覆 XXX」）會因為新增的 `pending_voice_confirm` 確認關卡而全部失敗，飲食相關既有測試也會因為函式簽名／flow 名稱全面改寫而失敗，需要 Robin 本機跑一次 `python3 -m pytest tests/ -q` 把完整失敗清單回報回來，Claude 才能針對性修正測試、確認沒有遺漏的邊界情況，之後才能進到 commit 步驟。

## 2026-08-17 日常紀錄－體態（Phase 6 第二批 2h）前置討論：範圍拆分與三批決策

**狀態**：pending（本篇記錄拆批決策與已定案細節，尚未開工，各批仍需個別提出 SDD 實作計畫並等待確認）

**背景**：規劃「日常紀錄－體態」（2h）時發現目標設定功能（`/set_body_goal`，體重/運動/飲食共用）在 2c／2g 都被漏掉，補回時進一步發現運動紀錄模組需要改版，且使用者提出六個模組（飲食/體態/運動/記帳/考試/收藏清單）都要有「設定目標」，範圍已超出單一批次，經討論拆成三批。

**拆批與順序（已定案）**：
1. 日常紀錄－體態（2h）：身高/腰圍/體重紀錄選單化＋範圍修正＋「我的體態紀錄」正名擴充＋體重目標按鈕（先用既有結構化欄位，不等 LLM 輔助解析）
2. 運動紀錄改版（Mobile App＋Telegram 同步）
3. 六模組目標泛化（飲食/體態/運動/記帳/考試/收藏清單，方案A：結構化為主、LLM 輔助解析）

理由：體態批次風險最低、可獨立驗收；運動改版牽動表單欄位，須在目標泛化之前定型，避免目標欄位設計要跟著表單改版重做。

**體態管理範圍（批次1，2h）已定案細節**：
- 身高 140～200 公分、腰圍 50～150 公分、體重 40～150 公斤，超出範圍原地反問並明講區間與單位
- 「我的體態紀錄」（原「我的體重紀錄」正名）：顯示身高／體重／腰圍／BMI 四項；缺紀錄顯示「尚無紀錄」；體重抓最新一筆（不限今天）；BMI 缺身高或體重時顯示「無法計算」
- 子選單單層：設定身高／設定腰圍／記錄體重／補記體重／我的體態紀錄／🎯 目標／🔙 返回
- 目標設定/查看/取消（`start_body_goal`／`start_body_goal_list`）分拆到體重/運動/飲食三個子選單各自掛「🎯 目標」按鈕，不再需要「先選類型」步驟，沿用既有 `pending_goal_deadline`／`pending_goal_calendar_sync` 共用邏輯
- 摘要→二次確認比照運動/飲食既有模式

**運動紀錄改版（批次2）已定案細節**（Mobile App 與 Telegram 同步修正，取代現行「時間／熱量」雙頁籤設計，需同步修正 FR-47）：
- 類別選「其他」時新增全域類別（不需 Owner 審核，重複名稱以同義詞合併），新增一張類別表，現有固定類別（跑步/重訓/游泳等）一併搬進新表
- 移除「輸入方式」頁籤，改成單一表單：持續時間（分鐘，必填）／心率（bpm，選填）／補充內容（選填，placeholder「請描述詳細內容...」）
- 刪除「重訓強度與組數」特殊分支，強度組數改由使用者寫進「補充內容」自由文字，AI 估算消耗熱量時一併參考「補充內容」
- 下方「是否交由 AI 計算消耗熱量？」是／否；選「否，人工輸入」時顯示「消耗熱量（大卡）」輸入框，placeholder「請輸入數字」，沿用既有 `1～5,000` 大卡範圍限制
- 舊運動紀錄資料直接刪除，不做欄位相容回填，由新版重新開始累積

**六模組目標泛化（批次3）已定案方向**：採方案A「結構化為主、LLM 輔助解析」——使用者輸入自由文字目標，LLM 嘗試抽取目標值／單位／期限等結構化欄位；能抽出結構化欄位的模組維持自動達成判斷與通知，抽不出來的欄位/模組退化成純文字目標、只能手動標記完成（比照現有飲食目標的既定設計）。適用模組：飲食、體態、運動、記帳、考試、收藏清單。欄位設計與各模組達成判斷規則留待該批次個別提出 SDD 計畫時定案。


## 2026-08-17 補充：目標編輯/多目標並存（批次1）與🎯目標追蹤新選單（批次3）

**狀態**：superseded——批次1部分已被下方「日常紀錄－體態（Phase 6 第二批 2h）實作完成」
取代為 accepted；批次3部分已被下方「批次3 開工前 SDD 計畫確認」與「批次3：六模組目標泛化＋
🎯 目標追蹤新選單 實作完成」取代為 accepted

**批次1（體態）範圍追加**：
- 目標清單改支援「編輯」（重新走一次目標值/期限輸入，帶出舊值）＋「刪除」（沿用既有二次確認），取代原本「這版不支援修改目標內容，要調整就取消重設」的舊限制
- 確認允許同一使用者、同一模組同時存在多筆進行中目標（`body_goals` 無 unique 限制、`check_weight_goal_achieved()` 已用迴圈掃全部 active 目標，資料層不需改，只是選單清單/按鈕要能列出多筆並各自操作）
- 體態/運動/飲食子選單「🎯 目標」按鈕點進去改成「➕ 新增／📋 查看清單」兩層，查看清單比照運動/飲食既有清單模式改按鈕式編輯/刪除

**批次3（六模組目標泛化）新增「🎯 目標追蹤」主選單**：
- `menu.py` `MAIN_MENU_ITEMS` 新增「🎯 目標追蹤」項目
- 點擊後列出已支援目標功能的模組按鈕（例如「飲食」「體態」，隨批次3各模組陸續支援目標而增加）
- 選模組後列出該模組未過期（active 且未超過期限，或無期限）的目標清單供選擇；沒有目標時顯示「查無資料」
- 選一個目標後顯示該目標的最新快取摘要（依「過去一個月」「過去一週」紀錄生成建議與方向、提及距離截止日還有多久、加油打氣文字），**沒有設定期限的目標不顯示「距離截止日」這段**
- 摘要為每日排程（**統一凌晨 01:00** 跑）產生的快取內容，Telegram 端純顯示最新一份，不即時生成、不可操作，下方只有「🔙 返回主頁面」按鈕
- 需新增快取摘要表（例如 `goal_summaries`）存每個目標最新一份 AI 生成內容，及對應每日排程任務

## 2026-08-17 日常紀錄－體態（Phase 6 第二批 2h）實作完成

**狀態**：accepted（批次1／2h 範圍，取代上方兩篇「日常紀錄－體態（Phase 6 第二批 2h）前置討論」
「補充：目標編輯/多目標並存與🎯目標追蹤新選單」pending 段落中屬於批次1的部分；FR-45a／批次2／
批次3 相關段落仍為 pending，維持原狀）

**背景**：批次1「日常紀錄－體態」正式開工前，先與 Robin 逐項確認實作計畫（含兩個待確認情境：
運動/飲食「🎯 目標」按鈕要統一走 `body:goal:*` 共用入口還是各自前綴、目標編輯要不要對飲食目標
特殊處理只改期限不重打敘述），Robin 選擇「方案B：統一走 `body:goal:*`」與「方案A：三種類型編輯
介面完全對稱，都重新走一次目標值/期限輸入」兩個推薦方案，並額外提醒語音+確認機制也要一併涵蓋。

**設計內容**：
①**`src/bot/body.py`**：合理範圍常數收斂為身高 140～200 公分、腰圍 50～150 公分、體重新增上限
150 公斤（`_MAX_HEIGHT_CM`／`_MIN_WAIST_CM`／`_MAX_WAIST_CM`／`_MAX_WEIGHT_KG`）；新增
`height_range_text()`／`waist_range_text()`／`weight_range_text()` 動態組出範圍提示文字，避免
文案與常數各自維護；新增 `get_body_summary()`／`format_body_summary()` 供「我的體態紀錄」一次
組出身高／最新體重／腰圍／BMI 四項；新增 `update_goal()`／`get_goal()` 供目標「✏️ 編輯」使用。
②**`src/bot/commands.py`**：刪除六個舊指令函式（`start_set_height`／`start_set_waist`／
`start_weight_log`／`start_weight_backfill`／`start_weight_list`／`start_body_goal` 及對應舊
`handle_*_step`）；新增 `start_body_menu()` 組 7 顆按鈕子選單；身高/腰圍/體重三個子功能全面改
「問值 → 摘要＋確認送出/取消按鈕（`pending_body_*_confirm`）→ 確認才寫入」，體重紀錄清單改
`handle_body_weight_list()` 按鈕式編輯/刪除；腰圍「順便問一次」（`pending_body_waist_offer`）
維持原本低摩擦、不用摘要確認的設計，比照舊版。目標子流程全面重寫成 `body:goal:*` 共用入口：
`start_body_goal_menu(goal_type, source)` 組「➕新增／📋查看清單」兩層，`goal_type`（預設值，
`None` 代表不限定）與 `source`（決定「返回」按鈕導回哪個子選單）直接編碼在 `callback_data`
裡，不额外查狀態；`_start_goal_value_question()` 統一處理新增與編輯（`goal_id` 是否為 `None`
區分），編輯時刻意跳過 Calendar 同步問句、沿用原本 `sync_to_calendar`／
`google_calendar_event_id`（已知的刻意簡化，避免這批另外重寫「編輯時改同步設定」邏輯）；新增
`_build_goal_confirm_summary()` 統一組摘要＋確認按鈕（`pending_goal_confirm`，FINAL）。
③**`src/bot/menu.py`**：`body` 從 `_DAILY_LOG_NOT_YET_IMPLEMENTED_KEYS` 移除。
④**`src/bot/router.py`**：新增 `body:*` 分派區塊與 `_dispatch_body_goal_callback()` 輔助函式
統一處理 `body:goal:*`；`exercise:`／`diet:` 分派區塊各補 `action == "goal"` 導到
`start_body_goal_menu()` 並預設對應 `goal_type`；`daily_log:body` 導到 `start_body_menu()`；
`_FINAL_CONFIRM_FLOWS` 新增 `pending_body_height_confirm`／`pending_body_waist_confirm`／
`pending_body_weight_confirm`／`body_weight_delete_confirm`／`pending_goal_confirm`／
`goal_delete_confirm` 六個新的摘要→二次確認 flow（語音只能貼出轉錄文字讓使用者確認，不能
直接觸發這幾個最終執行狀態，理由同既有運動/飲食摘要確認關卡）；移除六個舊指令觸發詞常數
與 `_dispatch_active_flow()` 對應的舊 flow 判斷式。
⑤**`webhook.py`**：檢查後確認沒有殘留舊指令觸發詞判斷，無需異動。

**理由**：`body:goal:*` 統一入口避免 `router.py`／`commands.py` 為運動/飲食/體態三個入口各寫一份
重複的目標 CRUD 邏輯，且跟批次3「六模組目標泛化」的擴充方向一致（之後新增模組只是多一種
`goal_type` 預設值）；目標編輯採「三種類型介面完全對稱、都重新走一次輸入」是刻意不做「只改
一部分」的特例，理由是批次1範圍應聚焦體態模組本身，介面體驗細緻優化留給批次3所有模組一起
統一處理，避免現在做局部特例、之後泛化時還要拆掉重寫。

**執行結果（2026-08-17，程式碼完成＋測試綠燈，尚未 commit）**：因為 Cowork 沙箱本機
（`device_bash`）連不到網路、裝不了 `pytest`／`ruff`（見 `docs/ADR/debug/robinson.md`
既有「Sandbox network limits」記錄），這次改用「把整包 repo 打包 tar 進雲端沙箱、在雲端
裝好完整依賴鏈跑滿整套測試、通過後再把最終檔案寫回本機」的流程，不是只做語法驗證。完整
`python3 -m pytest -q`：**1842 個測試全過**（原本 1809 個 baseline 全過，新增/改寫 33 個
與體態相關的測試案例）；`ruff check .` 全過。異動檔案：`src/bot/body.py`、
`src/bot/commands.py`、`src/bot/router.py`、`src/bot/menu.py`、
`tests/bot/test_body.py`、`tests/bot/test_body_commands.py`（大幅重寫）、
`tests/bot/test_body_router.py`（大幅重寫）、`tests/bot/test_menu.py`、
`tests/bot/test_router.py`、`docs/specs/SPEC.md`、`docs/specs/PROGRESS.md`。

**已知的刻意簡化（未來若要調整需另外討論）**：
- 目標編輯不支援「只改期限」，一律重新走完整輸入（見上方理由）
- 目標編輯完全不碰 Calendar 同步設定，沿用建立當下的選擇
- 目標刪除確認取消時導回的清單固定不篩選類型（`body:goal:list:-:<source>`），不記得原本篩選
  的 `goal_type`，屬於次要 UX 簡化，不影響功能正確性

## 2026-08-17 運動紀錄改版（批次2）實作完成

**狀態**：accepted（取代上方「運動紀錄改版（批次2）已定案細節」段落 pending 狀態；批次3
六模組目標泛化仍為 pending，維持原狀）

**背景**：批次2「運動紀錄改版」依 2026-08-17 前置討論定案細節開工，實作前另外提出一份完整
SDD 計畫給 Robin 確認（同義詞合併機制、類別是否全域共用、Telegram 選填欄位跳過方式三項待
確認），Robin 選擇「正規化比對＋LLM 語意判斷兩段式」「全域共用」「文字 skip 或按鈕⏭跳過
皆可」三個推薦方案。

**設計內容**：
①**資料庫**（`src/migrations/0084_redesign_exercise_categories.sql`）：新增全域共用的
`exercise_categories` 表（`id`／`name`／`normalized_name` UNIQUE／`created_at`），種子既有
7 個固定類別；`TRUNCATE exercise_logs` 後改結構——新增 `category_id`（FK，NOT NULL）／
`note`（取代 `training_details`），`duration_minutes` 恢復 `NOT NULL`，移除 `input_mode`／
`training_details` 欄位與對應 CHECK，`calorie_source` 保留但語意單純化為「ai／manual」二選一。
②**`src/bot/body.py`**：新增 `list_exercise_categories()`／`find_or_create_exercise_category()`
（兩段式同義詞合併：先 `normalized_name` 精確比對，沒命中才組既有類別清單請 LLM 判斷
是否為同義詞，仍沒命中或 LLM 失敗才新增一筆）；`estimate_exercise_calories()` 參數
`training_details` 改名 `note`，任何類別都會參考（不再限定重訓）；`create_exercise_log()`／
`update_exercise_log()` 改吃 `category_id`／`note`／`calorie_source` 等新欄位；
`format_exercise_log_list()` 統一格式，不再區分時間／熱量兩種顯示樣式。
③**`src/bot/commands.py`**：運動新增/補記/編輯流程全面重寫為「選類別（既有全域類別按鈕＋
➕其他）→時長（必填）→心率（選填，可輸入 skip 或按⏭跳過）→補充內容（選填，同樣可跳過）→
是否交由 AI 估算熱量（按鈕二選一，人工模式才問熱量數字）→摘要確認」；新增
`start_exercise_category_custom()`／`handle_exercise_category_custom_step()`（呼叫同義詞
合併）、`handle_exercise_skip_heart_rate()`／`handle_exercise_skip_note()`、
`handle_exercise_calorie_ai_choice()`／`handle_exercise_calorie_manual_choice()`等新函式；
移除 `handle_exercise_activity_step()`，`start_exercise_edit()` 改回從選類別開始（理由同
批次1「三種類型介面完全對稱、都重新走一次輸入」的簡化決策）。
④**`src/bot/router.py`**：`exercise:` callback 分派新增 `cat:<id>`／`cat:other`／
`skip:heart_rate`／`skip:note`／`calorie:ai`／`calorie:manual` 六組動作；文字 flow 分派
新增 `pending_exercise_category_custom`／`pending_exercise_note`／
`pending_exercise_calories_manual`，`pending_exercise_category`／
`pending_exercise_calorie_choice` 併入既有「只接受按鈕操作」的取消清單。
⑤**`src/services/app_records.py`**：`exercise` 驗證分支改吃 `category_id`（既有類別）或
`custom_category`（新增，走同義詞合併）＋ `use_ai_calorie` 布林值；移除寫死的
`_EXERCISE_CATEGORIES` 集合；`_fingerprint()` 重複偵測改用 `category_id`／`note`／
`calorie_source` 等新欄位。
⑥**`src/api/app_analytics.py`**：新增 `GET /api/app/exercise-categories`（`require_access_token`）
回傳全域類別清單。
⑦**Mobile App**（`mobile/src/components/RecordModal.tsx`、
`mobile/src/services/analyticsApi.ts`）：移除寫死的 `EXERCISE` 類別陣列、`exerciseInputMode`
雙頁籤與 `trainingDetails` 重訓特殊分支；類別改用既有 `SearchableSelect` 元件（跟 FR-73
收藏清單國家/城市選單同一套）動態載入 `/api/app/exercise-categories`；表單改成持續時間
（必填）／心率（選填）／補充內容（選填）＋「是否交由 AI 計算消耗熱量？」開關，關閉時顯示
熱量輸入框（沿用 1～5,000 大卡限制）。

**理由**：`activity` 欄位保留為 denormalized 快照（寫入當下複製自
`exercise_categories.name`），避免 `app_analytics.py` 既有 `STRING_AGG(DISTINCT activity, ...)`
查詢與 Telegram/Mobile 清單顯示都要多一層 JOIN；`category_id` 才是類別管理與同義詞合併的
權威來源。同義詞合併採兩段式而非單純字串比對，是因為使用者輸入「重量訓練」「重訓」這類同義詞
很常見，純字串比對會產生大量重複類別；LLM 失敗一律降級為新增（不擋下紀錄流程），比照既有
`estimate_exercise_calories()` 的容錯風格。

**執行結果（2026-08-17，程式碼完成＋測試綠燈，尚未 commit）**：沿用批次1同樣的「整包 repo
打包 tar 進雲端沙箱、裝好完整依賴鏈跑滿整套測試」流程（本機 `device_bash` 仍連不到網路，見
`docs/ADR/debug/robinson.md`「Sandbox network limits」）。完整 `python3 -m pytest -q`：
**1844 個測試全過**（原本 1842 個 baseline 全過，新增 2 個運動類別相關測試案例，改寫既有
運動相關測試約 15 個）；`ruff check .` 全過；Mobile 端額外執行 `npx tsc --noEmit` 通過型別
檢查（未執行前端 lint／單元測試，專案未設定對應 script）。異動檔案：
`src/bot/body.py`、`src/bot/commands.py`、`src/bot/router.py`、`src/api/app_analytics.py`、
`src/services/app_records.py`、`src/migrations/0084_redesign_exercise_categories.sql`、
`mobile/src/components/RecordModal.tsx`、`mobile/src/services/analyticsApi.ts`、
`tests/bot/conftest.py`、`tests/bot/test_body.py`、`tests/bot/test_body_commands.py`、
`tests/bot/test_body_router.py`、`tests/bot/test_router.py`、`tests/bot/test_friend_chat.py`、
`tests/services/test_app_records.py`、`docs/specs/SPEC.md`、`docs/specs/PROGRESS.md`、
`docs/reference/db_schema.md`、`docs/reference/api_schema.md`。

**已知的刻意簡化（未來若要調整需另外討論）**：
- 類別清單目前不做分頁／常用排序，全部列出按鈕；使用者變多、自訂類別暴增時另外討論
- `exercise_categories` 沒有「刪除／合併既有類別」的管理介面，這批不做
- 運動編輯改回從選類別開始重新走一次完整輸入，不支援只改單一欄位（理由同批次1同類決策）

## 2026-08-17 批次3 開工前 SDD 計畫確認

**狀態**：accepted（取代「補充：目標編輯/多目標並存與🎯目標追蹤新選單」段落中批次3部分的
pending 狀態）

**背景**：批次3「六模組目標泛化＋🎯 目標追蹤新選單」開工前，先提出一份完整 SDD 計畫給 Robin
確認，其中四個會改變產品行為的設計分岔點無法自行選擇：①目標資料表要不要完全泛化成一張表
②記帳模組的「目標」具體指什麼（目前只有月支出預算上限，不是目標）③收藏清單模組的「目標」
具體指什麼（目前只是清單項目，沒有目標概念）④考試模組（`certificate_goals`）要不要整合進
🎯目標追蹤新選單。

**決策**：
① 資料表策略：**新增通用 `module_goals` 表**（`module_key`: finance／collections），
`body_goals` 保留不動——避免動到已上線的體態/運動/飲食功能，之後若要六模組完全統一再另外討論
搬遷。
② 記帳目標定義：**儲蓄／淨結餘目標**（本月「收入－支出」達到某數值），跟既有「每月支出預算
上限」是兩個獨立概念，不互相取代。
③ 收藏清單目標定義：**清單完成度目標**（期限內完成 N 個收藏項目，用「標記已造訪」數量計算）。
④ 考試目標整合：**整合進🎯目標追蹤新選單，沿用既有 `certificate_goals` 資料**，不新建資料表。

**理由**：`module_goals` 新表比完全泛化風險低，體態/運動/飲食三個子功能已在批次1／批次2上線，
搬遷資料表牽動既有程式碼與資料，不符合批次3「聚焦六模組泛化本身」的範圍；記帳/收藏清單目標
定義由 Robin 直接選擇推薦方案，避免 Claude 自行猜測會改變產品行為的語意；考試模組沿用既有表
是因為 `certificate_goals` 結構（`target_date`／`target_score`）已經夠用，不需要重工。

**後果**：`module_goals` 與 `body_goals`／`certificate_goals` 三張來源表結構不同，
`goal_summaries.goal_source` 欄位負責標示來源，跨表查詢邏輯（`goal_summary_job.py`、
`commands.start_goal_tracking_module()`）需要依 `goal_source` 分流，比單一泛化表複雜，但換來
批次1／批次2功能不受影響的穩定性。

## 2026-08-17 批次3：六模組目標泛化＋🎯 目標追蹤新選單 實作完成

**狀態**：accepted（取代「補充：目標編輯/多目標並存與🎯目標追蹤新選單」段落中批次3部分的
pending 狀態，資料表策略等四項決策見上方「批次3 開工前 SDD 計畫確認」）；下方「已知的刻意簡化」
三點已於 2026-08-17「批次3補做：不得漏做的三項功能」全部補做完成，該三點標記 **superseded**，
不再是目前有效的限制，詳見該段落

**背景**：批次3依上方定案的 SDD 計畫開工，目標是讓記帳／收藏清單／考試三個模組補上「🎯 目標」
功能（體態/運動/飲食已在批次1完成），並新增「🎯 目標追蹤」主選單統一顯示六模組的每日快取摘要。

**設計內容**：
①**資料庫**：新增 3 支 migration——`0085_create_module_goals_table.sql`（記帳/收藏清單通用
目標表，`module_key` 區分，含 `important_day_id` 供重要日子同步）、
`0086_create_goal_summaries_table.sql`（🎯目標追蹤每日快取摘要表，`UNIQUE (goal_source,
goal_id, generated_on)` 供 UPSERT 去重）、`0087_add_target_unit_to_body_goals.sql`
（`body_goals` 補 `target_unit` 欄位給飲食目標用）。
②**`src/services/goal_parser.py`**（新檔）：方案A「LLM 輔助解析」，`parse_goal_input()`
依 `module_key`（finance／collections／diet）用不同 Prompt 請 LLM 抽出「數字|單位」，解析
失敗或格式不符一律降級為 `target_value=None`（純文字目標），比照 `body.py` 既有 LLM 容錯
風格。
③**`src/bot/goals.py`**（新檔）：`module_goals` 通用 CRUD（`create_goal()`／`update_goal()`／
`get_goal()`／`list_active_goals()`／`cancel_goal()`）；`check_finance_goal_achievement()`
用「目標建立日期之後的收入總額－支出總額 ≥ target_value」判斷（`baseline_value` 固定 0，
用「這段期間賺了多少」而非「目前淨結餘－基準淨結餘」，避免要處理使用者過去負債/存款的絕對值）；
`check_collections_goal_achievement()` 用「目前 visited 數－baseline_value ≥ target_value」
判斷；`check_and_push_goal_deadline_reminders()` 期限提醒邏輯完全比照
`body.check_and_push_goal_deadline_reminders()`。
④**`src/services/goal_summary_job.py`**（新檔）：`generate_daily_goal_summaries()` 只在
台灣時間 01:00 這個小時執行，掃描三張來源表所有 active 目標，各自組「過去一週／過去一個月」
活動事實文字（body_goals 查對應 log 表、module_goals 查 transactions／collection_items、
certificate_goals 複用既有 `certificate_stats.compute_daily_period_stats()`），餵給同一個
LLM Prompt 生成摘要（「先組事實文字、LLM 只負責潤飾與建議」，不是讓 LLM 自己查資料），寫入
`goal_summaries`（UPSERT，同一小時內被 `/healthz` cron 打好幾次不會重複寫入）；單一目標的
LLM 失敗只記 log 跳過，不影響其他目標。
⑤**`src/services/goal_important_day_sync.py`**：新增 `sync_module_goal()`，邏輯比照既有
`sync_body_goal()`。
⑥**`src/bot/menu.py`**：`MAIN_MENU_ITEMS` 新增「🎯 目標追蹤」（`goal_tracking`，不進
`_NOT_YET_IMPLEMENTED_KEYS`，直接接上真正邏輯）；新增 `GOAL_TRACKING_MODULES`（飲食/體態/
運動/記帳/收藏清單/考試六個模組，各自標示 `goal_source`／`goal_type`）與對應 Keyboard 組裝
函式。
⑦**`src/bot/commands.py`**：新增 `start_module_goal_menu()`／`start_module_goal_new()`／
`handle_module_goal_description_step()`（呼叫 `goal_parser.parse_goal_input()`）／
`handle_module_goal_deadline_step()`（**刻意簡化**：省略 body.py 才有的 Google Calendar
同步問句，直接組摘要確認）／`handle_module_goal_confirm_save()`／`start_module_goal_list()`／
`start_module_goal_edit()`／`start_module_goal_delete_confirm()`／`handle_module_goal_delete()`
共用於記帳／收藏清單；新增 `start_goal_tracking_menu()`／`start_goal_tracking_module()`／
`start_goal_tracking_detail()` 供🎯目標追蹤主選單（全程唯讀，只有「🔙 返回主頁面」按鈕）；
飲食目標新增流程（`handle_goal_diet_description_step()`）改接 `goal_parser`；記帳交易寫入後
（`handle_transaction_note_step()`）呼叫 `goals.check_finance_goal_achievement()` 並把恭喜
文字附加在回覆後面。
⑧**`src/bot/router.py`**：新增 `finance:`／`goal_tracking:` 兩個全新的 callback 分派區塊
（記帳過去完全沒有按鈕子選單，只有指令觸發詞）；`collections:` 分派新增 `goal` 動作交給共用的
`_dispatch_module_goal_callback()`；`_FINAL_CONFIRM_FLOWS` 新增 `pending_module_goal_confirm`／
`module_goal_delete_confirm` 兩個摘要→二次確認 flow；文字 flow 分派新增
`pending_module_goal_description`／`pending_module_goal_deadline` 分支；`_FINANCE_GOAL_
TRIGGERS`／`_MY_FINANCE_GOALS_TRIGGERS` 新增指令觸發詞 `/finance_goal`（設定記帳目標）／
`/my_finance_goals`（我的記帳目標），因記帳模組目前仍是純指令入口，目標流程沿用既有慣例
而非比照其他模組走按鈕子選單。
⑨**`src/bot/collections.py`**：子選單新增「🎯 目標」按鈕（`collections:goal:menu`）；
`handle_visit_step()` 標記造訪成功後呼叫 `goals.check_collections_goal_achievement()`。
⑩**`src/bot/body.py`**：`create_goal()`／`update_goal()` 新增 `target_unit` 參數。
⑪**`main.py`**：`/healthz` 新增 `_check_module_goal_deadline_reminders()`（借用既有 10 分鐘
cron 頻率檢查記帳/收藏清單目標期限）與 `_check_goal_summaries()`（固定台灣時間 01:00 呼叫
`goal_summary_job.generate_daily_goal_summaries()`，用 `GEMINI_API_TEXT_KEY` 沿用既有通用
文字 Key，不申請新 Key），排程檢查總數從 14 個增為 16 個。

**理由**：記帳目標用「淨結餘變化金額」而非「目前淨結餘與基準值比較」，是因為後者需要另外記錄
設定當下的絕對淨結餘（可能是負數，語意複雜），前者只算「這段期間賺了多少」更直覺、也不用擔心
使用者過去財務狀況；`goal_summary_job.py` 採「先組事實文字、LLM 只負責潤飾」而非讓 LLM 自己
查資料庫，理由同 `certificate_goals.build_advice_prompt()` 既有做法：LLM 只做語言生成，不做
資料正確性判斷，避免生成內容跟實際資料兜不起來。

**已知的刻意簡化（未來若要調整需另外討論）**：
- 記帳/收藏清單目標新增流程省略 Google Calendar 同步問句（body.py 才有），理由是這兩個新模組
  範圍聚焦在方案A解析與六模組泛化本身，行事曆同步屬於錦上添花
- **飲食目標（FR-48 方案A）本批只做「結構化欄位解析與儲存、顯示於摘要」，暫不新增自動達成
  判斷**：飲食目標語意可能是「以上」（例如每週吃蔬菜5次，越多越好）也可能是「以下」（例如
  熱量控制在14000大卡以內，越少越好），不像記帳/收藏清單/運動都是明確的「達到某個下限」，
  貿然假設方向可能產生錯誤的「恭喜達成」通知；待未來有更明確的語意規則（例如額外請 LLM 判斷
  目標方向）再開發
- 考試目標（FR-24a）整合進🎯目標追蹤主選單，但不新增自動達成判斷——考試是否「達標」需要實際
  應考結果，系統目前沒有這項資料，維持既有的手動性質
- `module_goals` 表不做完全泛化（不搬遷 `body_goals`），見上方「批次3 開工前 SDD 計畫確認」
  決策①的理由

**執行結果（2026-08-17，程式碼完成＋測試綠燈，尚未 commit）**：沿用批次1／批次2同樣的「整包
repo 打包 tar 進雲端沙箱、裝好完整依賴鏈跑滿整套測試」流程（本機 `device_bash` 仍連不到網路，
見 `docs/ADR/debug/robinson.md`「Sandbox network limits」）。完整 `python3 -m pytest -q`：
**1878 個測試全過**（原本 1844 個 baseline 全過，新增 34 個測試）；`ruff check .` 全過。
異動檔案：`src/migrations/0085_create_module_goals_table.sql`、
`src/migrations/0086_create_goal_summaries_table.sql`、
`src/migrations/0087_add_target_unit_to_body_goals.sql`、`src/services/goal_parser.py`（新）、
`src/services/goal_summary_job.py`（新）、`src/services/goal_important_day_sync.py`、
`src/bot/goals.py`（新）、`src/bot/menu.py`、`src/bot/commands.py`、`src/bot/router.py`、
`src/bot/collections.py`、`src/bot/body.py`、`main.py`、
`tests/services/test_goal_parser.py`（新）、`tests/services/test_goal_summary_job.py`（新）、
`tests/bot/test_goals.py`（新）、`tests/bot/test_goal_tracking_router.py`（新）、
`tests/bot/conftest.py`、`tests/bot/test_collections.py`、`docs/specs/SPEC.md`、
`docs/specs/PROGRESS.md`、`docs/reference/db_schema.md`。

## 2026-08-17 批次3補做：不得漏做的三項功能

**狀態**：accepted（取代上方「批次3：六模組目標泛化＋🎯 目標追蹤新選單 實作完成」段落
「已知的刻意簡化」三點中的前兩點與第三點，該三點標記 superseded）

**背景**：批次3原始交付把「記帳/收藏清單省略 Calendar 同步」「飲食目標不做自動達成判斷」
「考試目標不做自動達成判斷」寫成「已知的刻意簡化」。Robin 明確表示不接受，逐項回覆：
1.「不准漏做，給我補回去」（Calendar 同步）
2.「給我想辦法處理」（飲食方向不明確的問題要解決，不是繞過）
3.「這個我可以理解，只要我輸入實際分數，就可以自動判斷了吧，所以給我補進去」（考試成績自動判斷）
三項要求全部是「把原本規劃內、被我以簡化為由砍掉的功能做回來」，不是新需求，因此不需要另外
走 SDD 確認流程，直接依原本設計精神補做並記錄。

**討論內容與決策**：

①**記帳／收藏清單目標 Calendar 同步**：直接比照 `body.py` 既有的 `handle_goal_deadline_step()`
／`handle_goal_calendar_sync_step()`／`handle_goal_confirm_save()` 三段式設計搬過來給
`module_goals` 用——新增流程且講清楚有期限時，多問一輪「要不要同步到 Google 家庭行事曆呢？」，
答「要」的話在 `<module_key>:goal:confirm_save` 實際建立 Calendar 事件並把 `event_id` 存回去；
編輯不重問（跟 body.py 一致：Calendar 同步只在新建時問一次）。新增 migration
`0088_add_calendar_sync_to_module_goals.sql`（`module_goals.sync_to_calendar` BOOLEAN NOT
NULL DEFAULT FALSE、`google_calendar_event_id` TEXT）；`goals.py` 新增
`set_calendar_event_id()`；`commands.py` 新增 `handle_module_goal_calendar_sync_step()`，
`handle_module_goal_deadline_step()`／`_build_module_goal_confirm_summary()`／
`handle_module_goal_confirm_save()` 三個既有函式改造成跟 body.py 對應函式同構；`router.py`
新增 `pending_module_goal_calendar_sync` 文字 flow 分派，`_dispatch_module_goal_callback()`
與 `finance:`／`collections:` 兩個 callback 分支都補上 `calendar_client` 參數往下傳。

②**飲食目標自動達成判斷（解決方向不明確的問題）**：原本卡住的點是「飲食目標語意可能是『至少
要達到』（例如每週吃蔬菜5次）也可能是『不能超過』（例如熱量控制在14000大卡以內），兩者判斷
邏輯完全相反，貿然假設方向可能誤發恭喜」。解法不是繞過，而是**讓 LLM 在解析目標值的同時，一併
判斷這是哪一種方向**：`goal_parser.py` 新增 `_DIET_PROMPT`／`_parse_diet()`，請 LLM 額外回傳
「MIN」（至少要達到，數值越大越好）或「MAX」（不能超過，數值越小越好），寫入新欄位
`body_goals.target_direction`（migration `0089_add_target_direction_to_body_goals.sql`，
CHECK IN ('min', 'max')，只有 `goal_type='diet'` 且成功解析出結構化數值時才會有值）。
`body.py` 新增 `_diet_cumulative_value()`（依 `target_unit` 判斷是查熱量加總還是查次數）與
`check_and_push_diet_goal_achievements()`：MIN 方向隨時可以判斷（累計值 ≥ 目標值即達成，因為
「至少要達到」沒有結束邊界的問題，達到那一刻就算達成）；MAX 方向則必須要有 `target_date` 且
已經到期才能判斷（累計值 ≤ 目標值才算達成）——這是數學上的真實限制、不是偷懶：「不能超過某個
上限」這種目標，沒有明確的結束時間點就無法判斷「有沒有超標」（使用者理論上隨時可能之後才超標），
沒設期限的 MAX 方向飲食目標目前仍然無法自動判斷，需要在文件裡誠實寫清楚這個限制，而不是不寫。
`main.py` `_check_body_goal_alerts()` 串接 `check_and_push_diet_goal_achievements()`。

③**考試成績自動達成判斷**：Robin 指出「只要我輸入實際分數，就可以自動判斷了吧」，這點確實
可行——系統本來就有 `/record_official_score`（`certificate_exam_scores.record_score()`）
可以記錄使用者輸入的實際應考成績，先前寫「系統無應考結果資料」是錯誤的判斷，遺漏了這個既有
功能。新增 `certificate_goals.check_score_achievement()`：`target_score`／`score` 都是 TEXT
（因為 `exam_type` 開放任意證照類型，有些沒有量化分數，例如「通過／未通過」），用正規表達式
從兩邊各自抽數字，只在都抽得出數字時比較（`score >= target_score` 視為達成，語意是分數越高
越好，符合 TOEIC／統測這類常見情境）；抽不出數字（其中一邊是「通過」這類文字）時直接跳過，
不誤判。`commands.handle_exam_score_value_step()` 記錄成績成功後立即呼叫這個函式，達標就在
回覆訊息後面附加一句恭喜文字。這個判斷是「記錄當下立即比對」，不是背景排程，因此不需要額外的
`achieved_notified` 去重欄位——`certificate_goals` 表本身也沒有這類狀態欄位，維持現有表結構
不變。

**理由**：三項都是把原本設計文件裡就已經想清楚、只是因為時間/範圍考量而口頭簡化掉的功能做
回來，不是重新設計；MAX 方向飲食目標沒有期限時無法判斷這一點，屬於解決問題過程中發現的真實
數學限制（而非簡化），必須誠實寫進 SPEC.md，不能又用「已知簡化」的說法輕輕帶過。

**後果**：`docs/specs/SPEC.md` FR-41b／FR-73a／FR-48／FR-24a 四處已更新，移除「已知簡化」字眼、
改寫為實際已生效的行為；上方「批次3：六模組目標泛化＋🎯 目標追蹤新選單 實作完成」段落的
「已知的刻意簡化」三點標記 superseded（不再是目前有效的限制，但保留原文不刪除，作為決策
歷史）。

**執行結果（2026-08-17，程式碼完成＋測試綠燈，尚未 commit）**：沿用同一套雲端沙箱跑滿整套
測試流程。完整 `python3 -m pytest -q`：**1897 個測試全過**（原本 1878 個 baseline 全過，新增
19 個：`tests/bot/test_goals.py` 新增 2 項 Calendar 同步測試、`tests/bot/test_body.py` 新增
4 項飲食目標達成判斷測試、`tests/bot/test_certificate_goals.py` 新增 7 項成績比對測試、
`tests/bot/test_certificate_exam_scores_commands.py` 新增 2 項整合測試、
`tests/bot/test_goal_tracking_router.py` 新增 1 項記帳目標 Calendar 同步全流程整合測試，另
既有 `test_create_and_get_goal` 補一項 `sync_to_calendar` 預設值斷言）；`ruff check .` 全過。
異動檔案：`src/migrations/0088_add_calendar_sync_to_module_goals.sql`（新）、
`src/migrations/0089_add_target_direction_to_body_goals.sql`（新）、`src/bot/goals.py`、
`src/bot/commands.py`、`src/bot/router.py`、`src/bot/body.py`、`src/bot/certificate_goals.py`、
`src/services/goal_parser.py`、`main.py`、`tests/bot/test_goals.py`、`tests/bot/test_body.py`、
`tests/bot/test_certificate_goals.py`、`tests/bot/test_certificate_exam_scores_commands.py`、
`tests/bot/test_goal_tracking_router.py`、`tests/services/test_goal_parser.py`、
`docs/specs/SPEC.md`、`docs/specs/PROGRESS.md`、`docs/reference/db_schema.md`。

## 2026-08-18 [標籤：使用者] 批次4「🔍 資料查詢」開工前 SDD 計畫確認

**狀態**：accepted

**背景**：Telegram 主選單「🔍 資料查詢」（`menu.py` 的 `query` key）自 Phase 6 第二批 2a 起
一直在 `_NOT_YET_IMPLEMENTED_KEYS`，回覆固定「開發中」訊息。SPEC.md FR-9c／FR-9d 已定案基本
規則（只查自己的結構化資料、最終日期往前推 6 天含首尾最多 7 個曆日、一次可查多模組、不得執行
任意 SQL 或大量匯出、遮罩沿用帳號層 Mobile 設定），但沒有列出「哪些模組算在資料查詢裡」，
開工前依 AGENTS.md SDD 規則先呈現實作計畫並詢問使用者，不能自行腦補範圍。

**討論內容**：
1. 可查模組範圍：候選有「7 個本來就有日期區間概念的模組（待辦／體態分析／記帳／心情／技術
   分享／求職分析／考試成績，直接複用 Mobile App 既有 `AppAnalyticsService` 各模組唯讀查詢
   方法）」與「再加上重要日子／收藏與旅遊／成果展示／目標追蹤」兩個選項；後者這 4 個模組本身
   沒有「某天發生」的區間概念，各自主選單已有唯讀清單入口。
2. 日期輸入方式：Telegram 沒有原生行事曆元件，候選「快速按鈕＋文字輸入（比照既有補記日期的
   LLM 判斷 CLEAR／UNCLEAR 慣例）」與「自訂逐格月曆 Inline Keyboard」。
3. 多模組查詢結果過長（Telegram 單則訊息上限約 4096 字元）的處理方式：候選「依模組分則訊息
   送出」與「單則訊息，超過上限就截斷」。
4. 使用者確認過程中追加兩點要求：①即使某天沒有紀錄，也要在區間內逐日顯示，明確標示「查無
   紀錄」，不能省略空日；②不要把每個模組的顯示格式寫死，要依照該筆紀錄實際存在的欄位彈性
   呈現，這個原則套用到全部模組，不是只有記帳。

**決策**：
- 可查模組範圍＝方案一：只涵蓋 7 個有日期區間概念的模組。重要日子／收藏與旅遊／成果展示／
  目標追蹤維持只能從各自主選單查看，不併入資料查詢。
- 日期輸入＝快速按鈕（今天／昨天）＋文字輸入（LLM 判斷 CLEAR／UNCLEAR，但跟既有「補記」不同，
  這裡明確允許未來日期，不因為是未來日期就判定 UNCLEAR）。
- 長內容處理＝依模組分則 Telegram 訊息送出，需要 `telegram_client`；沒有提供時優雅降級成合併
  一則訊息回傳（測試環境／極端情況的保守做法）。
- 逐日含空日：查詢區間內每一天都要出現，沒有紀錄的日子固定顯示「查無紀錄」。
- 格式不寫死：`query.py` 的 `_format_record()` 依每筆紀錄實際有的欄位動態組字串，只排除
  `id`／`user_id`／`can_edit`／`created_at` 等內部欄位；已知欄位有中文標籤對照表，沒列出的
  欄位直接顯示原始 key，不因為欄位還沒登記進對照表就漏顯示。

**理由**：直接複用 Mobile App 既有查詢邏輯，避免重寫；範圍限定在「有日期區間概念」的模組，
維持「資料查詢＝查某天發生了什麼」這個明確定義，其餘唯讀清單模組已有各自入口，不需要重複
一套查詢介面；逐日含空日與格式彈性兩點是使用者明確要求，避免漏看忘記紀錄的日子、也避免日後
`AppAnalyticsService` 欄位調整時要跟著改寫死的 Telegram 樣板。

**後果**：新增 `src/bot/query.py`；`menu.py` 把 `query` 移出 `_NOT_YET_IMPLEMENTED_KEYS`，
新增 `QUERY_MODULES`／`visible_query_modules()`／`is_valid_query_module_key()`；`router.py`
新增 `menu:query`／`query:*` 分派與 `pending_query_date` 文字流程分派。FR-9d「隱私數字遮罩」
在 Telegram 沒有對應 UI 元件，是新寫的純文字遮罩實作決策——`privacy_mask_enabled=True` 時把
每個欄位值裡的數字字元逐位替換成 `*`，文字型欄位（備註、心情內容等）不遮罩；這點不影響 Mobile
既有的 `SensitiveValue` 前端遮罩邏輯，兩端各自實作但共用同一個帳號層旗標。

**執行結果（2026-08-18，程式碼完成＋測試綠燈，尚未 commit）**：沿用同一套「打包整個 repo 進
雲端沙箱、安裝完整依賴、跑滿整套測試」流程（本機 `device_bash` 仍無網路，見
`docs/ADR/debug/robinson.md`「Sandbox network limits」）。完整 `python3 -m pytest -q`：
**1912 個測試全過**（原 1897 個 baseline 全過，新增 15 個：`tests/bot/test_query.py` 全新
15 項測試涵蓋狀態機、逐日含空日、欄位不寫死、隱私數字遮罩、多模組分則送出／優雅降級、
router 端到端整合；另外 `tests/bot/test_menu.py` 新增 1 項模組可見性測試，`tests/bot/
test_router.py` 既有兩項「query 應該還在開發中名單」斷言改寫為「query 已移出名單」）；
`ruff check .` 對本次異動的檔案全過（既有 `tests/services/test_app_life_exploration.py` 的
14 項 E701/E702 格式錯誤是本批之前就存在的既有技術債，不在本次異動範圍內，未一併修正）。
異動檔案：`src/bot/query.py`（新）、`src/bot/menu.py`、`src/bot/router.py`、
`tests/bot/test_query.py`（新）、`tests/bot/test_menu.py`、`tests/bot/test_router.py`、
`docs/specs/PROGRESS.md`、`docs/ADR/discuss/robinson.md`。

## 2026-08-18 批次5「💰 記帳」按鈕化＋摘要確認開工前 SDD 計畫確認

**狀態**：accepted

**背景**：日常紀錄五個子項目（心情／運動／飲食／體態／記帳）裡，記帳是最後一個還沒改版的——
仍是 Phase 6 之前的舊設計：純文字觸發詞進入、更新/刪除靠打字輸入編號＋LLM 分類、寫入前沒有
摘要→二次確認關卡、預算覆蓋確認是自由文字 LLM CONFIRM/CANCEL。跟已經全面改版的心情（2c）／
運動（2c）／飲食（2g）／體態（2h）不一致，這批要把記帳補齊同一套設計語言，取代
`_DAILY_LOG_NOT_YET_IMPLEMENTED_KEYS` 裡最後一個項目。

**討論內容**：
1. 預算月份覆蓋確認（`pending_finance_budget_global_confirm`／`pending_finance_budget_
   override_confirm`）：候選「維持自由文字 LLM CONFIRM/CANCEL」與「改成 ✅ 確認覆蓋／❌ 取消
   按鈕」，後者跟記帳其餘關卡（新增/補記摘要確認、刪除確認）、以及體態/待辦等其他模組的既有
   按鈕確認慣例一致。
2. Telegram 端記帳的分類／類型／幣別欄位是否要跟著這次改版調整：確認 Mobile App 既有的記帳
   分類、交易類型（支出／收入）、幣別設計已經跟 Telegram 端完全一致，這批不涉及資料模型或
   `finance.py` 純邏輯層的異動，只動選單觸發與對話狀態機的外層。

**決策**：
- 預算覆蓋確認全面改成按鈕（`finance:budget_confirm_save`／`finance:budget_override_
  confirm_save`），取代 `_FINANCE_BUDGET_CHANGE_CONFIRM_PROMPT` 這個 LLM CONFIRM/CANCEL
  提示詞；套用範圍（全部月份／某幾個月）與月份清單本身仍是自由文字輸入，不做成按鈕（沒有
  固定選項可列舉）。
- 記帳分類／類型／幣別維持現狀，不調整 `finance.py`。
- 新增／補記記帳全面比照體態改版：type→category→amount→note 四輪反問後，先組摘要文字（類型
  ／分類／金額／備註／日期）＋「✅ 確認送出」／「❌ 取消」按鈕，`finance:confirm_save`
  callback 才真正寫入，取代原本 note 步驟直接寫入的做法。
- 「我的記帳紀錄」全面改按鈕式清單（每筆附「✏️ 編輯」`finance:edit:<id>`／「🗑 刪除」
  `finance:delete:<id>`），取代原本「輸入編號→LLM 分類更新或刪除→LLM CONFIRM/CANCEL」三段式
  文字流程；刪除比照 `start_body_weight_delete_confirm`／`handle_body_weight_delete`，按鈕
  觸發時重新驗證擁有者。
- 舊文字觸發詞（`/set_budget`「設定記帳預算」、`/add_transaction`「我要記帳」、
  `/backfill_transaction`「我要補記帳」、`/my_transactions`「我的記帳紀錄」、
  `/my_finance_summary`「我的記帳摘要」、`/finance_goal`「設定記帳目標」、
  `/my_finance_goals`「我的記帳目標」）全數移除，比照體態（2h）全面改選單觸發、不提供舊指令
  相容期的既有決策；目標入口併入子選單「🎯 目標」按鈕，沿用批次3既有的
  `_dispatch_module_goal_callback()`，不重寫。

**理由**：跟其餘四個日常紀錄子模組維持一致的設計語言，降低使用者認知負擔（同一套「摘要→
二次確認」「按鈕式編輯/刪除」心智模型套用到所有子模組）；按鈕確認比自由文字 LLM 分類更省
Token、更不容易誤判，風險等級（中等、可事後修正）沒有變，只是把「怎麼確認」從語意判斷換成
明確點擊；日常紀錄五個子項目至此全數接上真正邏輯，`_DAILY_LOG_NOT_YET_IMPLEMENTED_KEYS`
清空。

**後果**：`menu.py` 把 `finance` 移出 `_DAILY_LOG_NOT_YET_IMPLEMENTED_KEYS`（該集合清空）；
`commands.py` 新增 `start_finance_menu()`／`handle_transaction_confirm_save()`／
`handle_finance_list()`／`start_transaction_edit()`／`start_transaction_delete_confirm()`／
`handle_transaction_delete()`／`handle_finance_confirm_text()`／`handle_finance_budget_
global_confirm_save()`／`handle_finance_budget_override_confirm_save()`，移除
`start_finance_list()`（改名 `handle_finance_list()` 並改按鈕式）／
`handle_transaction_list_action_step()`／`handle_transaction_action_choice_step()`／
`handle_transaction_delete_confirm_step()`／`handle_finance_budget_global_confirm_step()`／
`handle_finance_budget_override_confirm_step()`（後兩個改名為 `*_confirm_save()`，簽章從
`(llm_client, ...)` 改成 `(state_store, telegram_user_id)`，不再需要 LLM）；`router.py` 新增
`daily_log:finance`／`finance:menu`／`finance:budget_confirm_save`／`finance:budget_
override_confirm_save`／`finance:add`／`finance:backfill`／`finance:confirm_save`／
`finance:list`／`finance:edit:<id>`／`finance:delete:<id>`／`finance:confirm_delete:<id>`／
`finance:summary` 分派，移除 `_FINANCE_SET_BUDGET_TRIGGERS`／`_FINANCE_ADD_TRIGGERS`／
`_FINANCE_BACKFILL_TRIGGERS`／`_MY_TRANSACTIONS_TRIGGERS`／`_FINANCE_SUMMARY_TRIGGERS`／
`_FINANCE_GOAL_TRIGGERS`／`_MY_FINANCE_GOALS_TRIGGERS` 七組文字觸發詞常數與對應 if 區塊，
`_FINAL_CONFIRM_FLOWS` 新增 `pending_transaction_confirm`／`finance_transaction_delete_
confirm`／`pending_finance_budget_global_confirm`／`pending_finance_budget_override_
confirm` 四個 flow。

**執行結果（2026-08-18，程式碼完成＋測試綠燈，尚未 commit）**：沿用批次4同一套「打包整個
repo 進雲端沙箱、安裝完整依賴、跑滿整套測試」流程（本機 `device_bash` 仍無網路，見
`docs/ADR/debug/robinson.md`「Sandbox network limits」）。完整 `python3 -m pytest -q`：
**1913 個測試全過**（原 1912 個 baseline，`tests/bot/test_commands.py`／`tests/bot/
test_router.py`／`tests/bot/test_menu.py` 既有記帳相關測試改寫成按鈕/確認流程斷言，
`tests/bot/test_goal_tracking_router.py` 三項記帳目標文字觸發詞測試改成 `finance:goal:new`
callback 觸發，淨增 1 項新選單快照測試）；`ruff check .` 對本次異動的檔案全過（既有
`tests/services/test_app_life_exploration.py` 的 14 項 E701/E702 格式錯誤是既有技術債，
不在本次異動範圍內，未一併修正）。異動檔案：`src/bot/menu.py`、`src/bot/commands.py`、
`src/bot/router.py`、`tests/bot/test_commands.py`、`tests/bot/test_router.py`、
`tests/bot/test_menu.py`、`tests/bot/test_goal_tracking_router.py`、
`docs/specs/SPEC.md`、`docs/specs/PROGRESS.md`、`docs/ADR/discuss/robinson.md`。

## 2026-08-18 [標籤：使用者] 事故收件追蹤與康復通知可選對象

**狀態**：accepted

**背景**：舊 `/recovered` 會直接廣播全部已綁定家人，無法知道哪些人實際收過某次
事故通知，也沒有收件人選擇與二次確認。Robin 同時補充，Telegram 無法送達
Owner 錯誤通知時，必須改用 Email 通知 Robin。

**討論內容**：確認康復通知需與具體事故關聯，並保存事故發生當下實際嘗試與成功
通知的家人。Owner 不應只能全員廣播，而應可在候選名單中自行勾選。

**決策**：「發送康復通知」先列出最近尚未完成康復通知的事故；Owner 選擇
事故後，候選人僅限該次實際成功收到事故通知的家人，預設全選且可取消勾選。
必須預覽收件名單與固定文案、再按二次確認；單一失敗不中斷其他人，部分失敗時
保留事故供重試。舊 `/recovered` 移除。Robin 錯誤通知優先走 Telegram，Telegram 失敗才寄
`GMAIL_USER`；Email 也失敗時只保留資料庫紀錄與 Log，不建立第三種備援，且 Email
備援不適用家人通知。

**理由**：康復通知應精準回覆曾收過事故訊息的人，避免不知情家人收到沒有上下文的
「已康復」。保存送達結果也讓部分失敗能安全重試，不會重複通知已成功的收件人。

**後果**：以 migration `0092` 擴充 `system_error_reports` 的 Owner 送達與康復狀態，並新增
`system_error_notification_recipients` 保存 incident／recovery 收件人及 sent／failed 結果；
Telegram 主選單由 `recovery:*` callback 處理事故選擇、收件人勾選、預覽、確認與取消。

## 2026-08-18 「使用規則」文字模板由 Robin 逐字稿核准＋「技術分享」選單更名接上 YouTube 主題訂閱設定

**狀態**：accepted

**背景**：兩項決策分別處理不同性質的變更：①「使用規則」固定模板先前只在本文件記錄「刪除清單」
式決策（刪除第 2、4 點與貼心小撇步段落），這次 Robin 直接在對話中提供逐字稿，核准最終文字版本，
不是先修 SPEC 再改 code 的標準流程；②主選單「技術分享」按鈕需正式更名並接上 YouTube 主題訂閱
設定子選單，跟 `skill_growth` 每日新聞摘要（維持全自動排程、無設定介面）明確區分開。

**決策**：
① 「使用規則」模板（`templates.py` 的 `APPENDIX_A_TEXT`，同時是首次綁定成功的歡迎訊息）改用
Robin 提供的逐字稿為最終版本：標題改為「以下是 Telegram 羅賓森的使用須知」；「服務使用須知」
更名為「功能說明」，內容全部替換為新的三點——功能選單＋一般對話說明、`/start` 指令說明、打字
語音支援；「使用限制與規範」第 5 點簡化，拿掉舉例與「固定知識」段落；「隱私承諾」用詞由
「聊天記錄」改為「日常紀錄」；「貼心小撇步」整段移除。
② 主選單「技術分享」按鈕（key: `tech_intel`）正式更名為「Youtube 技術分享設定」，接上 YouTube
主題訂閱設定子選單，子選單提供：列出目前主題清單、新增主題（上限 5 個）、移除主題（需二次
確認）。舊的文字指令觸發方式（`/my_youtube_topics` 等）全數移除，改為選單唯一入口。
`skill_growth` 每日新聞摘要維持全自動排程，不建立對應設定介面。

**理由**：①使用規則屬於已核准的固定文字內容，Robin 直接提供逐字稿核准比先修 SPEC 條文再回頭
改 code 更直接，避免中間轉譯失真；②「技術分享」原名稱與 `skill_growth`（技能成長／每日新聞
摘要）容易混淆，更名為「Youtube 技術分享設定」明確指向 YouTube 主題訂閱管理，且比照批次5等
既有模組的「選單為唯一入口、移除文字觸發詞」慣例。

**後果**：實作時需更新 `templates.py` 的 `APPENDIX_A_TEXT`；`menu.py` 主選單項目更名並新增
YouTube 主題訂閱設定子選單結構；`router.py` 移除 `/my_youtube_topics` 等舊文字觸發詞、新增
對應 callback 分派；`commands.py` 新增主題清單／新增（上限 5 個）／移除（二次確認）三段流程；
`docs/specs/SPEC.md` 與 `docs/specs/PROGRESS.md` 同步更新反映新選單名稱與模板內容。

## 2026-08-18 [標籤：使用者] FR-6c 與 FR-77 開工執行紀錄

**狀態**：accepted（程式與 `0094` migration 已部署並完成實機驗收）

**背景**：Robin 在草稿保護細節定案後指示開發，並要求已取消的客訴、持久化知識庫與長期對話記憶相關路由、排程、資料表、測試與程式全面清理。

**執行內容**：功能狀態儲存拆分為 10 分鐘作用中模式與每功能獨立 30 分鐘草稿；既有新增／編輯 flow 由中央狀態層辨識，跨功能提供保留並切換／放棄並切換／繼續編輯，重新進入提供草稿摘要與繼續／放棄。自然語言入口只比對固定功能名稱與別名，需先按確認才開啟選單。FR-77 已移除舊 Bot 模組、Router 入口、Mobile 客訴分析入口與相關測試。

**理由**：將逾時與草稿規則集中於單一儲存層，可避免每個功能各自實作出不一致行為；固定別名比對不使用 LLM，避免誤判後直接異動資料。

**後果**：正式環境唯讀盤點為 `complaints=0`、`knowledge_base=5`、`conversation_logs=180`、`conversation_summaries=1`；四張表均只有指向 `users.id` 的外鍵，沒有其他資料表引用它們。Robin 於 2026-08-18 明確回覆「核准 0094」完成二次確認；實作以不含 `CASCADE` 的 `0094_drop_cancelled_chat_tables.sql` 刪除四表。Robin 在測試通過後再次明確指示「不必留備份，直接刪表」，因此部署不保留這 186 筆舊資料；舊 migration 仍保留不改寫，若日後需重建只能恢復空 schema，無法復原已刪資料。

**部署驗證**：Render 於 2026-08-18 12:25 依序完成 migration `0084`～`0094`，服務正常啟動；`0094` 已完成四張取消功能資料表清理，Robin 後續完成 Telegram 與 Mobile 實機驗收。

## 2026-08-18 [標籤：使用者] 移除最後五個 Slash Command

**狀態**：accepted

**背景**：FR-6a／FR-6b 已定案 Slash Command 只保留 `/start`，但 Router 尚殘留 `/rule`、`/my_toggles`、`/set_toggle`、`/set_family_birthday`、`/friend_chat` 與兩套舊文字狀態機。

**決策**：五個 Slash Command 全數移除且不保留相容期；`/rule` 改由「📋 使用規則」選單提供，`/my_toggles` 與 `/set_toggle` 由「⏰ 功能開關與排程設定」取代，`/set_family_birthday` 改由重要日子設定新增提醒，`/friend_chat` 只保留自然語言「陪我聊聊」。舊版本人／代管功能開關與家人生日文字狀態機、專用 helper 及過時測試一併刪除。

**理由**：避免舊入口繞過目前的權限化選單與一致互動規則，也避免已無正式入口的死程式持續造成維護誤判。

**後果**：Telegram 收到上述五段 Slash 文字時會落入一般聊天，不再執行正式功能；主選單 Callback 與「陪我聊聊」自然語言仍維持原功能。`/start` 是唯一有效 Slash Command。

## 2026-08-18 [標籤：使用者] Telegram 重構後 Mobile 跨端相容修正

**狀態**：accepted

**背景**：Telegram 選單化、功能開關收斂、客訴清理、求職設定與考試設定完成後，需逐項比對 Mobile 畫面、API Client、Flask Route、Service 與共用資料，避免一般導覽未顯示的殘留程式或舊資料規則形成跨端落差。

**討論內容**：唯讀盤點確認四項差異：Mobile 分析仍讀取一般功能的舊 `feature_toggles`；客訴頁型別、深連結畫面與舊錯誤結案 API Client 尚存；考試成績未回傳新增加的 `note`；人工關閉職缺仍可能出現在 Mobile 推薦與契合度統計。

**決策**：①一般生活功能在 Mobile 永久直接開放，不再讀取其舊功能開關；只有 Owner 專屬 `tech_intel`、`job_search`、`certificate` 保留開關。②徹底移除 Mobile 的 `complaints` 型別、頁面分支、圖示、深連結與 `PATCH /api/app/system-errors/<id>/resolution` Client；錯誤結案只在 Telegram Owner 選單操作。③考試成績 API 回傳並由 Mobile 顯示正式考試補充內容。④人工關閉職缺不出現在「本期 Top 推薦」，但仍納入契合度分布，保留該期間所有已分析職缺的統計。

**理由**：一般功能已無正式開關，不應被無法操作的歷史資料關閉；已取消或移轉入口的死程式會讓前後端契約失真；考試補充內容屬於正式成績欄位；推薦清單應以仍可應徵為前提，而分布圖服務歷史分析，不應因關閉狀態改寫過去樣本。

**後果**：本批只調整 Application／Mobile 程式與測試，不新增 Migration、不刪除 `feature_toggles` 資料；既有資料表仍由三項 Owner 功能使用。求職模組其他欄位、圖表與 API 改版仍留在 DRAFT，不因本次相容修正擴張範圍。

### 2026-08-24 補充：🎯 目標追蹤體態摘要改綜合評估（只限體重目標）

**狀態**：accepted

**背景**：Robin 反饋「體態目標的摘要目前應該只看體重資料，但專業健身教練應該綜合飲食和運動紀錄評估才有實用性」。查 `src/services/goal_summary_job.py::_gather_body_activity_text()`，確認邏輯依 `goal_type` 分流，`weight` 目標只撈體重紀錄、`exercise` 只撈運動紀錄、飲食目標只撈飲食紀錄，各自完全獨立，符合 Robin 反饋的現象。追問後 Robin 進一步釐清：運動／飲食目標本身就是在追蹤「這件事有沒有做到」，不確定是否也需要看其他資料。

**決策**：只有 `goal_type == "weight"` 的目標改成同時撈體重／運動／飲食三項近期紀錄（一週／一個月）餵給 LLM，Prompt 追加「若紀錄包含多項資料，請像專業教練一樣綜合評估、指出彼此關聯」；`exercise`／飲食型目標維持原本只看自己那一種紀錄，不擴大範圍。

**理由**：體重是運動與飲食習慣共同作用下的「結果」，只看體重數字給不出「為什麼」，需要同時參考運動與飲食才能給出「這週體重沒降，但飲食紀錄熱量偏高」這類具體建議；運動／飲食目標本身就是行為追蹤型目標，重點是該行為本身的頻率／量是否達標，體重或另一項資料不是這類目標的評估依據，維持單一資料來源更聚焦、Prompt 也更精簡。

**替代方案**：三種 `goal_type` 全部改成綜合三項資料（已否決，Robin 提出質疑後認為只有體重目標真正需要跨資料佐證，運動／飲食目標看自己資料已足夠，全部綜合只會讓摘要內容失焦）。

**後果**：不需要新增 Migration。`src/services/goal_summary_job.py`（`_gather_body_activity_text()` 依 `goal_type` 分流出 `_weight_text()`／`_exercise_text()`／`_diet_text()` 三個獨立撈資料函式，`weight` 型目標組合三者，其餘維持單一）已異動；`tests/services/test_goal_summary_job.py` 新增 3 項測試分別驗證三種 `goal_type` 各自撈到的資料範圍正確。詳見 `docs/specs/SPEC.md` FR-45a 補充。

## 2026-09-06 [標籤：使用者] 「開始作答」入口修正：推播承諾的文字回覆沒有路由、按鈕藏得太深，且跨證照切換沒有標示

**狀態**：accepted

**背景**：Robin 回報每日 08:00 的證照題庫推播訊息（`📚 主任，今天的「toeic」複習來囉！...回覆「開始作答」開始吧！`）回覆「開始作答」四個字後，Robinson 沒有進入作答流程，反而回了一段通用的自我介紹。排查發現這是純粹的路由缺口：`router.py::handle_message()` 處理一般文字訊息的分支（`/start`、好友模式觸發詞、既有對話狀態、自然語言功能偵測）完全沒有涵蓋「開始作答」這個字串，文字訊息因此一路落到 `chat.handle_chat_message()` 變成一般聊天。改用按鈕操作時進一步發現「▶️ 開始作答」這顆按鈕本來就藏得很深，路徑是「主選單→考試設定→每日題數設定→選一個證照」才看得到，且只有該證照目前有題庫（`has_questions`）才會顯示，不是直覺會想到的位置。追問這顆按鈕如何判斷「現在要作答哪個證照」時，查證 `commands.start_quiz_answer()` 呼叫的 `certificate_answer.get_pending_assignments()` 其實**不分證照類型**，一次抓出當天所有證照待作答的題目、依 `exam_type`、`id` 排序依序作答（分批做完一個證照再做下一個，不是隨機混雜），代表按鈕點下去的行為跟「你點的是哪個證照的頁面」完全無關——這進一步暴露把按鈕放在單一證照頁面底下本身就是誤導；同時發現作答畫面（`format_question_prompt()`）只顯示「第 N/總題數 題」，完全沒有標示目前是哪個證照，跨證照批次切換時使用者無從得知。

**決策**：三項一併修正：①在主選單新增獨立項目「▶️ 開始作答」（`menu.py` `MAIN_MENU_ITEMS` 新增 `quiz` key，沿用「考試設定」既有的 `certificate` 功能開關，不建立獨立開關），並移除原本「每日題數設定→選證照」頁面裡的同名按鈕（`certificate_settings.daily_summary()`）與其對應的 `certificate_settings:quiz:start` callback 路由，避免同一功能有兩個入口、其中一個還會誤導使用者以為只作答單一證照。②補上文字觸發詞「開始作答」（`router.py` `_QUIZ_ANSWER_TRIGGERS`），行為與主選單按鈕完全相同，滿足每日推播訊息原本的承諾。③`format_question_prompt()` 新增 `exam_type` 參數，題目呈現改為「📝【證照類型】第 N/總題數 題」，讓跨證照切換時看得出目前作答的科目。

**理由**：「開始作答」是每日都會用到的高頻操作，藏在四層選單底下、又只在特定證照有題庫時才顯示，不合理；文字回覆是推播訊息唯一提供的操作方式，訊息承諾了卻沒有對應邏輯，是應該修正的缺陷而非設計取捨；作答邏輯本來就跨證照混合處理，繼續放在單一證照頁面底下只會持續誤導使用者，移到主選單獨立項目更符合實際行為，同時補上證照類型標示解決「換證照了不知道」的體驗缺口。

**替代方案**：只修文字回覆路由、按鈕維持原位不動（已否決，Robin 認為按鈕位置本身也不合理，會持續讓人找不到或誤解）；作答流程改成先選證照、只作答該證照的題目（已否決，會是更大的邏輯改動，且跟「一次清完當天所有待答題目」的既有設計精神衝突，非本次要處理的範圍）。

**後果**：不需要 Migration。`src/bot/menu.py`（新增 `quiz` MAIN_MENU_ITEMS 項目）、`src/bot/router.py`（新增 `menu:quiz` 分派、`_QUIZ_ANSWER_TRIGGERS` 文字觸發、移除 `certificate_settings:quiz:start` 分支）、`src/bot/certificate_settings.py`（`daily_summary()` 移除「▶️ 開始作答」按鈕）、`src/bot/certificate_answer.py`（`format_question_prompt()` 新增 `exam_type` 參數）、`src/bot/commands.py`（`_present_current_quiz_question()` 傳入 `assignment["exam_type"]`）已異動。`tests/bot/test_router.py` 更新／新增對應測試（`menu:quiz` callback、文字觸發詞各一項），`pytest tests/bot -q` 1136 passed（另有 4 項既有 `test_job_search.py` 失敗屬雲端沙盒暫存快取版本較舊，與本次改動無關，非回歸範圍），`ruff check` 對本次異動檔案全過。`docs/specs/SPEC.md` FR-27 同步更新。舊訊息裡殘留的「▶️ 開始作答」按鈕（部署前已推播的歷史訊息）點擊後會落入 `certificate_settings.start_menu()` 的預設分支，優雅降級不會出錯。

### 2026-09-06 續：實機驗收發現「批改結果」與「下一題／完成訊息」擠在同一則訊息裡，應拆成兩則推播

**狀態**：accepted

**背景**：Robin 完成上述改版後實機測試「開始作答」，回報三個問題：①今天的 5 題全是單字題（vocab），沒看到聽力題；②每次作答後，「❌／✅ 批改結果＋詳解」跟「下一題題目」被塞進同一則訊息一起推送；③答完最後一題後，「🎉 今天的題目都作答完了，辛苦啦！」也黏在最後一題的批改結果訊息底下。查證 `handle_quiz_answer_step()` 原本用 `f"{feedback}\n\n{next_prompt}"` 把兩者接在同一個字串裡再一次回傳、一次送出，是問題②③共同的根因。問題①（沒有聽力題）跟本次選單/訊息拆分無關，是 `certificate_quiz._pick_track_questions()` 依 `toeic_listen_count`／`toeic_write_count`／`toeic_vocab_count`（或舊比例）分軌選題時，聽力軌沒有選到任何題目——可能是「聽力題數設定為 0」或「題庫裡聽力題（`question_type='listen'` 且 `correct_answer` 已解析出正解）數量不足／掛零」，Claude 沒有資料庫存取權限無法直接查證，這部分留給 Robin 自行確認：可以到「考試設定→每日題數設定→TOEIC」查看目前「聽力／讀寫／單字」的題數設定是否把聽力設成 0，或確認題庫裡聽力題是否都已經拍過 `_ans` 答案照解析出正解（`correct_answer` 為 NULL 的聽力題不會被選入候選池，見 `_candidate_certificate_questions()`）。

**決策**：問題②③一併修正——`handle_quiz_answer_step()` 新增 `telegram_client` 參數，批改結果訊息改為函式內直接呼叫 `telegram_client.send_text()` 立刻單獨送出，函式本身只回傳「下一題」或「全部完成」訊息，交給 `router.py`／`webhook.py` 既有的單則訊息機制當成第二則訊息送出；`router.py` 的 `pending_quiz_answer` 分派同步補上 `telegram_client` 參數（原本就有在 `_dispatch_active_flow()` 的參數列表裡，只是這條分支沒有用到）。問題①不在本次程式碼修正範圍，待 Robin 確認題庫或設定資料後再決定是否需要程式碼調整。

**理由**：批改結果與下一題本質上是兩個獨立事件（先看這題對不對，再看下一題），擠在同一則訊息裡容易讓使用者誤以為是同一題延伸內容，拆成兩則推播符合實際的使用者心智模型，也是 Telegram 一般問答機器人常見的呈現方式。

**後果**：不需要 Migration。`src/bot/commands.py`（`handle_quiz_answer_step()` 簽名新增 `telegram_client`，批改結果改用 `telegram_client.send_text()` 直接送出）、`src/bot/router.py`（`pending_quiz_answer` 分派補上 `telegram_client`）已異動。`tests/bot/test_certificate_answer_commands.py`、`tests/bot/test_router.py` 同步更新（改用 `MagicMock` 驗證批改結果透過 `telegram_client` 單獨送出、回傳值只剩下一題／完成訊息）。`pytest tests/bot -q` 1136 passed（另有 4 項既有 `test_job_search.py` 失敗屬雲端沙盒暫存快取版本較舊，與本次改動無關），`ruff check` 全過。問題①（聽力題缺席）待 Robin 確認題庫／設定資料後續追蹤，若確認是資料問題（題數設定或正解未解析）則不需要程式碼異動，若確認是選題邏輯本身有缺陷則需另外排查 `_pick_track_questions()`。

### 2026-09-06／07 續：聽力題排查全紀錄——過期快照誤判、洩題迴歸、cutoff 順序寫反、記憶體爆掉，最後改用「Number N」題號標記切割

**狀態**：accepted

**背景**：問題①（沒看到聽力題）後續一路排查下來，牽出一連串各自獨立的問題，依實際發生順序記錄：

1. Claude 一開始分析用的是雲端工作區裡過期的檔案快照，誤判 ADR-32（聽力題目庫改版）三項功能都沒實作完成；Robin 追問「你確定現在的程式碼可以處理這些情境嗎」後，Claude 改用 `device_bash` 重新拉最新程式碼與測試，才發現實作其實都在。
2. 但同一次重新測試發現真的有一個迴歸：`93ed786`（開始作答入口修正）改動 `_build_certificate_question_view()` 時誤刪了聽力題「不顯示文字題目/選項」的分流邏輯，退化成洩題，且該次 commit 測試範圍選太窄沒跑到這支模組的既有測試。已修復（commit `abc4356`）。
3. Robin 貼出 Render 正式環境 `413 Payload Too Large` log，證實排程確實有觸發並掃到 `monster01` 這批聽力檔案，但排查發現 `_split_whole_audio()` 執行順序寫反——先把整份未裁切的原始音檔送去 Groq 轉錄，`cutoff_seconds` 裁切要等轉錄成功才執行，完全沒發揮限制檔案大小的效果，是 ADR-32 實作當時順序就寫錯，不是後續迴歸。已修復（commit `7e343e7`）。
4. Robin 要求立刻重跑驗證、不要等下週日；Claude 一開始叫 Robin 在 Render Web Shell 執行手動同步，結果把正式 Web Service 的記憶體吃爆，觸發 Render 自動重啟（服務短暫斷線）——原因是 `_split_whole_audio()` 下載整份錄音後，`pydub` 需要把它完整解碼成原始音訊放進記憶體，一支 45 分鐘的錄音解碼後可能就逼近甚至超過 Starter 方案 512MB 的上限，跟「送不送去 Groq」無關，任何在同一個 512MB process 裡執行的地方都有一樣風險（含正式排程本身）。Robin 進一步要求不要在 Render 上跑，改在本機執行（本機記憶體遠大於 512MB，且接的是同一個 Neon 正式資料庫，效果相同）。
5. 一開始新增了 `scripts/manual_run_toeic_sync.py` 作為手動觸發用的一次性工具腳本，Robin 認為這種東西不該留在正式程式碼庫、要求 clean code，隨即移除（commit `8d72d60`），改為純粹在對話中提供一次性指令，不留任何新增檔案在 repo 裡。
6. 本機執行時一度遇到 Google Drive 下載中斷（`IncompleteRead`）疊加 Neon 連線逾時，重跑一次後成功執行完成，但 Robin 回報「他亂切」——6 段聽力題音檔全部對不上內容，代表 `_find_split_plan()` 這個「停頓長度」啟發式猜測法（模組 docstring 早已註明是 Robin 2026-08-07 已知情接受的風險項）在這份真實錄音上完全失準，不是猜錯一兩題，是全部錯。

**決策**：Robin 提出「聽力錄音本來就會念題號（Number 1、Number 2...），可以直接辨識這段文字去切」——這是比停頓長度猜測可靠得多的真實依據，因為 TOEIC Part 1/2 聽力錄音固定會口頭念出題號，Whisper 轉錄本來就會把這段話轉成文字。新增 `_find_number_marker_split_plan()`：掃描 `voice_client.transcribe_with_segments()` 回傳的逐句文字，比對「Number N」（支援阿拉伯數字與英文拼字 one～twenty）標記，找到題號對應的實際起始時間直接切割；`split_audio_by_question_count()` 改為優先呼叫這支函式，只有在轉錄文字裡找不到完整、由小到大排列的一組題號標記時（例如聽錯、口誤、或這份錄音根本沒有念題號），才退回原本的 `_find_split_plan()` 停頓長度猜測法當備援，不影響既有已通過的測試與行為。

**2026-09-07 續：Robin 追問「如果同一個數字出現兩次怎麼辦」，補上兩層防護**：初版寫法是「整份轉錄文字裡，隨便哪裡先出現這個數字就採用」，Robin 指出這樣如果題目內容本身剛好也提到某個數字（例如「gate number 5」「room number 12」），或還沒輪到的題號提前被提到，會誤判成題號標記。改成兩層防護：①`_NUMBER_MARKER_PATTERN` 從「文字裡任何地方出現『number N』就算」收緊為「整句轉錄文字幾乎只有『Number N』本身」（正則整句錨定 `^...$`，只容許結尾一個標點），排除掉內容裡順帶提到數字、但整句話不是題號播報的情況；②依題號順序、依序往後掃描，找到第 N 題的標記後，找第 N+1 題只會從第 N 題標記之後的內容繼續找，不回頭比對已用過的範圍，確保就算真的有兩句都符合「整句就是 Number N」（例如同一題重複播報兩次），也是採用照順序第一次遇到的那次。新增 2 項測試涵蓋這兩種情境。

**理由**：停頓長度只是「猜」題目邊界的間接依據，錄音裡實際念出的題號才是直接依據，理論上準確率天花板遠高於任何啟發式猜測；保留舊邏輯當備援是因為不是所有聽力素材都保證有念題號（例如 Part 3/4 共用一段對話音檔可能不會每題都報號），退回猜測法至少維持「不會完全沒有切割結果」的既有行為，不會讓沒有題號標記的素材直接卡死。

**替代方案**：完全捨棄停頓長度猜測法、只用題號標記，找不到標記直接失敗要求 Robin 手動處理（已否決，會讓沒念題號的素材完全無法自動處理，備援退回現有邏輯風險更低）；用 Gemini Vision／LLM 額外呼叫一次「請幫我判斷這是第幾題」語意理解（已否決，多一次外部 API 呼叫成本與延遲，題號標記本身已經是文字裡的明確資訊，不需要額外語意推論）。

**後果**：不需要 Migration。`src/bot/toeic.py`（新增 `_NUMBER_WORDS`、`_NUMBER_MARKER_PATTERN`（整句錨定）、`_find_number_marker_split_plan()`（依題號順序依序往後掃描），`split_audio_by_question_count()` 改為優先呼叫）已異動。新增 `tests/bot/test_toeic.py` 6 項測試（阿拉伯數字標記、英文拼字標記、標記不完整時回退 `None`、整合驗證「有標記時結果照標記走、不是照停頓猜」、內容提前提到數字不誤判、同一題重複播報不出錯）。`pytest tests/bot/test_toeic.py -q` 66 passed；全專案 `pytest tests/bot -q` 1150 passed（4 項既有 `test_job_search.py` 失敗與本次無關）；`ruff check` 通過。`monster01` 這批聽力題實際切割結果是否正確，待 Robin 下次重跑（本機或等下週日排程）後在 Telegram 實機驗收確認。

**2026-09-13 續：Robin 明確要求「不確定的題目直接跳過，不要用猜的」，移除停頓長度猜測備援**：上面 2026-09-07 的設計仍保留 `_find_split_plan()`（停頓長度啟發式）當備援——找不到完整題號標記時退回去猜。Robin 明確反對這個設計：「我覺得是這樣啦，如果是沒有把握的題目，就跳過吧，也不要用猜的，沒意義啊，所以說儲存到資料庫的只能是 100% 確定的題目」。同時 Robin 追問「目前要怎麼分辨這批是之前跑過的，這批是新的」——答案是既有的 `_is_already_processed(db, source_image_filename)` 去重機制（聽力題存的是解答照片的檔名），只要這題沒有真的成功寫進資料庫，下次同步掃到同一批素材時會自動再試一次，剛好天生適合拿來承接「這次先跳過、下次自動重試」的行為，不需要額外的重試追蹤機制。

**決策**：
1. 把 `_find_number_marker_split_plan()`（全有全無：只要有一個題號標記找不到就整批回傳 `None`）改寫為 `_find_number_marker_starts()`，回傳「有找到標記的題號 -> 起始秒數」的部分結果（`dict[int, float]`），找不到標記的題號單純不會出現在結果裡，不影響其他題號繼續往後掃描。
2. `split_audio_by_question_count()` 逐題判斷「起始邊界」與「結束邊界」是否都 100% 確定才切出該題：起始邊界＝自己的題號標記；結束邊界＝下一題（依題號排序）的標記，或者這一題是本批最後一題時直接用音檔（或 cutoff）結尾。任一邊界不確定就整題跳過，不寫進回傳的 dict。
3. 完全刪除 `_find_split_plan()`、`_segment_length_variance()`、`_split_points_for_target_length()` 這一整套停頓長度猜測邏輯與相關常數（`_INTRO_MAX_CANDIDATE_RATIO`、`_MIN_GAP_RATIO_OF_MAX`），不再是「找不到標記時的備援」，因為新設計下已經沒有任何呼叫路徑會用到它——這套邏輯本來就是模組 docstring 標註過的已知風險項，實測也證實會整批猜錯，繼續留著當死代碼不符合 clean code 原則。
4. `_process_listen_questions()` 不需要修改：它原本就是逐題檢查 `segments_by_qnum.get(qnum)`，`None` 就 `continue`，天生就能正確處理「部分題號缺席」的回傳結果。

**理由**：Robin 的判斷是對的——聽力題答錯或錯位比「這次沒有題目」影響更嚴重，因為讀者/使用者很難自己發現「這題音檔內容跟解答對不上」，但「這批這次沒有新題目、下次再試」是完全無感、可自我修復的行為。停頓長度啟發式在真實錄音上實測整批猜錯（monster01 的 6 題全部對不上），繼續保留它當備援只是「換一種方式製造錯誤資料」，不是真的降低風險。

**替代方案**：保留停頓長度猜測法但加上信心分數、只在信心夠高時採用（已否決，「信心分數」本質上還是猜測的變形，沒有解決「猜錯了使用者很難發現」的根本問題，且徒增複雜度）；找不到標記時整批（而非逐題）放棄（已否決，會讓「6 題裡只有 1 題標記缺席」這種情況也連累其他 5 題明明可以 100% 確定切出來的題目一起被跳過，不必要地降低可用題數）。

**後果**：不需要 Migration。`src/bot/toeic.py` 異動：新增 `_find_number_marker_starts()`（取代 `_find_number_marker_split_plan()`）、`split_audio_by_question_count()` 改為逐題判斷邊界確定性、完全刪除 `_find_split_plan()` 及其專屬輔助函式與常數；模組頂部 docstring 同步更新，不再提及停頓長度猜測法。`tests/bot/test_toeic.py` 異動：刪除 `_find_split_plan()`／`_segment_length_variance()`／`_split_points_for_target_length()` 的專屬測試（隨production代碼一起移除，不留死測試），`_find_number_marker_split_plan` 系列測試改寫為對應 `_find_number_marker_starts()`（含新增「標記缺席時回傳部分結果、不是整批失敗」的測試），`split_audio_by_question_count` 系列測試新增「只找得到自己標記、是最後一題時用音檔結尾當結束邊界」與「自己或下一題標記缺席時整題跳過」兩項測試，移除原本測「排除說明語音」的停頓法迴歸測試（該情境已不適用，沒有題號標記的素材現在會是「全部跳過、下次重試」而非嘗試猜測排除）。`python3 -m pytest tests/bot/test_toeic.py -q` 58 passed；全專案 `python3 -m pytest tests/bot -q` 1142 passed（4 項既有 `test_job_search.py` 失敗與本次無關，同前）；`ruff check src/bot/toeic.py tests/bot/test_toeic.py` 通過。`monster01` 這批聽力題實際切割結果（包含「哪些題目這次會被跳過、留給下次重試」）是否符合預期，待 Robin 下次重跑（本機或等下週日排程）後在 Telegram／資料庫實機驗收確認。

**2026-09-13 再續：Robin 明確要求「切不出來的題目下次排程不要再重跑」，從「下次自動重試」改成「永久跳過」**：上面的設計是「這題沒寫進資料庫，下次排程自動重試」，靠既有的 `source_image_filename` 去重機制天生支援。Robin 指出這樣設計有浪費：「我希望就是說這批跑完發現沒辦法解析成題目的部分，下次排程啟動時就不要重跑，因為沒意義啊，又很浪費時間」——因為同一份錄音再轉錄一次，Whisper 的輸出基本上是固定的，轉錄結果裡沒有的「Number N」標記不會因為多跑幾次就自己冒出來，重試注定還是失敗，只是白白浪費 Groq API 額度跟排程執行時間。

**決策**：新增 `certificate_listen_split_failures` 資料表（`src/migrations/0100_create_certificate_listen_split_failures_table.sql`），紀錄「這一題已經確認切不出 100% 確定的邊界、放棄」；`_process_listen_questions()` 掃描時新增 `_is_listen_split_already_failed()` 檢查，已經記錄過的題號直接跳過、完全不會再進入切割流程（不下載音檔、不呼叫 Groq 轉錄）；`split_audio_by_question_count()` 回傳的結果裡缺席的題號，透過新增的 `_record_listen_split_failure()` 寫入這張表。這是**永久跳過**，跟先前「沒寫進 `certificate_questions` 就會自動重試」的設計不同——曾詢問 Robin 「如果之後這份錄音本身被修正/重新上傳，要怎麼樣才會重新嘗試」，Robin 明確回答「反正就是失敗的就不必再跑了」，代表不需要額外設計「偵測素材是否已被修正」的機制，真要重試由 Robin 手動刪除這張表對應的紀錄即可。

**理由**：「自動重試」隱含的假設是「這次失敗可能只是暫時的（網路問題、API 暫時抽風），下次可能會成功」，但這裡的失敗原因是「這份錄音的轉錄文字裡根本沒有找到題號標記」，是錄音本身內容決定的，不是暫時性因素，繼續重試不會有不同結果；Robin 的判斷完全正確，符合減少浪費、programmatic 的角度來看也更誠實地反映「這題目前處理不了」的狀態，而不是每週假裝「下次可能會不一樣」。

**替代方案**：在 `certificate_questions` 或既有欄位加一個「已放棄」的旗標而非開新表（已否決，`certificate_questions` 語意是「已成功建立的題目」，混入「放棄的題目」會讓查詢與呈現邏輯都要多一層過濾，開新表語意更乾淨、也不需要動既有表結構）；記錄失敗次數、超過門檻才放棄（已否決，Robin 的判斷是「這種失敗本質上不會因為多試幾次就變好」，加上次數門檻只是拖延放棄的時間點，沒有實質效益，徒增複雜度）。

**後果**：新增 Migration `src/migrations/0100_create_certificate_listen_split_failures_table.sql`（`certificate_listen_split_failures` 表，`UNIQUE (exam_type, test_id, question_number)`）。`src/bot/toeic.py` 異動：新增 `_is_listen_split_already_failed()`、`_record_listen_split_failure()`，`_process_listen_questions()` 掃描時新增去重檢查、切割後對缺席題號記錄失敗。`tests/bot/conftest.py` 新增 `certificate_listen_split_failures` 假資料表與對應查詢條件支援。`tests/bot/test_toeic.py` 新增 `test_sync_records_failure_and_does_not_retry_question_with_missing_marker`（驗證第一次失敗會記錄、第二次同步時不會再呼叫 `voice_client.transcribe_with_segments()`、也不會重複寫入失敗紀錄）。`python3 -m pytest tests/bot/test_toeic.py -q` 59 passed；全專案 `python3 -m pytest tests/bot -q` 1143 passed（4 項既有 `test_job_search.py` 失敗與本次無關）；`ruff check` 通過。已同步更新 `docs/specs/SPEC.md`（FR-25b）與 `docs/reference/db_schema.md`（新表結構與說明）。

## 2026-11-26 [標籤：ADR 再修正] 記帳預算／體態目標確認零入口並整批移除；生日設定隱私修正＋多選提前提醒；待辦改日期區間＋行事曆；分析頁移除目標摘要

**狀態**：accepted

**背景**：2026-11 功能大幅精簡（見本文件上方多筆 ADR-33 系列條目）移除了 Telegram 選單絕大部分功能，但當時只清掉了選單按鈕與對話流程本身，背後對應的資料表與 Python 函式有一部分被誤判為「還有用」而留下來。這次重新逐一盤點，確認以下情況並一次處理：

1. `src/bot/finance.py` 的 `set_monthly_budget`／`get_monthly_budget`／`get_budget_override`／`set_budget_override`／`get_effective_monthly_budget`／`format_monthly_summary`／`check_and_push_budget_alerts`／`check_and_push_monthly_report` 與預算套用範圍相關 prompt 函式，以及 `src/bot/body.py` 的 `create_goal`／`update_goal`／`list_active_goals`／`cancel_goal`／`check_weight_goal_achieved`／`check_and_push_exercise_goal_achievements`／`check_and_push_diet_goal_achievements` 等整組「體態目標」函式，經重新確認真實（非快取的）`src/bot/commands.py`／`src/bot/router.py` 後，證實**從頭到尾沒有任何 Telegram 選單或對話流程會呼叫到這些函式**——簡化後的 Telegram 端只剩權限管理，「設定記帳預算」「設定體態目標」兩個功能的所有讀寫早就只存在於這些函式本身，是純死碼。`main.py` 的 `_check_finance_alerts()`／`_check_finance_monthly_report()`／`_check_body_goal_alerts()` 三個 `/healthz` 排程只是忠實地呼叫這些死碼，同樣一併移除。
2. `src/services/goal_parser.py`（`diet` 型體態目標用來解析 LLM 回應抽出結構化 `target_value`／`target_unit`／`target_direction`）重新 grep 確認，呼叫者只剩它自己的測試檔案，確認零生產呼叫者，一併刪除。
3. `src/services/app_analytics.py::body()` 原本會查詢 `body_goals` 表、組成 `goals`／`goal_summary` 回給 Mobile App 分析頁，隨 `body_goals` 表移除一併拿掉；`finance()` 本來就沒有這兩個欄位（印證 Mobile App 端讀取 `data.goal_summary`／`data.goals` 落在 `undefined` 上是純前端 bug，見下方第 6 點）。
4. `src/services/app_analytics.py::_important_day_summaries()`／`_notifications_for_user()` 原本會額外查詢 `users` 表的 `birthday` 欄位（migration 0028，FR-53 舊設計）混進首頁「重要日子」清單——這個欄位本身早已沒有任何寫入路徑（新版「生日設定」改用 `important_days` 表），但查詢邏輯是撈「所有人」的 `birthday`，等於**每個人的首頁都看得到全家人的生日**，是隱私外洩，不只是死碼問題。改為只用 `AppImportantDayService(...).list_for_user()`（已正確用 `user_id` 隔離）；`_notifications_for_user()` 同步改用 `important_days` 搭配 `check_and_push_birthdays()` 寫入的 `birthday_important_day_{id}_offset_{offset}` key 判斷今天是誰的生日，首頁通知只取 `offset == 0`（當天）這則。
5. 生日提醒原本只能「當天」推播一次，Robin 要求可複選提前 14／7／3 天或當天提醒；`important_days` 新增 `remind_offsets INTEGER[] NOT NULL DEFAULT '{0}'`，`check_and_push_birthdays()` 逐一走訪選定天數各自判斷與去重（`notification_key` 帶 `offset`，互不影響）。
6. 待辦事項原本只能設定單一提醒時間點（`remind_at`，固定早上 09:00），Robin 希望能選「日期區間」並搭配行事曆 UI 顯示國定假日／補班；改成 `remind_start_date`／`remind_end_date` 兩個日期欄位（單日待辦＝兩者相同），推播固定改成「第一天台灣時間 08:30」；新增 `GET /api/app/calendar?year=&month=` 端點（沿用既有 `src/services/taiwan_calendar.py`），Mobile App 新增 `TodoCalendarPicker` 共用元件（沿用 `DateRangeFilter.tsx` 的 range-select 寫法但更精簡）取代原本的純文字日期輸入框。
7. Mobile App 分析頁（`mobile/app/analytics/[module].tsx`）的 `TopGoalSummary`／`GoalSummaryCard`（`mobile/src/components/AnalyticsShared.tsx`）同步移除——體態分析頁原本讀 `body_goals` 衍生的 `data.goals`／`selectGoal()`，記帳分析頁原本讀 `data.goal_summary`／`data.goals`，但 `finance()` 從來就沒有這兩個欄位，這正是 Robin 回報「記帳分析頁偶爾空白」的根因（讀取 `undefined.某欄位` 導致 render 丟例外）；體態／記帳兩頁的目標摘要卡片與體重/運動目標虛線一併移除，`AnalyticsShared.tsx` 整個檔案刪除（移除後已無其他呼叫者）。
8. Mobile App 登入頁移除「保持登入 30 天」勾選框：`login.tsx`／`AuthContext.tsx`／`authApi.ts` 的 `login()` 固定視為已勾選（一律傳 `true`），不再讓使用者選擇。

**決策**：
- 新增 3 份 Migration：`0104_drop_dead_budget_and_body_goal_features.sql`（`DROP TABLE budget_overrides`／`body_goals`，`ALTER TABLE users DROP COLUMN` 移除 `monthly_budget`／`budget_alert_50_sent_month`／`budget_alert_80_sent_month`／`finance_monthly_report_sent_month`／`birthday` 共 5 欄）、`0105_add_remind_offsets_to_important_days.sql`（新增 `remind_offsets`）、`0106_todo_remind_date_range.sql`（三段式安全改欄位：新增可為 NULL 的 `remind_start_date`／`remind_end_date`→回填既有資料→`SET NOT NULL`→移除 `remind_at`，避免中途失敗留下半套 schema）。
- `src/bot/finance.py`／`src/bot/body.py` 移除上述死碼函式與常數，模組 docstring 補充說明移除理由與依據；`src/bot/important_days.py` 擴充多選提前提醒；`src/bot/todo.py` 改用日期區間＋固定 08:30 推播；`main.py` 移除三個死碼排程呼叫、新增 `/api/app/calendar` 藍圖註冊。
- `src/services/app_analytics.py`／`src/services/app_important_days.py`／`src/services/app_todo.py` 對應調整；新增 `src/api/app_calendar.py`。
- Mobile App：`login.tsx`／`AuthContext.tsx`／`authApi.ts`（移除勾選框）、`important-days.tsx`（多選提前提醒 UI）、`todo.tsx`＋新增 `TodoCalendarPicker.tsx`（日期區間＋行事曆）、`analytics/[module].tsx`＋移除 `AnalyticsShared.tsx`（移除目標摘要）、`analyticsApi.ts`（對應型別調整，新增 `getCalendarMonth()`）。

**理由**：死碼留在生產程式碼裡會持續增加維護負擔與誤導（後來者容易誤以為還在使用），且這次意外發現其中一處（`users.birthday`）不只是死碼、還是正在發生的隱私外洩，驗證了「定期重新盤點、而非只信任舊有標記」的必要性；生日多選提醒與待辦日期區間都是 Robin 實際提出的功能需求；移除目標摘要卡片同時修掉了記帳分析頁的既有 bug，一次處理比分開排程更有效率。

**替代方案**：保留 `budget_overrides`／`body_goals` 表與函式但standby不呼叫（已否決，Robin 傾向乾淨程式碼、且重新啟用時這些需求本來就該重新設計而非直接復用舊邏輯）；`users.birthday` 只修查詢條件（加上 `WHERE user_id = 本人`）不整欄刪除（已否決，欄位本身已無任何寫入路徑，留著只是混淆視聽，不如直接移除並改用已經正確隔離權限的 `important_days`）。

**後果**：`src/migrations/0104_drop_dead_budget_and_body_goal_features.sql`／`0105_add_remind_offsets_to_important_days.sql`／`0106_todo_remind_date_range.sql` 三份新 Migration。程式碼異動詳見本次 commit 的完整檔案清單（`src/bot/finance.py`／`body.py`／`important_days.py`／`todo.py`、`src/services/app_analytics.py`／`app_important_days.py`／`app_todo.py`、新增 `src/api/app_calendar.py`、`main.py`，以及 Mobile App 對應檔案）。測試同步更新：`tests/bot/test_finance.py`／`test_body.py` 移除死碼對應測試、`tests/bot/test_todo.py` 改寫為對應新 schema、`tests/bot/test_important_days.py` 新增多選提前提醒測試、`tests/services/test_app_analytics.py`／`test_app_todo.py`／`test_app_important_days.py` 同步調整、`tests/test_main.py` 移除死碼排程測試、新增 `tests/api/test_app_calendar.py`。`python3 -m pytest -q` 501 passed；`python3 -m ruff check .`（含 `src/`／`tests/`／`main.py`）本次異動的所有檔案全過（既有 `src/services/app_auth.py`／`tests/api/test_app_auth.py`／`tests/submodules/newsfeed/test_client.py` 的既有 `UP017` 提示屬本次修改範圍外的既存程式碼，未異動）；Mobile App `npm run typecheck`（`tsc --noEmit`）零錯誤。`docs/reference/db_schema.md`／`docs/specs/PROGRESS.md` 同步更新。尚未 commit，等協調端確認。

## 2026-11-26（第三度修正）dashboard() 待辦子查詢再度殘留已改名欄位，補強回歸測試

**狀態**：accepted

**背景**：migration 0106 把 `todos.remind_at` 改名為 `remind_start_date`／`remind_end_date`，但
`src/services/app_analytics.py::dashboard()` 裡算「今日待辦數」的子查詢沒有跟著改，部署後立刻
production 噴 `psycopg2.errors.UndefinedColumn: column "remind_at" does not exist`，Mobile App 首頁
再次無法載入——這是同一個檔案、同一個子查詢第二次因為欄位改名/刪除而出事（第一次是 2026-11-25
`due_at`／`status`，這次是 `remind_at`）。

**決策**：子查詢改成 `%s BETWEEN remind_start_date AND remind_end_date`（待辦現在支援日期區間，
用 BETWEEN 而不是等號比對，也一併修正了語意——日期落在待辦區間內都該算進今日待辦數，不是只有
`remind_start_date` 剛好等於今天）。同時在 `tests/services/test_app_analytics.py` 新增
`test_dashboard_sql_does_not_reference_dropped_todo_columns()`，直接斷言 `dashboard()` 實際送出的
SQL 字串不含 `due_at`／`status = 'pending'`／`remind_at` 這些已知被刪除或改名的欄位，防止同一種
bug第三次發生——既有的 `FakeDatabase` 只用 marker 字串比對回傳假資料，不會驗證 SQL 本身的欄位
名稱，這正是前兩次都沒被測試抓到的根本原因。

**理由**：`dashboard()` 這個方法裡用原始 SQL 字串硬寫欄位名稱，每次改 `todos` schema 都容易漏改，
且現有測試架構的盲點（fake row injection 不驗證 SQL 本身）讓這類 bug 很容易連續發生；加上一個
檢查「不該出現的欄位名稱」的輕量回歸測試，成本很低但能直接防堵這個已經發生兩次的問題類型。

**後果**：`src/services/app_analytics.py`、`tests/services/test_app_analytics.py` 異動。
`python3 -m pytest -q` 513 passed；`ruff check` 乾淨。

## 2026-11-26（同日追加）補回父親節／母親節／中秋／端午推播

**背景**：Robin 確認待辦事項推播已經不再帶時分（上述第 6 點已處理，舊訊息是 push 前的舊碼殘留，不需額外修正），並提問母親節/父親節/中秋/端午目前是否還有推播——查證後確認「農曆節日推播」整個隨 2026-11 大瘦身移除，目前完全沒有任何節日提醒。

**決策**：新增 `src/bot/national_holidays.py`，補回四個全家共用的固定節日推播（不像生日設定是每人各自建立，這裡是推播給全體已綁定使用者）：
- 父親節（國曆 8/8，固定日期）、母親節（5 月第二個星期日，用日期運算直接算）：提前 7 天＋當天各推播一次，不需要使用者設定、不可自訂，邏輯固定。
- 中秋節／端午節：只在當天推播（不提前），日期借用既有 `src/services/taiwan_calendar.py`（政府行政機關辦公日曆服務，`name` 欄位本來就含「中秋節」「端午節」等官方名稱）查當年實際國曆日期，不自己重算農曆。

推播去重沿用既有 `important_notifications_log`（`notification_key` + `year` 唯一），key 格式 `holiday_{slug}_offset_{offset}`。`main.py` 新增 `_check_national_holidays()` 排程，跟其餘 `/healthz` 背景檢查同一模式（try/except 包住、不需要 `ROBIN_TELEGRAM_TOKEN`）。

**理由**：Robin 實際使用後發現節日提醒完全消失，這四個是台灣家庭最常見、影響最大的提醒情境，且父親節/母親節/中秋/端午都是「全家共用」而非個人設定，邏輯固定、不需要額外 UI，值得直接補回而非等後續版本。

**後果**：新增 `src/bot/national_holidays.py`、`tests/bot/test_national_holidays.py`（9 項測試，涵蓋日期計算、提前/當天推播、去重、農曆節日比對）；`main.py` 新增排程註冊。不需要新 migration（沿用既有 `important_notifications_log` 表，無 CHECK 約束限制 key 格式）。`python3 -m pytest -q` 510 passed；`ruff check` 乾淨。已 commit（詳見 PROGRESS.md）。

**2026-11-26 再追加**：Robin 指出「行事曆如果有標注的節日，理論上都會推播吧」，發現上面的實作其實寫死只比對「中秋」「端午」兩個關鍵字，並沒有真的涵蓋政府行事曆上所有有名稱的國定假日（春節、清明、國慶日、228 等都不會推播）。確認 Robin 要「行事曆上標注有名稱的國定假日都推播」後，把 `check_and_push_lunar_holidays()` 改寫成 `check_and_push_calendar_holidays()`：不再寫死關鍵字清單，改成掃描當天行事曆資料，只要 `is_holiday=True`、`holiday_category` 不是單純的「星期六、星期日」（`taiwan_calendar.py` 為了行事曆顯示方便合成的週末資料，不是政府行事曆本身標注的假日）、且 `name` 有值，就當天推播一次；去重 key 改用 `holiday_calendar_{日期}`（日期本身已唯一，不需要額外帶節日名稱）。父親節／母親節仍維持固定日期＋提前 7 天的獨立邏輯不受影響。新增 2 項測試（任意命名國定假日都會推播、純週末不推播），`tests/bot/test_national_holidays.py` 共 11 項測試全過；`python3 -m pytest -q` 512 passed；`ruff check` 乾淨。

## 2026-11-26（再次追加）首頁改行事曆、修復刪除按鈕失效、生日推播對象可選

**狀態**：accepted

**背景**：Robin 一次提出三件事：(1) 首頁「重要通知」卡片希望換成行事曆，比照很久以前的舊版樣式——
週休二日／國定假日數字亮紅色、平日黑色，且月曆每個日期下方要能顯示當天的待辦事項／生日／國定假日
名稱小字提示，並支援左右翻頁看上個月/下個月；(2) 發現 Mobile App 好幾個模組的「刪除」按鈕點了沒
反應，只有「編輯」正常；(3) 生日設定要能選擇推播對象：僅限自己／自行選擇特定人／所有人都推播
（Robin 確認「自行選擇」模式完全照勾選名單走，建立者沒勾自己就不會收到）。

**排查**：
1. 刪除按鈕根因：`mobile/app/todo.tsx`、`mobile/app/important-days.tsx` 的刪除確認用的是 React
   Native 原生 `Alert.alert(標題, 內容, [按鈕陣列])`，這個多按鈕互動在 Expo Web（本專案實際部署的
   Web 版）上不可靠，「確認後才真正刪除」這個 callback 常常不會被觸發；`mobile/app/analytics/
   [module].tsx` 本來就沒用 `Alert.alert`，而是自訂 `Modal` 彈窗確認，在 Web 上沒有這個問題——這正
   是 Robin 觀察到「記帳/體態分析頁沒事，待辦/生日設定有事」的差異來源。全專案搜尋確認只有這兩個
   檔案用了 `Alert.alert` 做刪除確認。
2. 首頁行事曆所需資料全部已存在，不需要新增聚合用的後端 API：`GET /api/app/calendar?year=&month=`
   （國定假日／週末標記）、`GET /api/app/todos`（含 `remind_start_date`／`remind_end_date`）、
   `GET /api/app/important-days`（含 `birth_month`／`birth_day`）。
3. 生日推播對象原本固定只推給建立者本人（`row["user_id"]`），需要依設定分流到不同收件人清單。

**決策**：
1. `mobile/app/todo.tsx`、`mobile/app/important-days.tsx` 的刪除確認改成跟 `analytics/[module].tsx`
   相同的自訂 `Modal` 確認彈窗（新增 `deleteTarget` state 取代原本直接呼叫 `Alert.alert`），刪除流程
   本身（5 秒可復原、`pendingDeletion`/`undoDelete`）完全不動，只換掉觸發確認的 UI。
2. 新增 `mobile/src/components/HomeCalendar.tsx`：用既有依賴 `react-native-calendars`（沿用
   `TodoCalendarPicker.tsx` 的 `dayComponent` 自訂寫法），月曆上方用其內建的月份切換箭頭支援左右
   翻頁；每個日期下方小字疊加顯示國定假日名稱、生日（依 `birth_month`/`birth_day` 比對，不比較
   年份）、待辦事項內容（依 `remind_start_date`～`remind_end_date` 區間比對，多筆只顯示第一筆＋
   「等 N 筆」）；待辦與生日清單資料量小，一次整包抓取後在前端依月份／日期篩選，不要求後端多做
   按月篩選的參數。`mobile/app/home.tsx` 移除「重要通知」卡片，改放 `<HomeCalendar />`。後端
   `src/services/app_analytics.py::dashboard()` 回傳的 `important_days` 欄位（`_important_day_
   summaries()`）已無任何呼叫端，一併刪除；`notifications` 欄位（生日快樂訊息，`_notifications_
   for_user()`）是不同的東西，保留不動。
3. 新增 migration `0107_add_audience_to_important_days.sql`：`important_days` 新增
   `audience_mode TEXT NOT NULL DEFAULT 'self' CHECK (audience_mode IN ('self','selected',
   'everyone'))`、`audience_user_ids INTEGER[] NOT NULL DEFAULT '{}'`，預設值等同目前行為（只推給
   建立者本人），不影響既有資料。`src/services/app_important_days.py` 新增 `_parse_audience()` 驗證
   （`selected` 模式至少一筆、且每個 id 必須是真實存在的 `users.id`）。`src/bot/important_days.py::
   check_and_push_birthdays()` 新增 `_resolve_recipient_telegram_ids()`，依 `audience_mode` 決定
   收件人：`self` 維持只推給建立者；`everyone` 推給全體已綁定 Telegram 的使用者（比照
   `national_holidays.py::_broadcast()` 的寫法）；`selected` 只推給 `audience_user_ids` 列出的
   `users.id`（完全照勾選名單，不自動包含建立者本人）。`mobile/app/important-days.tsx` 的
   `BirthdayModal` 新增三選一「推播對象」區塊，選「自行選擇」時展開 `family_users()` 清單
   （`getBirthdays()` 原本就有回傳 `users` 欄位，只是前端之前沒讀取，這次一併補上型別與讀取）。

**理由**：首頁改行事曆是 Robin 回想起舊版體驗明確要求的功能；刪除按鈕是跨模組一致的既有 bug，
修法已有現成可行範例（`[module].tsx`），直接套用最省事也最一致；生日推播對象是 Robin 先前就提過
但一直沒排進來的需求，這次一次處理。三者互不衝突、可以同一批次實作完成。

**後果**：新增 `mobile/src/components/HomeCalendar.tsx`、`src/migrations/0107_add_audience_to_
important_days.sql`；異動 `mobile/app/{home,todo,important-days}.tsx`、
`mobile/src/services/analyticsApi.ts`、`src/services/app_analytics.py`、
`src/services/app_important_days.py`、`src/bot/important_days.py`、`tests/bot/conftest.py`（補
`FakeCloudSQLClient` 的 where 條件支援）。測試新增：`tests/bot/test_important_days.py` 3 項（三種
推播對象模式）、`tests/services/test_app_important_days.py` 6 項（audience 驗證）；
`tests/services/test_app_analytics.py` 移除 `important_days` 欄位相關斷言。全專案
`python3 -m pytest -q` 521 passed；`ruff check .` 乾淨；Mobile `npx tsc --noEmit` 零錯誤。文件同步：
`docs/specs/SPEC.md`（待辦事項／生日設定章節更新，新增「國定假日推播」章節補上先前漏記的
`national_holidays.py` 規格）、`docs/reference/db_schema.md`（`important_days` 新增 `0107` 欄位）、
`docs/reference/api_schema.md`（補上先前漏記的待辦與行事曆端點、更新 dashboard／important-days
說明）、`docs/reference/mobile-app-ux.md`（首頁說明改為行事曆）。尚未 commit，待 Robin 確認。

## 2026-11-26（第三次追加）行事曆色彩閃爍修正、數字下方小字改成「未來一週注意事項」區塊、推播對象改顯示真實姓名

**狀態**：accepted

**背景**：Robin 實機使用上一批（首頁行事曆／生日推播對象）後回報三個體感問題：①行事曆（含首頁與
待辦新增頁）打開當下會先看到數字全部黑色，過一下子國定假日資料載入完才變紅色，不喜歡這種分階段
跳動；②首頁行事曆數字下方的小字注記（待辦/生日/假日名稱）太擠，待辦內容字數一多根本看不清楚；
③生日設定「自行選擇」推播對象的清單只顯示 `user01`／`user02` 這種流水號，完全看不出對應到誰。

**決策**：
1. 色彩閃爍：根因是 `HomeCalendar.tsx`／`TodoCalendarPicker.tsx` 都是先渲染行事曆（此時國定假日
   資料還沒拉回來，數字預設黑色），等 `GET /api/app/calendar` 回來才重新渲染變色。改成：顯示行事曆
   前先確認該月份資料已經拉回來（用 `loadedMonths: Record<month, boolean>` 追蹤），沒拉到就先顯示
   讀取中圈圈，資料到齊後才一次顯示整個月曆，不會有分階段變色的過程；月份切換（左右翻頁）時同理。
2. 首頁行事曆數字下方完全移除小字，改成行事曆正下方新增一個「未來一週注意事項」區塊，只看未來 7
   天（含今天），逐日列出當天的國定假日名稱、生日、待辦事項完整內容（不截斷），沒有任何項目的日子
   不顯示；`TodoCalendarPicker.tsx`（新增待辦用的行事曆）比照拿掉數字下方的國定假日名稱小字，一樣
   只靠數字顏色分辨。
3. `AppImportantDayService.family_users()` 原本只回傳 `role`／`user_id`（流水號），新增
   `display_name` 欄位，依序取 `nickname`（個人暱稱）／`family_title`（家庭稱謂）／`role`（舊欄位
   相容）／`user_id` 第一個非空值；Mobile App「自行選擇」清單改顯示 `display_name`。

**理由**：三項都是既有功能的體感微調，不涉及資料結構或商業邏輯變更（行事曆本身能不能用、生日推播
邏輯本身都沒有改變），純粹是 UI 呈現方式修正，Robin 當場指出明確問題與想要的呈現方式，不需要額外
討論方案。

**後果**：異動 `mobile/src/components/HomeCalendar.tsx`、`mobile/src/components/
TodoCalendarPicker.tsx`、`mobile/app/important-days.tsx`、`mobile/src/services/analyticsApi.ts`、
`src/services/app_important_days.py`。不需要新 migration。全專案 `python3 -m pytest -q` 521
passed，`ruff check .` 乾淨，Mobile `tsc --noEmit` 零錯誤。`docs/specs/SPEC.md` FR-31c 同步修正。
尚未 commit，待 Robin 確認。

## 2026-11-26（第四次追加）首頁行事曆標示今天、生日推播對象改顯示全名

**狀態**：accepted

**背景**：Robin 提出最後兩件事：①首頁行事曆希望比照待辦新增頁的行事曆，把「今天」用框起來的
綠色圓形色塊標示出來；②生日設定「自行選擇」推播對象原本改顯示暱稱/家庭稱謂後，Robin 指出暱稱
可能重複、無法分辨真實身份——例如弟媳（羽璇）的父母跟弟弟（阿佑）這邊的媽媽都被稱作「媽媽」，
用暱稱／家庭稱謂完全無法分辨是哪一位；要求改用全名，並提供目前帳號對應表：

- Robin → 馬承安
- 羽璇 → 廖羽璇
- 阿佑 → 范宗佑
- 媽媽 → 范麗芳

**決策**：
1. `HomeCalendar.tsx` 的 `dayComponent` 新增 `isToday` 判斷（比對 `todayIsoDate()`），今天這格
   套用圓形 `colors.primary`（偏綠）背景色塊，文字改白色以維持對比；週末／國定假日紅字規則在今天
   以外的日期維持不變（若今天剛好是假日，優先套用今天的綠色色塊，不疊加紅字）。
2. 新增 `users.full_name`（migration `0108`），`src/bot/auth.py::create_user_and_invite()` 新增
   必填 `full_name` 參數；`src/bot/commands.py` 權限管理「建立使用者」流程在「家庭稱謂」與「暱稱」
   之間新增一題「全名」（必填，不可跳過、不可空白），一併寫入 `users`。
   `AppImportantDayService.family_users()` 回傳的 `display_name` 改優先取 `full_name`，只有既有
   使用者尚未補齊全名時才依序退回 `nickname`／`family_title`／`role`／`user_id`。既有 4 筆資料
   嘗試依 Robin 提供的對應表、用現有 `nickname`／`family_title`／`role` 比對自動回填；比對不到的
   維持 `NULL`，之後由 Owner 透過 Telegram 權限管理（目前的流程只能在建立新使用者時問，既有使用者
   要補登全名需另外處理，暫無編輯既有使用者資料的入口，留待之後有需要再補）。

**理由**：今天的標示讓首頁行事曆更容易一眼看到目前日期在哪；全名改法是為了解決一個已經實際發生
的身份混淆問題（同一稱謂對應不同人），直接要資料庫多存一個精確欄位最乾淨，不需要額外設計消歧義
UI。

**後果**：新增 migration `0108_add_full_name_to_users.sql`。異動 `mobile/src/components/
HomeCalendar.tsx`、`src/bot/auth.py`、`src/bot/commands.py`、`src/services/app_important_days.py`；
測試新增/更新 `tests/bot/test_auth.py`（3 項補 `full_name` 參數）、`tests/bot/test_commands.py`
（新增 2 項：詢問全名、拒絕空白全名）、`tests/bot/test_router.py`（補全名步驟）、
`tests/services/test_app_important_days.py`（1 項：`display_name` 優先序）。全專案
`python3 -m pytest -q` 524 passed，`ruff check .` 對本次異動檔案全過（`src/bot/auth.py` 既有的
6 項 `UP017` 屬本次未異動的既存程式碼），Mobile `tsc --noEmit` 零錯誤。`docs/specs/SPEC.md`
FR-4／FR-4a／FR-31c 同步更新；`docs/reference/db_schema.md`／`api_schema.md` 同步。既有 4 筆使用者
資料的 `full_name` 實際回填結果需要 Robin 在 migration 套用後自行到後台核對一次，確認比對邏輯真的
對上正確的人。尚未 commit，待 Robin 確認。

## 2026-11-26（第五次追加）生日設定「推播對象」清單版面擠壓修正

**狀態**：accepted

**背景**：Robin 回報新增生日時，選「自行選擇」推播對象展開家人清單後，版面太擠，底部「取消／確認」
按鈕會跟家人姓名清單重疊在一起。

**根因**：`mobile/app/important-days.tsx` 的 `styles.field`（`{ flex: 1, gap: 7 }`）原本是設計給
「月」「日」兩個欄位在同一個水平 `row` 裡平均分配寬度用的，但「提前提醒」「推播對象」兩個區塊
是直接包在垂直排列的 `ScrollView` 內容裡使用同一個 `styles.field`；`flex: 1` 的子元素在高度不受
限制（`ScrollView` 內容高度是自動撐開的）的垂直容器裡會搶佔「剩餘空間」的計算方式失準，導致底下的
確認／取消按鈕區塊疊到清單上面。

**決策**：新增 `styles.fieldBlock`（`{ gap: 7 }`，沒有 `flex: 1`）專門給垂直排列、單獨佔一行的
區塊（姓名欄位、提前提醒、推播對象）使用；`styles.field`（保留 `flex: 1`）只給「月」「日」這種
在水平 `row` 裡要平分寬度的情境使用，`Field` 元件改為可傳入 `style` 覆寫，呼叫端依情境各自指定
正確的樣式。

**後果**：異動 `mobile/app/important-days.tsx`。純 UI 樣式修正，不涉及資料或邏輯；Mobile
`tsc --noEmit` 零錯誤，全專案 `python3 -m pytest -q` 524 passed（本次無 Python 異動）。尚未
commit，待 Robin 確認。

## 2026-11-26（第六次追加）待辦事項提前提醒

**狀態**：accepted

**背景**：Robin 問「代辦事項目前是當天才會通知嗎？還是說其實有提前通知呢？」，確認待辦目前只有
當天（`remind_start_date` 當天台灣時間 08:30）推播，沒有提前通知選項，不像生日設定已經有
`remind_offsets` 可複選提前天數。Robin 接著明確要求：「待辦事項這邊的提前通知邏輯，跟生日設定的
邏輯是一模一樣的，只是說它不需要有這個設定推播對象的功能，它一律就是僅限自己……國定年假一樣，就
維持在當天才會通知。」

**決策**：
1. `todos` 新增 `remind_offsets INTEGER[] NOT NULL DEFAULT '{0}'`（migration `0109`），複選選項
   與驗證規則（只允許 `{0,3,7,14}` 的非空子集合）完全比照 `important_days.remind_offsets`。
2. 待辦是一次性（非每年重複）事件，不像生日有「年份」概念，不能沿用生日那套以
   `important_notifications_log`（`notification_key` + `year`）去重的年度機制；改為新增
   `reminded_offsets_sent INTEGER[] NOT NULL DEFAULT '{}'` 直接記錄「這筆待辦已經推播過的
   offset」，取代舊的單一時間戳 `reminded_sent_at`（已確認該欄位純粹內部去重用途，沒有任何
   API/Mobile 端讀取，可安全汰換）。新增／編輯待辦時重置這個欄位，讓新日期重新走一輪完整的
   提前提醒。
3. **明確不做**推播對象選擇：`check_and_push_reminders()` 推播對象固定是這筆待辦的 `user_id`
   （建立者本人），不像生日的 `audience_mode`/`audience_user_ids`，Mobile `TodoModal` 也不新增
   對應 UI。
4. 國定假日推播（`src/bot/national_holidays.py`）維持完全不變，仍然只在當天推播，Robin 已明確
   確認不需要調整。

**後果**：異動 `src/migrations/0109_todo_remind_offsets.sql`（新）、`src/services/app_todo.py`
（新增 `_parse_remind_offsets()`／`_validate()`／`_serialize()` 帶入 `remind_offsets`，編輯時重置
`reminded_offsets_sent`）、`src/bot/todo.py`（`check_and_push_reminders()` 改成針對每筆待辦的每個
`remind_offsets` 分別計算「`remind_start_date` - offset == 今天」，去重用
`reminded_offsets_sent`）、`mobile/app/todo.tsx`（`TodoModal` 新增「提前提醒」chip 複選區塊，
卡片列表新增提前提醒摘要文字，邏輯與元件風格直接比照 `important-days.tsx` 的
`REMIND_OFFSET_OPTIONS`/`toggleOffset`）、`mobile/src/services/analyticsApi.ts`
（`TodoItem`/`createTodo`/`updateTodo` 新增 `remind_offsets` 欄位）。

測試新增/更新：`tests/bot/test_todo.py`（`_row()` helper 補 `remind_offsets`/`reminded_offsets_sent`
欄位、既有測試改用 `reminded_offsets_sent` 斷言、新增提前提醒 offset 測試）、
`tests/services/test_app_todo.py`（新增 `remind_offsets` 驗證測試：合法複選、非法 offset 報錯、
空陣列報錯）。全專案 `python3 -m pytest -q` 528 passed，`ruff check .` 對本次異動的 Python 檔案
全過，Mobile `tsc --noEmit` 零錯誤。`docs/specs/SPEC.md` FR-32／FR-32a、
`docs/reference/db_schema.md`／`api_schema.md` 同步更新。尚未 commit，待 Robin 確認。

## 2026-11-27 待辦事項新增入口改到首頁、列表頁改「已過期／進行中」頁籤

**狀態**：accepted

**背景**：Robin 回報首頁「待辦事項」卡片無論點卡片本體或點卡片上的「新增待辦」按鈕，都只是導向
待辦事項列表頁，還要在列表頁再按一次「新增待辦」才會真的跳出新增表單，路徑繞了一圈；另外列表頁
把所有填過日期的待辦（含已經過去的）全部塞在同一個清單裡，看起來很亂。

**決策**：
1. 首頁「待辦事項」卡片的「新增待辦」按鈕改成直接導向 `/todo?action=new`；`todo.tsx` 偵測到
   `action=new` 查詢參數時，進頁當下自動打開新增表單彈窗（只觸發一次，避免返回頁面殘留參數又
   重複彈出）。卡片本體（非按鈕區域）維持現狀，單純導向列表頁本身，不自動開表單。
2. 列表頁本身移除「新增待辦」按鈕（新增動作只保留首頁這一個入口）。
3. 列表頁改成「進行中」／「已過期」兩個頁籤：以 `remind_end_date`（日期區間的最後一天）跟今天
   比較，`remind_end_date < 今天` 歸「已過期」，`remind_end_date >= 今天`（含今天與未來）歸
   「進行中」，預設顯示「進行中」。日期區間待辦只要還沒整段結束就算進行中，不會因為起始日已過就
   被誤判過期；純前端篩選既有清單，不另外呼叫 API。

**後果**：異動 `mobile/app/home.tsx`（「新增待辦」按鈕導頁參數）、`mobile/app/todo.tsx`
（`useLocalSearchParams` 偵測 `action=new` 自動開表單、移除新增按鈕、新增頁籤 UI 與篩選邏輯）。
純前端變更，不涉及後端或資料庫。全專案 `python3 -m pytest -q` 528 passed（本次無 Python 異動），
Mobile `tsc --noEmit` 零錯誤。`docs/specs/SPEC.md` FR-31d 同步新增。尚未 commit，待 Robin 確認。


## 2026-11-28 生日設定改為全家共用清單；待辦事項新增「常態性（每月固定一天）」類型

**狀態**：accepted

**背景**：Robin 幫媽媽安裝設定好 Mobile App 後實機測試，發現兩個問題：(1) 生日設定頁在媽媽的帳號下
完全看不到任何人，但 Robin 自己已經設定好全家人的生日；(2) 代辦事項只有「某個日期（或區間）」的
一次性提醒，但信用卡、車貸這類每個月固定某一天要繳費的待辦，不想每次都手動新增一筆。

**決策（生日設定共用）**：生日設定本來就是「幫全家人記住生日、彼此都該看得到」的功能，不應該因為
是誰建立的就互相看不到；改成回傳全部使用者建立的生日，不分建立者，`can_edit` 仍只給建立者本人
（非建立者看到的卡片維持唯讀，Mobile `important-days.tsx` 既有的「由其他家人建立，僅能查看」文字
因此第一次真正顯示出來）。

**決策（待辦常態性類型）**：採用 Robin 認可的最簡設計——新增 `recurrence_type`（`once`／`monthly`）
欄位，`monthly` 類型只需指定 `recurrence_day`（每月固定第幾天，1～31），不提供日期區間、不提供
結束日期概念（永遠重複，刪除才會停止），該月天數不足時退回當月最後一天（比照生日 2/29 的既有慣例）；
提前提醒（`remind_offsets`）邏輯跟一次性待辦完全共用。`monthly` 待辦因為每個月都要重複推播，無法
沿用一次性待辦的 `reminded_offsets_sent`（只能記一次），改沿用生日設定那套
`important_notifications_log`，把 `year` 欄位借用存「年份*100+月份」當去重鍵。Mobile 列表頁的
「已過期／進行中」頁籤只套用在 `once` 類型，`monthly` 一律歸在「進行中」（因為它不會過期）。
首頁「今日待辦」計數與「未來一週注意事項」週提醒區塊一併更新以支援 `monthly` 類型，確保既有 UI
介面對新類型的呈現一致。

**後果**：新增 migration `0110_todo_recurrence.sql`；`src/services/app_important_days.py::list_for_user()`
移除建立者過濾；`src/services/app_todo.py`／`src/bot/todo.py`／`src/services/app_analytics.py`／
Mobile `todo.tsx`／`HomeCalendar.tsx`／`analyticsApi.ts` 均配合調整。全專案
`python3 -m pytest -q` 540 passed，`ruff check` 乾淨，Mobile `tsc --noEmit` 零錯誤。
`docs/specs/SPEC.md` FR-4e（性別，見 debug ADR）、FR-53g、FR-31e 同步新增。尚未 commit，待 Robin 確認。


## 2026-12-13 待辦事項再新增「每年固定一天」與「每月固定第N個星期幾」兩種常態性類型

**狀態**：accepted

**背景**：Robin 提出除了既有「每月固定一天」之外，還想要兩個新選項：(1) 常態性「每年固定一天」
（例如每年固定繳某筆年費的月/日）；(2) 常態性「每月固定第N個星期幾」（例如每月第一個禮拜六），
用法比照母親節「每年5月第二個禮拜日」的概念舉例，但只是用來說明「第N個星期幾」這個概念，不是
要求真的做「每年固定第N個星期幾」這種年＋序數星期幾的複合類型。

**決策**：確認範圍後（透過 `AskUserQuestion` 二次確認，Robin 回覆「兩個都做」），兩個新類型都要
實作，但排除以下兩項 Robin 明確表示沒必要的延伸：①「每年固定第N個星期幾」（母親節字面上的複合
類型）；②「每月最後一個星期幾」的序數選項（Robin 認為跟「選第一個」重複，沒必要，而且每個月至少
28 天，1~4 的序數範圍內一定存在對應的星期幾出現次數，不會有「缺漏需要退回」的情況，跟生日 2/29
需要退回處理的狀況不同）。

最終設計：`recurrence_type` 擴充為 `once`／`monthly`／`yearly`／`monthly_weekday` 四種。
`yearly` 新增 `recurrence_month`（1~12）欄位，搭配既有 `recurrence_day`（1~31）組成「每年固定
月/日」，天數超出當月實際天數時退回當月最後一天（比照生日 2/29）。`monthly_weekday` 新增
`recurrence_weekday`（0=星期日～6=星期六，對齊 PostgreSQL `EXTRACT(DOW FROM date)` 慣例，Python
端用 `(date.weekday() + 1) % 7` 換算）與 `recurrence_week_ordinal`（1~4，當月第幾個該星期幾）。
兩種新類型同樣沒有日期區間概念、提前提醒邏輯與既有類型完全共用。推播去重：`yearly` 比照生日用
純年份當去重鍵（一年只推一次）；`monthly_weekday` 比照既有 `monthly` 用「年份*100+月份」當去重鍵
（每個月重新推播一次）。

**後果**：新增 migration `0111_todo_recurrence_yearly_and_weekday.sql`；
`src/services/app_todo.py`（新增三個解析函式、`_RECURRING_DEFAULTS` 共用預設值、`_sort_key()`
擴充四種排序）／`src/bot/todo.py`（新增 `_yearly_occurrence_date()`／
`_monthly_weekday_occurrence_date()` 兩個日期計算函式、對應的推播與去重邏輯）／
`src/services/app_analytics.py::dashboard()`（今日待辦數 SQL 擴充涵蓋新類型）均配合調整；
Mobile `todo.tsx`（待辦類型從 2 個 chip 選項擴充為 4 個，`yearly` 用月/日兩個輸入框、
`monthly_weekday` 用「第幾個」＋「星期幾」兩組 chip 選擇）／`HomeCalendar.tsx`（「未來一週注意
事項」週提醒邏輯新增兩種類型的逐日比對）／`analyticsApi.ts`（型別擴充）均配合調整。全專案
`python3 -m pytest -q` 555 passed（新增 14 支測試），`ruff check` 乾淨，Mobile `tsc --noEmit`
零錯誤。`docs/specs/SPEC.md` 新增 FR-31f、`docs/reference/db_schema.md`／`api_schema.md` 同步
更新。尚未 commit，待 Robin 確認。


## 2026-12-14 Mobile UI 微調：每年固定一天改用行事曆選取、每月固定第N個星期幾拆成兩個標題區塊

**狀態**：accepted

**背景**：Robin 檢視 2026-12-13 新增的兩種常態性類型 UI 後回報兩個問題：(1)「每年固定一天」用兩個
數字輸入框分別填月份跟日期，格式容易輸入錯誤且版面容易跑版，既然一次性待辦本來就有行事曆選取元件
可以點日期，沒必要另外做一套輸入框；(2)「每月固定第N個星期幾」把「第幾個」跟「星期幾」兩排 chip
直接疊在一起沒有任何標題區隔，使用者無法一眼分辨兩排各自代表什麼。

**決策**：「每年固定一天」改用既有 `TodoCalendarPicker`（跟一次性待辦共用同一個行事曆選取元件），
以當前年份當佔位年份顯示（僅供選取用、不會儲存），選取後只取該日期的月/日存入
`recurrence_month`／`recurrence_day`，忽略年份。「每月固定第N個星期幾」的兩排 chip 之間補上各自
的小標題文字（「第幾個」／「星期幾」），不再混在同一個「每月固定第幾個星期幾」標題底下。

**後果**：`mobile/app/todo.tsx` 調整：新增 `yearlyDate` state 作為行事曆選取元件的顯示用日期，
`onChange` 回呼只取月/日寫入既有欄位；移除原本的 `recurrenceMonth`／`recurrenceDay` 兩個數字輸入框
與未使用的 `rowFields`／`rowField` 樣式；`monthly_weekday` 區塊補上「第幾個」／「星期幾」兩個子標題。
純前端 UI 調整，不影響後端欄位與驗證邏輯，不需 Migration。Mobile `tsc --noEmit` 零錯誤。尚未
commit，待 Robin 確認。
