# 💳 PaySmart v1.0 - 信用卡最佳回饋與多權益決策系統

> 🚀 **線上體驗（支援手機 PWA 加入主畫面）**：[https://paysmart-credit-card-map.vercel.app/](https://paysmart-credit-card-map.vercel.app/)

PaySmart 是一個基於 **Next.js 16 (Turbopack)** 與 **React 19** 打造的智慧支付決策 Web 應用。
專門解決現代人手握多張信用卡、多種行動支付工具，卻在結帳當下不知道「刷哪張卡、用哪種支付、切換哪種權益方案最划算」的痛點。

---

## 📌 目錄
- [系統核心特點](#-系統核心特點)
- [專案目前開發狀況 (Project Status)](#-專案目前開發狀況-project-status)
- [系統架構總覽 (Architecture)](#-系統架構總覽-architecture)
- [專案目錄結構 (Directory Structure)](#-專案目錄結構-directory-structure)
- [核心回饋精算與方案匹配引擎](#-核心回饋精算與方案匹配引擎)
- [技術選型](#-技術選型)
- [新手快速開始 (Quick Start)](#-新手快速開始-quick-start)
- [環境變數說明 (.env.local)](#-環境變數說明-envlocal)
- [常見問題與開發踩坑指南 (FAQ & Troubleshooting)](#-常見問題與開發踩坑指南-faq--troubleshooting)

---

## 🌟 系統核心特點

### 1. ⚡ 多方案權益天天切換與現場秒切
* **台新 Richart 卡「7+1 大方案」**：
  * **Chill刷**：指定火鍋、燒肉、手搖飲、咖啡獨立店（Level 2 最高 **10%**，月加碼上限 1,000 點）
  * **Pay著刷**：台新Pay、LINE Pay、全盈+Pay 行動支付（最高 **3.8%**，含領券）
  * **天天刷**：兩大超商（台新Pay）、萬家福/家樂福、大買家、唐吉訶德、LOPIA、智生活、部分藥妝（最高 **3.8%**）
  * **大筆刷**：各大百貨、Outlets、居家裝修、時尚品味（最高 **3.8%**）
  * **好饗刷**：全台餐廳、Uber Eats、foodpanda 外送（最高 **3.8%**）
  * **數趣刷**：網購平台（蝦皮/momo/PChome等）、數位訂閱（Netflix/Spotify等）（最高 **3.8%**）
  * **玩旅刷**：海外實體消費、航空機票、訂房平台、旅行社（最高 **3.3%**）
  * **假日刷**：國定例假日之一般消費（**2.0%**，排除超商/全聯）
  * **Level 1 vs Level 2 扣繳狀態動態調降**：
    * 🟢 **Level 2 (自動扣繳)**：享有 3.8% ~ 10% 頂級回饋。
    * ⚪ **Level 1 (未扣繳)**：指定通路自動降至最高 **1.3%**（加碼 0.8%）。
* **國泰世華 CUBE 卡全方案陣容**：
  * 支援 **集精選** (2% 無上限)、**樂饗購** (3% 無上限)、**玩數位** (3% 無上限)、**趣旅行** (3% 無上限)、**全支付** (2% 無上限)、**慶生月** (壽星最高 10%)、**秋日遊** (日本名店 5%)、**台塑家** (2%)、**童樂匯** (10%) 與 **固定回饋 (#B001)** (國內 1.2% / 海外 2.5% 免切換無上限)。
* **玉山 Unicard 方案**：
  * **簡單選** (3%)、**任意選** (3.5%)、**UP選** (4.5%)，以及全聯週三滿千專屬加碼。
* **現場一鍵切換方案**：
  * 若當前選定方案在該店家非最優，首頁與地圖推薦會自動標註 `⚡ 切換至「天天刷」享 3.8%`，**直接點擊標籤即可在現場一鍵切換**，精算回饋即刻生效！

### 2. 🎯 雙精算策略模式 (Strategy Modes)
* **依金額精算模式 (Amount Mode)**：
  * 依使用者自訂之消費額（預設 $500），將各方案與各通路之「每月加碼上限 (Monthly Cap)」納入計算，算出實際能拿到的折抵金額 ($)，避免踩到「名義高回饋但額度已滿」的陷阱。
* **傻人無上限模式 (Uncapped Mode)**：
  * 大額消費、代購或懶人必備！自動排除所有具備每月上限的優惠活動，僅優先推薦回饋無上限的安心卡片（如 CUBE 卡、全支付方案等）。

### 3. 📍 GPS 距離運算與大樓樓層推算
* 自動透過 Google Places API (New) 搜尋周邊店家，支援 500m 半徑店家抓取。
* 透過 GPS 高程資訊（Altitude）推算百貨商場或地下街所在的概略樓層 (F)。
* 內建銀行常見排除通路規則（例如全聯福利中心、大全聯一般消費 0% 自動排除，僅匹配實體指定方案或電子支付方案）。

### 4. 🤖 Gemini AI 爬卡搜尋（動態模型偵測 + 自動備援）
* 支援使用者輸入卡名或關鍵字，後端會先動態偵測該金鑰可用的 Gemini 模型（優先 `flash-lite` / `flash`）並自動備援切換，輸出結構化 JSON 卡片資訊一鍵納入錢包。
* 支援「信用卡讚 / 倒讚評價」與「依當下年/月/日一鍵 Google 搜尋或 AI 重查更新」。

### 5. 🗺️ 互動式 Google 地圖與 API 節流快取
* 提供地圖視覺化標記（Marker），本地即時分類過濾（超商、餐廳、加油站、咖啡、超市、藥妝等，切換分類 0 次額外 API 請求）。
* 內建 **100m 座標網格快取（12 小時 TTL）**、**80 公尺位移門檻 + 1 秒防抖**、單一地圖實例與「重新搜尋此區域」強制刷新按鈕，將 Google Maps / Places 呼叫壓至最低。
* 具備「探索踩點紀錄」機制，自動標記已走訪店家。

### 6. 💳 完整台灣銀行與行動支付管理 (`/dashboard`)
* 內建 **26 家台灣主要發卡銀行**與 **27 張熱門信用卡**，支援關鍵字即時搜尋與左側單手快速選取。
* 內建 **14 種常用行動支付**（含悠遊付、icash Pay、全支付、LINE Pay、街口、Pi 拍錢包等），並支援使用者自由新增與刪除自訂行動支付。

### 7. 👍👎 社群共創評價、現金警示與跨月淡化
* **店名後方「⭐ 店家評價」**：針對店家結帳友善度、訊號等給予 1–5 星與簡短標籤（可在「我的」頁面自由勾選顯示或隱藏）。
* **針對每張推薦支付卡獨立評價**：支援「👍 讚（實測可刷 / 回饋準確）」與「👎 回報（此卡不可用 / 整店僅收現金 / 沒有回饋等）」並顯示社群票數比例，彼此平衡。
* **自動防雷排序**：高比例回報「此卡不可用」自動移至排序最後並變色警示；高比例回報「整店僅收現金」則將 **💵 現金支付** 自動排第 1 順位。
* **跨月 / AI 更新淡化**：當評價早於當月或 AI 更新時間，舊評價自動淡化並提示重新評價。

### 8. 📱 行動支付 App 快速喚起、帳號登入與忘記密碼 / 雲端同步
* 推薦的行動支付卡片附帶 **「開啟 XXX App」** 快捷連結（支援 LINE Pay、街口、全支付、悠遊付、台灣Pay、Google 錢包等）。
* 整合 **Supabase**（[`supabase/schema.sql`](supabase/schema.sql)）：支援全民評價匯總、雲端信用卡回饋熱更新 (`cards_config`) 與匿名使用統計 (`usage_events`)。
* **選用帳號登入與跨平台同步**（`/login`、`/register`、`/profile`）：不登入即可完整使用本機模式；登入後自動同步持卡、支付方式、語系與搜尋偏好（個人 API 金鑰基於安全僅存於本機）。
* **忘記密碼與 Email 重設密碼**：支援於登入頁（`忘記密碼？` / `/login?mode=forgot`）與個人設定頁（`/profile`「重設密碼（寄信至信箱）」）寄送重設密碼連結至註冊信箱，點擊信件連結導回 `/login?mode=reset` 後即可更新密碼。

### 9. 🏷️ 當前位置推薦常用分類快速篩選
* 首頁「當前位置推薦」下方固定提供 `全部`、`🏪 超商`、`🍜 餐飲`、`☕ 咖啡` 常用分類快捷按鈕（並動態補充半徑內其他分類）。
* 採「先依分類與關鍵字篩選半徑內店家、再排序取前 N 筆」機制，點選分類即可快速找出最近目標店家。

### 10. 🌐 在地化與多國語系 (Store Localization)
* 內建繁體中文、日語 (🇯🇵)、韓語 (🇰🇷)、英語 (🇺🇸) 店家名稱在地化轉換與分類支援。

### 11. 👤 個人中心與 API Key / 配額檢測 (`/profile`)
* 支援使用者儲存自有 Gemini API Key 與 Google Maps API Key 於本機（`localStorage`），輸入框旁附有白話用途說明與評價顯示開關。
* 具備連線測試按鈕、口語化錯誤提示與 **429 配額超限 (Quota Exceeded)** 自動偵測。

---

## 📊 專案目前開發狀況 (Project Status)

| 功能模組 | 實作進度 | 所在檔案 / 說明 |
| :--- | :---: | :--- |
| **探索首頁與即時推薦** | 🟢 100% | [`src/app/page.tsx`](src/app/page.tsx)（GPS 定位、80m/1s 防抖、常用分類快速篩選、策略切換、即時推薦） |
| **帳號登入與忘記密碼** | 🟢 100% | [`src/app/(auth)/login/page.tsx`](src/app/%28auth%29/login/page.tsx)、[`src/app/(auth)/register/page.tsx`](src/app/%28auth%29/register/page.tsx)（登入、註冊、寄送重設密碼信與新密碼設定） |
| **跨平台雲端同步** | 🟢 100% | [`src/components/auth/AuthSyncProvider.tsx`](src/components/auth/AuthSyncProvider.tsx)、[`src/lib/supabase/settingsSync.ts`](src/lib/supabase/settingsSync.ts)（登入自動雙向同步設定） |
| **我的錢包與卡片管理** | 🟢 100% | [`src/app/dashboard/page.tsx`](src/app/dashboard/page.tsx)（26 家銀行、卡片搜尋、讚/倒讚查證、自訂行動支付） |
| **卡片內部設定與方案細則** | 🟢 100% | [`src/app/dashboard/card/[id]/page.tsx`](src/app/dashboard/card/%5Bid%5D/page.tsx)（自訂卡名/基本費率、加碼規則管理） |
| **權益方案比較組件** | 🟢 100% | [`src/components/features/CardPlanComparison.tsx`](src/components/features/CardPlanComparison.tsx)（台新 7+1、國泰 CUBE、Level 1/2 切換與比較表） |
| **核心回饋算分引擎** | 🟢 100% | [`src/utils/cardUtils.ts`](src/utils/cardUtils.ts)（方案匹配、扣繳降率、上限精算、雙策略排序） |
| **Google 地圖模式** | 🟢 100% | [`src/app/location/page.tsx`](src/app/location/page.tsx)（單一 Map 實例、本地分類過濾、手動重搜此區域） |
| **空間網格快取引擎** | 🟢 100% | [`src/lib/placesCache.ts`](src/lib/placesCache.ts)（100m 網格 12 小時快取、Haversine 80m 門檻、併發去重） |
| **個人中心與金鑰檢測** | 🟢 100% | [`src/app/profile/page.tsx`](src/app/profile/page.tsx)（Maps / Gemini API Key 儲存、用途說明與連線測試） |
| **Google Places (New) API** | 🟢 100% | [`src/app/api/places/route.ts`](src/app/api/places/route.ts)（精簡 FieldMask 代理、本地通路比對） |
| **Gemini AI 智能解析** | 🟢 100% | [`src/app/api/search-card/route.ts`](src/app/api/search-card/route.ts)（動態模型偵測 + 自動備援 + 口語化錯誤提示） |
| **本機狀態持久化** | 🟢 100% | [`src/store/useCardStore.ts`](src/store/useCardStore.ts)（Zustand + `localStorage`，含卡片、自訂支付與評價） |
| **多國籍在地化語系** | 🟢 100% | [`src/utils/storeLocalization.ts`](src/utils/storeLocalization.ts)（台、日、韓、美國籍店家名稱轉換） |

---

## 🏗️ 系統架構總覽 (Architecture)

### 應用程式架構圖

```mermaid
flowchart TD
    subgraph Client["前端使用者介面 (Browser)"]
        UI_Home["首頁推薦 (/)\n• GPS 店家推薦\n• 方案現場秒切\n• 策略模式切換"]
        UI_Dash["我的錢包 (/dashboard)\n• 持卡勾選\n• AI 爬卡新增\n• 支付方式管理"]
        UI_Detail["卡片設定 (/dashboard/card/[id])\n• 7+1大方案 / CUBE 方案設定\n• Level 1 / Level 2 扣繳切換\n• 方案回饋詳細比較表"]
        UI_Map["周邊地圖 (/location)\n• 視覺化 Marker 探索\n• 分類快速篩選\n• 探索踩點記錄"]
        UI_Profile["個人中心 (/profile)\n• Gemini / Maps API Key\n• 429 配額連線檢測\n• 國籍語系設定"]
    end

    subgraph State["前端狀態管理 (Zustand)"]
        Store["useCardStore (Persisted in localStorage)\n• ownedCardIds: 已持卡片\n• customCards: 卡片方案 (selectedPlan) & 等級 (accountLevel)\n• strategyMode: 金額精算 / 傻人無上限\n• userNationality / API Keys"]
    end

    subgraph Engine["核心邏輯引擎 (src/utils/cardUtils.ts)"]
        Calc["getBestCardsForStore()\n1. 通路排除與基礎回饋檢查 (excludedBaseStoreIds)\n2. 扣繳等級利率校正 (Level 1 降為 1.3% vs Level 2)\n3. 方案吻合度判定 (planMatched)\n4. 加碼上限折抵計算 (Monthly Cap)\n5. 電子支付優先權重排序\n6. 雙策略排序輸出推薦與切換建議"]
    end

    subgraph Backend["Next.js API Routes (BFF)"]
        API_Places["/api/places\n代理 Google Places (New) 搜尋周邊店家"]
        API_AI["/api/search-card\n代理 Google Gemini 2.5 Pro 解析信用卡優惠"]
    end

    subgraph Cloud["外部第三方服務 (Cloud Services)"]
        G_Places["Google Places API (New)"]
        G_Maps["Google Maps JS API"]
        G_Gemini["Google Gemini API (AI Studio)"]
    end

    UI_Home --> Store
    UI_Dash --> Store
    UI_Detail --> Store
    UI_Map --> Store
    UI_Profile --> Store

    UI_Home --> Calc
    UI_Map --> Calc
    Store --> Calc

    UI_Home -.-> API_Places
    UI_Map -.-> API_Places
    UI_Dash -.-> API_AI

    API_Places --> G_Places
    API_AI --> G_Gemini
    UI_Map --> G_Maps
```

---

## 📁 專案目錄結構 (Directory Structure)

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx           # 帳號登入、忘記密碼寄信與重設密碼頁面
│   │   └── register/page.tsx        # 註冊新帳號頁面
│   ├── api/
│   │   ├── places/route.ts          # Google Places (New) 搜尋周邊店家 API 代理
│   │   └── search-card/route.ts     # Gemini AI 智能信用卡權益解析 API
│   ├── dashboard/                   # 我的錢包設定
│   │   ├── page.tsx                 # 錢包首頁：持卡管理、快速方案切換、AI 搜尋新增
│   │   └── card/[id]/page.tsx       # 卡片詳細設定：方案細則、Level 1/2 切換、加碼規則編輯
│   ├── location/page.tsx            # Google Maps 全螢幕周邊地圖與店家探索
│   ├── profile/page.tsx             # 個人設定：帳號同步 / 重設密碼寄信、Maps / Gemini 金鑰設定與語系
│   ├── globals.css                  # Tailwind CSS 全局樣式
│   ├── layout.tsx                   # 全局 Layout（MobileHeader + BottomNav + AuthSyncProvider）
│   └── page.tsx                     # 探索首頁（GPS 距離排序、常用分類篩選、雙策略模式、即時卡片推薦）
├── components/
│   ├── auth/
│   │   └── AuthSyncProvider.tsx     # Supabase 登入狀態監聽與設定自動同步 Provider
│   ├── features/
│   │   ├── AffiliatePromoBanner.tsx   # 推廣神卡橫幅元件
│   │   ├── CardPlanComparison.tsx     # 核心組件：方案比較表、Level 1/2 切換、一鍵選用方案
│   │   └── PaymentFeedbackWidget.tsx  # 店家星等評價、支付讚/回報與現金優先警示元件
│   ├── layout/
│   │   ├── BottomNav.tsx            # 行動端底部導覽列（探索、附近、錢包、我的）
│   │   └── MobileHeader.tsx         # 頂部導航標頭（含登入 / 雲端同步狀態入口）
│   └── ui/
│       ├── button.tsx               # 按鈕共用組件
│       └── CardAvatar.tsx           # 卡片頭像與銀行漸層縮圖
├── data/
│   └── mockData.ts                  # 信用卡與行動支付總資料庫（26 家銀行、27 張卡、14 種支付）
├── lib/
│   ├── supabase/
│   │   ├── client.ts                # Supabase 客戶端連線封裝
│   │   ├── settingsSync.ts          # 個人設定序列化與雲端同步邏輯
│   │   └── sync.ts                  # Supabase 雲端同步（評價彙整、cards_config、usage_events）
│   ├── paymentAppLinks.ts           # 行動支付 App URL Scheme 快速喚起對照
│   ├── placesCache.ts               # 100m 空間網格快取（12h TTL）與 80m/1s GPS 防抖
│   ├── rateLimit.ts                 # API 速率限制保護
│   └── utils.ts                     # cn() ClassName 輔助函式
├── store/
│   └── useCardStore.ts              # Zustand 狀態持久化 Store（持卡、方案、等級、金鑰、策略）
├── types/
│   └── database.types.ts            # Supabase 資料庫型別定義
└── utils/
    ├── cardUtils.ts                 # 核心回饋計算引擎（方案比對、加碼上限扣除、雙策略推薦）
    └── storeLocalization.ts         # 多國籍語系與在地化店家轉換
```

---

## 🧮 核心回饋精算與方案匹配引擎

核心精算邏輯實作於 [`src/utils/cardUtils.ts`](src/utils/cardUtils.ts) 的 `getBestCardsForStore()`：

```mermaid
flowchart TD
    A[使用者定位或點擊特定店家 Store] --> B[載入使用者已擁有卡片 ownedCards]
    B --> C[檢查店家是否在卡片一般消費排除名單？\n例如全聯/大全聯 excludedBaseStoreIds]
    C -- 是 --> D[effectiveBaseRate = 0%]
    C -- 否 --> E[effectiveBaseRate = baseRate]
    
    D --> F[逐項比對卡片權益清單 card.rewards]
    E --> F
    
    F --> G{店家類別/ID 匹配且支付工具擁有？}
    G -- 否 --> H[維持一般消費基準]
    G -- 是 --> I{檢查卡片帳戶扣繳等級 accountLevel}
    
    I -- Level 1 未扣繳 --> J[指定通路加碼降至 0.8%\n總回饋率最高 1.3%]
    I -- Level 2 自動扣繳 --> K[享有完整加碼 extraRate\n總回饋最高 3.8% ~ 10%]
    
    J --> L[計算總回饋率 totalRate = base + extraRate]
    K --> L
    
    L --> M{比對當前方案 requiredPlan == selectedPlan}
    M -- 吻合 --> N[標記 planMatched: true\n顯示「✓ 已選此方案」]
    M -- 不吻合 --> O[標記 planMatched: false\n顯示「⚡ 建議切換至此方案」]
    
    N --> P{目前推薦策略 strategyMode}
    O --> P
    
    P -- 依金額精算模式 --> Q[計算 spendAmount * rate\n若超過 monthlyCap 則以上限截斷\n預估實拿金額 ($)]
    P -- 傻人無上限模式 --> R[若 monthlyCap > 0 則直接忽略\n僅推薦無上限方案 (CUBE/全支付)]
    
    Q --> S[回饋相同時：電子支付優先於實體卡]
    R --> S
    S --> T[輸出排序後之最佳卡片推薦列表]
    T --> U[每張推薦卡皆可 👍/👎 評價與查閱社群票數比例]
    U -- 單卡不可用高比例 --> V[該卡自動移至排序最後 + 紅灰變色警示]
    U -- 整店僅收現金高比例 --> W[第 1 順位自動插入 💵 現金支付]
    U -- 跨月或 AI 更新回饋 --> X[舊評價自動淡化並提示重新評價]
```

---

## 🛠️ 技術選型

* **核心框架**：Next.js `16.3.2` (App Router + Turbopack) + React `19` + TypeScript `5`
* **樣式系統**：Tailwind CSS `v4` (`@tailwindcss/postcss`) + Lucide React 圖示庫
* **狀態管理**：Zustand `5.0.15` + `persist` 中間件（本機 `localStorage`，無需強制登入）
* **地圖套件**：`@react-google-maps/api` `2.20.8`
* **AI 引擎**：Google Generative AI SDK (`@google/generative-ai`)，支援動態偵測模型與自動備援（`gemini-3.5-flash-lite` 等）
* **後端 BFF**：Next.js Serverless Route Handlers（Places API 代理、AI 爬卡代理）

---

## 🚀 新手快速開始 (Quick Start)

### 1. 環境需求
* Node.js `18.18+` 或 `20+`
* npm、pnpm 或 yarn

### 2. 安裝依賴套件
```bash
npm install
```

### 3. 設定環境變數
在專案根目錄建立 `.env.local` 檔案（可參考 `.env.local.example`）：
```env
# 必要：Google Maps JavaScript API 與 Places API (New)
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=AIzaSy...您的GoogleMaps金鑰

# 選填：後端預設使用之 Gemini API Key（亦可在前端個人中心自行填寫）
GEMINI_API_KEY=AIzaSy...您的Gemini金鑰

# 選填：Supabase 設定（供雲端多裝置同步擴充使用）
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 4. 啟動開發伺服器
```bash
npm run dev
```
以瀏覽器開啟 [http://localhost:3000](http://localhost:3000) 即可開始體驗！

### 5. 生產環境編譯檢查
```bash
npm run build
```

---

## 🔑 環境變數說明 (.env.local)

| 變數名稱 | 必填 | 說明與申請方式 |
| :--- | :---: | :--- |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | **必填** | 前往 Google Cloud Console 啟用 **Maps JavaScript API** 與 **Places API (New)**。亦可在網頁「個人設定」頁手動覆蓋。 |
| `GEMINI_API_KEY` | 選填 | 前往 Google AI Studio 申請免費 API Key。若後端未配置，可在網頁「個人設定」頁中手動輸入與測試。 |
| `NEXT_PUBLIC_SUPABASE_URL` | 選填 | Supabase 專案 URL。 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 選填 | Supabase 專案 Public Anon Key。 |

---

## 💡 開發常見問題與踩坑指南 (FAQ & Troubleshooting)

### Q1: 在卡片詳細設定頁 (`/dashboard/card/c2` 或 `c1`) 找不到方案選項？
* 系統已支援**未加入錢包狀態下直接設定與預覽方案**。無論卡片是否已在錢包中，進入頁面即可看見完整的方案按鈕與詳細比較表。
* 點選任一方案將會自動將卡片加入錢包並儲存該方案。

### Q2: 台新 Richart 卡的 Level 1 與 Level 2 差在哪裡？
* 依據台新官方規定，Richart 卡需綁定台新帳戶自動扣繳卡款才能獲得 **Level 2** 完整權益（火鍋手搖最高 **10%**、行動支付/超商/百貨/餐飲/網購最高 **3.8%**）。
* 若未設定自動扣繳（**Level 1**），系統會自動將指定通路之加碼回饋調降為 0.8%（**最高總回饋 1.3%**），並在試算中給出提示。

### Q3: 國泰世華 CUBE 卡的「固定回饋」與各方案差異？
* CUBE 卡每日可透過 App 切換「樂饗購 (3%)」、「玩數位 (3%)」、「集精選 (2%)」等不同通路無上限方案。
* 若使用者不希望天天切換方案，可選用官網 **#B001 固定回饋** 方案（享國內一般消費 1.2% / 海外實體 2.5% 小樹點無上限）。

### Q4: 為什麼全聯 (PX Mart) 實體信用卡通常只有 0%，只有特定方式有回饋？
* 全聯與大全聯屬於台灣銀行普遍排除一般消費之特店（`excludedBaseStoreIds`）。
* PaySmart 內建排他過濾機制，僅會推薦明確支援全聯的方案（如國泰 CUBE 集精選實體卡 2%、全支付綁定消費 2%、玉山全聯週三專屬日等），避免刷錯卡得不到任何點數。

### Q5: API 出現 429 或配額已滿提示？
* 前往底部導覽列「**我的** (`/profile`)」，系統內建「**API 連線測試**」按鈕，可即時測試 Google Maps 與 Gemini API Key 是否有效，並在配額超限時顯示警示提醒更換金鑰。

### Q6: 如何重設我的所有卡片與錢包設定？
* 資料皆儲存於瀏覽器 `localStorage`（Key 名稱為 `card-store`）。
* 於瀏覽器開發者工具 (F12) -> Application -> Local Storage 中清除 `card-store` 並重新整理即可還原為初始設定。

---

## 📬 聯絡合作與法規警語
* **版本**：v1.0
* **聯絡與合作**：[zuzusun.jp@gmail.com](mailto:zuzusun.jp@gmail.com)
* **法規警語**：謹慎理財 信用至上。網站內已依法規配置「謹慎理財 信用至上」警語，且不提供任何私下退佣返利。

### Q7: 我存下來的卡片、自訂支付、評價與附近店家快取要怎麼查看？
* 本系統不強制雲端登入，所有個人資料都存在您當下使用的瀏覽器 `localStorage` 中：
  * **`card-store`**：已選信用卡 (`ownedCardIds`)、自訂卡片與方案 (`customCards`)、行動支付與自訂支付 (`ownedPaymentMethods` / `customPaymentMethods`)、店家與信用卡讚/倒讚評價 (`feedbackMap` / `cardFeedbackMap`)、API 金鑰 (`geminiApiKey` / `googleMapsApiKey`)。
  * **`places_grid_v1:...`**：約 100 公尺網格的附近店家快取（TTL 12 小時）。
  * **`places_last_coords_v1`**：上次實際呼叫 Google API 的座標紀錄（用於 80m 位移門檻比對）。
* **電腦查看方式**：按 **F12**（或右鍵「檢查」）→ **Application（應用程式）** → **Local Storage** → 點選網站網址，即可看到並檢查完整 JSON 內容；或直接在 Console 輸入 `JSON.parse(localStorage.getItem('card-store'))` 印出。
