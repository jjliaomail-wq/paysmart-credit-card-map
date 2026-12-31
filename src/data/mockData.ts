export type RewardType = 'cashback' | 'points' | 'miles';
export type PaymentMethod =
  | 'physical'
  | 'linepay'
  | 'applepay'
  | 'googlepay'
  | 'jkopay'
  | 'pxpayplus'
  | 'taiwanpay'
  | 'taishinpay'
  | 'pluspay'
  | 'easywallet'
  | 'icashpay'
  | 'gamapay'
  | 'pipay'
  | 'samsungpay'
  | 'all'
  | (string & {});

export interface CardReward {
  id: string;
  storeId: string | 'all'; // can be 'overseas:JP', 'overseas:KR', 'overseas:ALL', etc.
  storeCategory?: string; // 匹配商店類別（如 '超商', '咖啡', '餐飲', '藥妝'）
  paymentMethod: PaymentMethod;
  extraRate: number; // 加碼回饋，需加上 baseRate 才是總回饋
  level1ExtraRate?: number; // 未設定自動扣繳(Level 1)時的加碼回饋率（例如台新指定通路降至 1.3%，加碼為 0.8%）
  description: string;
  isLoginRequired: boolean;
  requiredPlan?: string; // 如果這項優惠需要特定權益方案才生效
  monthlyCap?: number; // 每月回饋上限（元），0 = 無上限
  validUntil?: string; // 優惠截止日 (YYYY-MM-DD)
  excludedStoreIds?: string[]; // 排除的指定店家（例如台新天天刷排除全聯 s1）
  // ── 日期/星期限制 ──
  daysOfWeek?: number[]; // 0=週日, 1=週一, 2=週二, 3=週三, 4=週四, 5=週五, 6=週六
  isHolidayOnly?: boolean; // 僅國定假日/例假日有效
  minSpend?: number; // 單筆最低消費門檻 (例如玉山全聯單筆需滿1000)
}

export interface PlanInfo {
  name: string;
  description: string; // 方案簡述
  maxRate: number; // 該方案最高回饋率
  icon?: string; // emoji icon
  scenarios?: string; // 消費場景與通路詳細清單
}

export interface CreditCard {
  id: string;
  name: string;
  bank: string;
  imageUrl: string;
  baseRate: number; // 一般消費回饋
  overseasBaseRate: number; // 海外消費回饋
  plans?: string[]; // 信用卡可選方案 (如：玩數位、樂饗購)
  planDetails?: PlanInfo[]; // 方案的詳細描述（用於 UI 展示）
  rewards: CardReward[];
  // 排除一般消費回饋的店家 ID 清單（例如全聯、大全聯一般消費 0%）
  excludedBaseStoreIds?: string[];
  officialUrl?: string; // 官方權益方案介紹連結
  affiliateUrl?: string; // 聯盟行銷專屬辦卡連結
  isPromoted?: boolean; // 是否為目前推廣中的分潤卡
  promoHighlight?: string; // 一句話推廣亮點（例如：新戶核卡享指定通路最高 10% 回饋）
  priorityWeight?: number; // 推廣優先權重 (數字愈大愈優先推薦)
}

export interface MobilePayment {
  id: PaymentMethod;
  name: string;
  imageUrl?: string;
}

export const mobilePayments: MobilePayment[] = [
  { id: 'physical', name: '實體卡' },
  { id: 'pxpayplus', name: '全支付 / PX Pay' },
  { id: 'linepay', name: 'LINE Pay' },
  { id: 'applepay', name: 'Apple Pay' },
  { id: 'googlepay', name: 'Google Pay' },
  { id: 'jkopay', name: '街口支付' },
  { id: 'easywallet', name: '悠遊付' },
  { id: 'icashpay', name: 'icash Pay' },
  { id: 'taiwanpay', name: '台灣PAY' },
  { id: 'taishinpay', name: '台新Pay' },
  { id: 'pluspay', name: '全盈+PAY' },
  { id: 'pipay', name: 'Pi 拍錢包' },
  { id: 'gamapay', name: '橘子支付' },
  { id: 'samsungpay', name: 'Samsung Pay' },
];

export interface Store {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  floor?: number;
  isGeneralExcluded?: boolean; // 是否為常見銀行排除一般消費的通路（如全聯）
  updatedAt?: number; // 資料庫最後更新時間（毫秒），超過半年會漸進變半透明
}

export const mockStores: Store[] = [
  { id: 's1', name: '全聯福利中心 (中山店)', category: '超市', lat: 25.0422, lng: 121.5332, floor: 1, isGeneralExcluded: true },
  { id: 's1_mega', name: '大全聯 (內湖店/原大潤發)', category: '量販', lat: 25.0610, lng: 121.5750, floor: 1, isGeneralExcluded: true },
  { id: 's2', name: '7-ELEVEn (建國門市)',   category: '超商', lat: 25.0410, lng: 121.5350, floor: 1 },
  { id: 's3', name: '屈臣氏 (忠孝店)',        category: '藥妝', lat: 25.0415, lng: 121.5345, floor: 2 },
  { id: 's4', name: '星巴克 (復興門市)',      category: '咖啡', lat: 25.0435, lng: 121.5360, floor: 1 },
  { id: 's5', name: '麥當勞 (林森店)',        category: '速食', lat: 25.0440, lng: 121.5320, floor: 1 },
  { id: 's6', name: '康是美 (復南店)',        category: '藥妝', lat: 25.0405, lng: 121.5355, floor: 1 },
];

export const mockCards: CreditCard[] = [

  // ══════════════════════════════════════════════════════════════════
  // ── 國泰世華 CUBE卡（四大常駐方案 + 全支付專屬方案）────────────
  // 💡 特點：小樹點無上限！大額消費與傻人無腦刷首選
  // ══════════════════════════════════════════════════════════════════
  {
    id: 'c1',
    name: '國泰世華 CUBE卡',
    bank: '國泰世華',
    imageUrl: '/cards/cube.png',
    baseRate: 0.3,
    overseasBaseRate: 0.3,
    excludedBaseStoreIds: ['s1', 's1_mega'], // 全聯與大全聯一般消費無回饋
    officialUrl: 'https://www.cathay-cube.com.tw/cathaybk/personal/product/credit-card/cards/cube-list',
    affiliateUrl: 'https://cathaybk.tw/26LEV02Z5',
    isPromoted: true,
    priorityWeight: 80,
    promoHighlight: '新戶享四大常駐權益無上限，餐飲/外送/網購天天享 3%~10% 小樹點！',
    plans: ['集精選', '樂饗購', '玩數位', '趣旅行', '全支付', '慶生月', '秋日遊', '台塑家', '童樂匯', '固定回饋'],
    planDetails: [
      { name: '集精選', description: '全家便利商店、中油直營 (2%無上限·2027年起全聯改全支付/7-11改台塑家)', maxRate: 2.0, icon: '🛒', scenarios: '全家便利商店、中油直營加油站（2027/1起全聯改適用「全支付」方案、7-ELEVEN改適用「台塑家」方案）' },
      { name: '樂饗購', description: '國內各大餐飲美食、外送、各大百貨、藥妝 (3%無上限)', maxRate: 3.0, icon: '🍽️', scenarios: '全台餐飲餐廳、Uber Eats、foodpanda、各大百貨商場、康是美、寶雅' },
      { name: '玩數位', description: '網購(蝦皮/momo)、串流平台、AI訂閱、雙平台 (3%無上限)', maxRate: 3.0, icon: '💻', scenarios: '蝦皮購物、momo購物網、PChome、酷澎、Netflix、Spotify、Disney+、App Store、Google Play、ChatGPT' },
      { name: '趣旅行', description: '海外消費、航空機票、訂房平台、交通Uber/高鐵 (3%無上限)', maxRate: 3.0, icon: '✈️', scenarios: '全球海外實體刷卡、各大航空公司、國內外飯店與訂房網(Agoda/Booking/Klook)、高鐵、Uber' },
      { name: '全支付', description: '全支付電子支付（全聯/大全聯門市與線上，2%無上限）', maxRate: 2.0, icon: '💳', scenarios: '全支付APP綁定於全聯福利中心、大全聯(大潤發)、合作特店門市與線上消費' },
      { name: '慶生月', description: '壽星當月指定聚餐、娛樂、選品最高 10% (無上限)', maxRate: 10.0, icon: '🎂', scenarios: '生日當月指定精選星級餐廳、聚餐名店、KTV、主題樂園等指定特店' },
      { name: '秋日遊', description: '日本實體人氣店、機場免稅、賞楓訂房最高 5%', maxRate: 5.0, icon: '🍂', scenarios: '日本實體人氣店家(唐吉訶德、松本清、Bic Camera等)、機場免稅店' },
      { name: '台塑家', description: '台塑/台亞/福懋/速邁樂加油站、7-ELEVEN 實體門市 (2%無上限·2027)', maxRate: 2.0, icon: '⛽', scenarios: '7-ELEVEN 實體門市、台塑加油站、台亞、福懋、西歐、速邁樂加油站、台塑生醫' },
      { name: '童樂匯', description: '婦幼母嬰用品、才藝樂園、親子飯店最高 10%', maxRate: 10.0, icon: '👶', scenarios: '母嬰婦幼館、兒童才藝教育、親子主題飯店' },
      { name: '固定回饋', description: '國內一般消費 1.2% / 海外 2.5% (無上限·官網#B001)', maxRate: 2.5, icon: '📌', scenarios: '不需切換！國內所有一般消費1.2%無上限、海外實體消費2.5%無上限' },
    ],
    rewards: [
      // ── 固定回饋方案（官網 #B001）：國內一般消費 1.2%、海外實體 2.5% ──
      { id: 'cube_b001_general', storeId: 'all', paymentMethod: 'all', extraRate: 0.9, monthlyCap: 0, description: '固定回饋國內一般消費 1.2%（無上限·官網#B001）', isLoginRequired: true, requiredPlan: '固定回饋', excludedStoreIds: ['s1', 's1_mega'] },
      { id: 'cube_b001_overseas', storeId: 'overseas:ALL', paymentMethod: 'all', extraRate: 2.2, monthlyCap: 0, description: '固定回饋海外消費 2.5%（無上限·官網#B001）', isLoginRequired: true, requiredPlan: '固定回饋' },

      // ── 集精選：2027年起改為全家/中油直營 2% 無上限（全聯改「全支付」方案、7-11改「台塑家」方案） ──
      { id: 'cube_jjx_cat_cvs', storeId: 'all', storeCategory: '超商', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 0, description: '全家等指定超商 2%（集精選·無上限）', isLoginRequired: true, requiredPlan: '集精選', excludedStoreIds: ['s2'] },

      // ── 全支付專屬方案：全支付綁定消費 2% 無上限（電子支付首選，支援全聯門市與大全聯）──
      { id: 'cube_pxpay_s1', storeId: 's1', paymentMethod: 'pxpayplus', extraRate: 2.0, monthlyCap: 0, description: '全聯電子支付：全支付綁定 2%（全支付方案·無上限）', isLoginRequired: true, requiredPlan: '全支付' },
      { id: 'cube_pxpay_s1_mega', storeId: 's1_mega', paymentMethod: 'pxpayplus', extraRate: 2.0, monthlyCap: 0, description: '大全聯電子支付：全支付綁定 2%（全支付方案·無上限）', isLoginRequired: true, requiredPlan: '全支付' },
      { id: 'cube_pxpay_all', storeId: 'all', paymentMethod: 'pxpayplus', extraRate: 2.0, monthlyCap: 0, description: '全支付指定消費 2%（全支付方案·無上限）', isLoginRequired: true, requiredPlan: '全支付' },

      // ── 樂饗購：Level 2 = 3% 無上限 ──
      { id: 'cube_lxg_s4',       storeId: 's4',         paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '星巴克 3%（樂饗購·無上限）',      isLoginRequired: true, requiredPlan: '樂饗購' },
      { id: 'cube_lxg_cat_cafe', storeId: 'all', storeCategory: '咖啡', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '咖啡 3%（樂饗購·無上限）', isLoginRequired: true, requiredPlan: '樂饗購' },
      { id: 'cube_lxg_cat_rest', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '餐飲 3%（樂饗購·無上限）', isLoginRequired: true, requiredPlan: '樂饗購' },
      { id: 'cube_lxg_cat_fast', storeId: 'all', storeCategory: '速食', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '速食 3%（樂饗購·無上限）', isLoginRequired: true, requiredPlan: '樂饗購' },
      { id: 'cube_lxg_cat_dept', storeId: 'all', storeCategory: '百貨', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '百貨 3%（樂饗購·無上限）', isLoginRequired: true, requiredPlan: '樂饗購' },
      { id: 'cube_lxg_cat_drug', storeId: 'all', storeCategory: '藥妝', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '藥妝 3%（樂饗購·無上限）', isLoginRequired: true, requiredPlan: '樂饗購' },

      // ── 玩數位：Level 2 = 3% 無上限 ──
      { id: 'cube_wsw_online', storeId: 'all', storeCategory: '網購', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '網購 3%（玩數位·無上限）', isLoginRequired: true, requiredPlan: '玩數位' },
      { id: 'cube_wsw_3c',     storeId: 'all', storeCategory: '3C',   paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '3C 3%（玩數位·無上限）',   isLoginRequired: true, requiredPlan: '玩數位' },

      // ── 趣旅行：Level 2 = 3% 無上限 ──
      { id: 'cube_qlx_jp', storeId: 'overseas:JP', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '日本消費 3%（趣旅行·無上限）', isLoginRequired: true, requiredPlan: '趣旅行' },
      { id: 'cube_qlx_kr', storeId: 'overseas:KR', paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '韓國消費 3%（趣旅行·無上限）', isLoginRequired: true, requiredPlan: '趣旅行' },
      { id: 'cube_qlx_all',storeId: 'overseas:ALL',paymentMethod: 'all', extraRate: 2.7, monthlyCap: 0, description: '海外消費 3%（趣旅行·無上限）', isLoginRequired: true, requiredPlan: '趣旅行' },

      // ── 慶生月：壽星聚餐/娛樂最高 10% ──
      { id: 'cube_birthday_rest', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'all', extraRate: 9.7, monthlyCap: 0, description: '壽星指定餐廳最高 10%（慶生月·無上限）', isLoginRequired: true, requiredPlan: '慶生月' },

      // ── 秋日遊：日本賞楓/人氣店最高 5% ──
      { id: 'cube_autumn_jp', storeId: 'overseas:JP', paymentMethod: 'all', extraRate: 4.7, monthlyCap: 0, description: '日本指定人氣店/機場免稅最高 5%（秋日遊·無上限）', isLoginRequired: true, requiredPlan: '秋日遊' },

      // ── 台塑家：加油/台塑生醫/7-ELEVEN 2% (2027起 7-11 歸入台塑家) ──
      { id: 'cube_fpg_s2', storeId: 's2', paymentMethod: 'all', extraRate: 1.7, monthlyCap: 0, description: '7-ELEVEN 實體門市 2%（台塑家·2027新制無上限）', isLoginRequired: true, requiredPlan: '台塑家' },
      { id: 'cube_fpg_cvs', storeId: 'all', storeCategory: '超商', paymentMethod: 'all', extraRate: 1.7, monthlyCap: 0, description: '台塑加油站/7-ELEVEN 2%（台塑家·無上限）', isLoginRequired: true, requiredPlan: '台塑家' },

      // ── 童樂匯：婦幼母嬰用品/才藝最高 10% ──
      { id: 'cube_kids_care', storeId: 'all', storeCategory: '生活用品', paymentMethod: 'all', extraRate: 4.7, monthlyCap: 0, description: '母嬰婦幼館/才藝 5%~10%（童樂匯）', isLoginRequired: true, requiredPlan: '童樂匯' },
    ]
  },

  // ══════════════════════════════════════════════════════════════════
  // ── 玉山 Unicard（三大方案切換：簡單選 / 任意選 / UP選）──────
  // ══════════════════════════════════════════════════════════════════
  {
    id: 'c4_unicard',
    name: '玉山 Unicard',
    bank: '玉山銀行',
    imageUrl: '/cards/ubear.png',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'], // 一般消費排除全聯
    plans: ['簡單選', '任意選', 'UP選'],
    planDetails: [
      { name: '簡單選', description: '百大特店 +2% (最高3%·上限1000點)', maxRate: 3.0, icon: '👌' },
      { name: '任意選', description: '自選8家特店 +2.5% (最高3.5%·上限1000點)', maxRate: 3.5, icon: '🎯' },
      { name: 'UP選', description: '百大特店 +3.5% (最高4.5%·上限5000點·2027起訂閱199點/達標免費)', maxRate: 4.5, icon: '🚀' },
    ],
    rewards: [
      // 簡單選：百大通路 3% (加碼每月上限 1000 點)
      { id: 'uni_simple_cvs', storeId: 's2', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 1000, description: '百大超商 3%（簡單選·上限1000點）', isLoginRequired: false, requiredPlan: '簡單選' },
      { id: 'uni_simple_cat_cvs', storeId: 'all', storeCategory: '超商', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 1000, description: '超商 3%（簡單選·上限1000點）', isLoginRequired: false, requiredPlan: '簡單選' },
      
      // 任意選：自選通路 3.5% (加碼每月上限 1000 點)
      { id: 'uni_opt_cvs', storeId: 's2', paymentMethod: 'all', extraRate: 2.5, monthlyCap: 1000, description: '自選超商 3.5%（任意選·上限1000點）', isLoginRequired: false, requiredPlan: '任意選' },
      
      // UP選：百大通路 4.5% (加碼每月上限 5000 點)
      { id: 'uni_up_cvs', storeId: 's2', paymentMethod: 'all', extraRate: 3.5, monthlyCap: 5000, description: '百大超商 4.5%（UP選·上限5000點）', isLoginRequired: false, requiredPlan: 'UP選' },

      // 全聯週三限定活動：daysOfWeek = [3] (每週三)，滿 1000 贈點約 3%
      { id: 'uni_pxmart_wed', storeId: 's1', paymentMethod: 'pxpayplus', extraRate: 3.0, minSpend: 1000, daysOfWeek: [3], description: '週三全聯限定：PX Pay/全支付滿千加碼（玉山日約3%）', isLoginRequired: true },
    ]
  },

  // ══════════════════════════════════════════════════════════════════
  // ── 台新 Richart卡（7+1 大權益方案）─────────────────────────────
  // 需透過 Richart Life App 每日切換方案，並設定「台新帳戶自動扣繳卡款」
  // 達到最高回饋 (Level 2)；若未設定自動扣繳 (Level 1)，指定通路回饋降至最高 1.3%
  // ══════════════════════════════════════════════════════════════════
  {
    id: 'c2',
    name: '台新 Richart卡',
    bank: '台新銀行',
    imageUrl: '/cards/gogo.png',
    baseRate: 0.5,
    overseasBaseRate: 0.5,
    excludedBaseStoreIds: ['s1'], // 全聯一般消費完全無回饋
    officialUrl: 'https://www.taishinbank.com.tw/TSB/personal/credit/intro/overview/future/ab46dfa7-5d88-11f1-b50f-0050568c09e3',
    affiliateUrl: 'https://www.taishinbank.com.tw/eService/CreditCardAP/apply/m.jsp?c=0F7744D600E04E30C6E3583F90E86D256DDFCF2C78E4B9394AEEC27225A12CCF5ADF67&appid=TSCMS',
    isPromoted: true,
    priorityWeight: 90,
    promoHighlight: '新戶綁定扣繳享指定火鍋/燒肉/手搖飲/咖啡最高 10% 狂飆回饋！',
    plans: ['Chill刷', 'Pay著刷', '天天刷', '大筆刷', '好饗刷', '數趣刷', '玩旅刷', '假日刷'],
    planDetails: [
      { name: 'Chill刷', description: '指定火鍋、燒肉、手搖飲、咖啡等 (最高 10%)', maxRate: 10.0, icon: '🧊', scenarios: '指定火鍋、燒肉、手搖飲、咖啡等獨立店或官網（Level 2 最高 3.3% ~ 10%）' },
      { name: 'Pay著刷', description: '綁定台新Pay、LINE Pay、全盈+Pay (最高 3.8%)', maxRate: 3.8, icon: '📱', scenarios: '綁定台新Pay、LINE Pay、全盈+Pay 等行動支付（最高 3.8% 含領券）' },
      { name: '天天刷', description: '兩大超商(台新Pay)、家樂福、大買家、唐吉訶德等 (最高 3.8%)', maxRate: 3.8, icon: '🛒', scenarios: '兩大超商(台新Pay)、萬家福/家樂福、大買家、唐吉訶德、LOPIA、智生活、部分藥妝等' },
      { name: '大筆刷', description: '指定百貨、Outlets、居家裝修、時尚品味 (最高 3.8%)', maxRate: 3.8, icon: '🏬', scenarios: '指定百貨、Outlets、居家裝修、時尚品味品牌' },
      { name: '好饗刷', description: '各大餐廳、美食外送與指定餐飲通路 (最高 3.8%)', maxRate: 3.8, icon: '🍜', scenarios: '全台各大餐廳、Uber Eats、foodpanda 美食外送與指定餐飲通路' },
      { name: '數趣刷', description: '指定網購平台、數位訂閱服務 (最高 3.8%)', maxRate: 3.8, icon: '🖥️', scenarios: '指定網購平台(蝦皮/momo/PChome/酷澎等)、數位訂閱服務(Netflix/Spotify等)' },
      { name: '玩旅刷', description: '海外實體消費、航空機票、訂房平台 (最高 3.3%)', maxRate: 3.3, icon: '✈️', scenarios: '海外實體消費、航空機票、訂房平台、旅行社團費' },
      { name: '假日刷', description: '國定例假日的一般消費 (2% 回饋)', maxRate: 2.0, icon: '🎉', scenarios: '週六、週日及國定例假日本地一般消費（不屬上述指定通路時，排除超商/全聯）' },
    ],
    rewards: [
      // ── Chill刷：火鍋燒肉/手搖飲/咖啡最高 10% (權益延續至 2027/12/31；Level 1 降為 1.3%) ──
      { id: 'rich_chill_hotpot', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'all', extraRate: 9.5, level1ExtraRate: 0.8, monthlyCap: 1000, description: '指定火鍋/燒肉最高 10%（Chill刷·Level 2 上限1000點）', isLoginRequired: true, requiredPlan: 'Chill刷', validUntil: '2027-12-31' },
      { id: 'rich_chill_drink',  storeId: 'all', storeCategory: '咖啡', paymentMethod: 'all', extraRate: 9.5, level1ExtraRate: 0.8, monthlyCap: 1000, description: '指定手搖飲/咖啡最高 10%（Chill刷·Level 2 上限1000點）', isLoginRequired: true, requiredPlan: 'Chill刷', validUntil: '2027-12-31' },
      { id: 'rich_chill_sport',  storeId: 'all', storeCategory: '服飾', paymentMethod: 'all', extraRate: 4.5, level1ExtraRate: 0.8, monthlyCap: 1000, description: '運動品牌最高 5%（Chill刷）', isLoginRequired: true, requiredPlan: 'Chill刷', validUntil: '2027-12-31' },

      // ── Pay著刷：台新Pay / LINE Pay / 全盈+Pay 最高 3.8% (每月上限 1000 點；Level 1 降為 1.3%) ──
      { id: 'rich_pay_taishin', storeId: 'all', paymentMethod: 'taishinpay', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '台新Pay 最高 3.8%（Pay著刷·Level 2）', isLoginRequired: true, requiredPlan: 'Pay著刷', excludedStoreIds: ['s1'] },
      { id: 'rich_pay_line',    storeId: 'all', paymentMethod: 'linepay',    extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: 'LINE Pay 最高 3.8%（Pay著刷·Level 2）', isLoginRequired: true, requiredPlan: 'Pay著刷', excludedStoreIds: ['s1'] },
      { id: 'rich_pay_plus',    storeId: 'all', paymentMethod: 'pluspay',    extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '全盈+PAY 最高 3.8%（Pay著刷·Level 2）', isLoginRequired: true, requiredPlan: 'Pay著刷', excludedStoreIds: ['s1'] },

      // ── 天天刷：超商(需台新Pay)、家樂福、大買家、唐吉訶德、LOPIA、藥妝 最高 3.8%（排除全聯 s1）──
      { id: 'rich_daily_cvs',  storeId: 'all', storeCategory: '超商', paymentMethod: 'taishinpay', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '7-11/全家(台新Pay)最高 3.8%（天天刷·Level 2）', isLoginRequired: true, requiredPlan: '天天刷' },
      { id: 'rich_daily_sm',   storeId: 'all', storeCategory: '超市', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '家樂福/大買家/唐吉訶德/LOPIA 最高 3.8%（天天刷·Level 2，不含全聯）', isLoginRequired: true, requiredPlan: '天天刷', excludedStoreIds: ['s1'] },
      { id: 'rich_daily_drug', storeId: 'all', storeCategory: '藥妝', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '部分藥妝屈臣氏/康是美最高 3.8%（天天刷·Level 2）', isLoginRequired: true, requiredPlan: '天天刷' },

      // ── 大筆刷：百貨、Outlet、居家裝修、時尚品味 最高 3.8% ──
      { id: 'rich_big_dept', storeId: 'all', storeCategory: '百貨', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '指定百貨/Outlet/居家時尚最高 3.8%（大筆刷·Level 2）', isLoginRequired: true, requiredPlan: '大筆刷' },

      // ── 好饗刷：餐飲美食、外送 最高 3.8% ──
      { id: 'rich_food_rest', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '各大餐廳/外送最高 3.8%（好饗刷·Level 2）', isLoginRequired: true, requiredPlan: '好饗刷' },
      { id: 'rich_food_fast', storeId: 'all', storeCategory: '速食', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '速食/餐飲通路最高 3.8%（好饗刷·Level 2）', isLoginRequired: true, requiredPlan: '好饗刷' },
      { id: 'rich_food_cafe', storeId: 'all', storeCategory: '咖啡', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '咖啡餐飲最高 3.8%（好饗刷·Level 2）', isLoginRequired: true, requiredPlan: '好饗刷' },

      // ── 數趣刷：指定網購平台、數位訂閱 最高 3.8% ──
      { id: 'rich_digi_online', storeId: 'all', storeCategory: '網購', paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '指定網購平台最高 3.8%（數趣刷·Level 2）', isLoginRequired: true, requiredPlan: '數趣刷' },
      { id: 'rich_digi_3c',     storeId: 'all', storeCategory: '3C',   paymentMethod: 'all', extraRate: 3.3, level1ExtraRate: 0.8, monthlyCap: 1000, description: '3C/數位訂閱最高 3.8%（數趣刷·Level 2）', isLoginRequired: true, requiredPlan: '數趣刷' },

      // ── 玩旅刷：海外實體消費、航空、訂房 最高 3.3% ──
      { id: 'rich_travel_jp',  storeId: 'overseas:JP',  paymentMethod: 'all', extraRate: 2.8, level1ExtraRate: 0.8, monthlyCap: 1000, description: '日本實體消費 3.3%（玩旅刷·Level 2）', isLoginRequired: true, requiredPlan: '玩旅刷' },
      { id: 'rich_travel_kr',  storeId: 'overseas:KR',  paymentMethod: 'all', extraRate: 2.8, level1ExtraRate: 0.8, monthlyCap: 1000, description: '韓國實體消費 3.3%（玩旅刷·Level 2）', isLoginRequired: true, requiredPlan: '玩旅刷' },
      { id: 'rich_travel_all', storeId: 'overseas:ALL', paymentMethod: 'all', extraRate: 2.8, level1ExtraRate: 0.8, monthlyCap: 1000, description: '海外實體/航空/訂房 3.3%（玩旅刷·Level 2）', isLoginRequired: true, requiredPlan: '玩旅刷' },

      // ── 假日刷：限週六日/國定假日一般消費 2% (daysOfWeek: [0, 6]) ──
      { id: 'rich_holiday', storeId: 'all', paymentMethod: 'all', extraRate: 1.5, level1ExtraRate: 0.8, daysOfWeek: [0, 6], isHolidayOnly: true, monthlyCap: 1000, description: '國定例假日一般消費 2%（假日刷·週六日限定）', isLoginRequired: true, requiredPlan: '假日刷', excludedStoreIds: ['s1', 's2'] },
    ]
  },

  // ── 富邦 J卡 ──────────────────────────────────────────────────
  {
    id: 'c3',
    name: '富邦 J卡',
    bank: '台北富邦',
    imageUrl: '/cards/jcard.png',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    officialUrl: 'https://www.fubon.com/banking/personal/credit_card/all_card/jcard/jcard.htm',
    affiliateUrl: 'https://www.fubon.com/banking/personal/credit_card/all_card/jcard/jcard.htm',
    isPromoted: true,
    priorityWeight: 70,
    promoHighlight: '日韓旅遊神卡！實體消費享最高 10% 狂飆回饋，LINE Pay 亦享加碼！',
    rewards: [
      { id: 'r8',  storeId: 's3',         paymentMethod: 'all',      extraRate: 2.0, monthlyCap: 200, description: '屈臣氏加碼 2.0%（需登錄·上限200元）', isLoginRequired: true },
      { id: 'r9',  storeId: 'all',        paymentMethod: 'linepay',  extraRate: 1.0, monthlyCap: 0,   description: 'LINE Pay加碼 1.0%（無上限）',         isLoginRequired: false, excludedStoreIds: ['s1'] },
      { id: 'r10', storeId: 'overseas:JP',paymentMethod: 'physical', extraRate: 9.0, monthlyCap: 600, description: '日本實體最高 10%（需登錄·上限600元）', isLoginRequired: true },
      { id: 'r11', storeId: 'overseas:KR',paymentMethod: 'physical', extraRate: 9.0, monthlyCap: 600, description: '韓國實體最高 10%（需登錄·上限600元）', isLoginRequired: true },
    ]
  },

  // ── 玉山 U Bear卡 ──────────────────────────────────────────────
  {
    id: 'c4',
    name: '玉山 U Bear卡',
    bank: '玉山銀行',
    imageUrl: '/cards/ubear.png',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'r12', storeId: 'all', paymentMethod: 'linepay', extraRate: 2.0, monthlyCap: 200, description: '指定行動支付加碼 2.0%（上限200元）', isLoginRequired: false, excludedStoreIds: ['s1'] },
      { id: 'r13', storeId: 'all', paymentMethod: 'jkopay',  extraRate: 2.0, monthlyCap: 200, description: '街口支付加碼 2.0%（上限200元）',     isLoginRequired: false, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 中國信託 LINE Pay卡 ──────────────────────────────────────
  {
    id: 'c5',
    name: '中國信託 LINE Pay卡',
    bank: '中國信託',
    imageUrl: '/cards/linepay_ctbc.jpg',
    baseRate: 1.0,
    overseasBaseRate: 2.8,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'r14',  storeId: 'all', paymentMethod: 'linepay', extraRate: 0,   monthlyCap: 0,   description: 'LINE POINTS 1% 回饋（無上限）',     isLoginRequired: false, excludedStoreIds: ['s1'] },
      { id: 'r14b', storeId: 'all', paymentMethod: 'linepay', extraRate: 2.0, monthlyCap: 100, description: '指定通路 LINE Pay 3%（需登錄·上限100點）', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 中國信託 ALL ME卡 ──────────────────────────────────────────
  {
    id: 'c6',
    name: '中國信託 ALL ME卡',
    bank: '中國信託',
    imageUrl: '/cards/allme.jpg',
    baseRate: 1.0,
    overseasBaseRate: 2.2,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'r15', storeId: 'all', paymentMethod: 'physical', extraRate: 7, monthlyCap: 500, description: '指定通路最高 8%（上限500點）', isLoginRequired: false, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 聯邦銀行 吉鶴卡 ──────────────────────────────────────────
  {
    id: 'c7',
    name: '聯邦銀行 吉鶴卡',
    bank: '聯邦銀行',
    imageUrl: '/cards/jihsun.png',
    baseRate: 2.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'r16', storeId: 'overseas:JP', paymentMethod: 'applepay', extraRate: 3.5, monthlyCap: 1000, description: '日本 Apple Pay 最高 4.5%（上限1000元）', isLoginRequired: false },
    ]
  },

  // ── 星展銀行 eco永續卡 ──────────────────────────────────────
  {
    id: 'c8',
    name: '星展銀行 eco永續卡',
    bank: '星展銀行',
    imageUrl: '/cards/eco.png',
    baseRate: 1.5,
    overseasBaseRate: 1.5,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'r17', storeId: 'overseas:JP', paymentMethod: 'physical', extraRate: 3.5, monthlyCap: 1000, description: '日韓星最高 5%（上限1000點）', isLoginRequired: false },
    ]
  },

  // ── 永豐銀行 大戶DAWHO卡 ──────────────────────────────────────
  {
    id: 'c9',
    name: '永豐銀行 大戶DAWHO卡',
    bank: '永豐銀行',
    imageUrl: '/cards/dawho.jpg',
    baseRate: 1.0,
    overseasBaseRate: 2.0,
    excludedBaseStoreIds: ['s1'],
    officialUrl: 'https://dawho.tw/hot/card/',
    affiliateUrl: 'https://bank.sinopac.com/sinopacBT/webevents/1809_mgm/index.html?c=OR3S3B8',
    isPromoted: true,
    priorityWeight: 75,
    promoHighlight: '大戶等級指定通路最高享 6% 回饋（加碼 5%），數位帳戶神卡！',
    plans: ['小戶等級', '中戶等級', '大戶等級'],
    planDetails: [
      { name: '小戶等級', description: '一般帳戶', maxRate: 2.0, icon: '🌱' },
      { name: '中戶等級', description: '月均餘額≥10萬', maxRate: 3.0, icon: '🌿' },
      { name: '大戶等級', description: '月均餘額≥30萬', maxRate: 6.0, icon: '🌳' },
    ],
    rewards: [
      { id: 'r18', storeId: 'all', paymentMethod: 'all', extraRate: 1.0, monthlyCap: 300, description: '小戶等級加碼 1%', isLoginRequired: true, requiredPlan: '小戶等級', excludedStoreIds: ['s1'] },
      { id: 'r19', storeId: 'all', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 600, description: '中戶等級加碼 2%', isLoginRequired: true, requiredPlan: '中戶等級', excludedStoreIds: ['s1'] },
      { id: 'r20', storeId: 'all', paymentMethod: 'all', extraRate: 5.0, monthlyCap: 1500, description: '大戶等級加碼 5%', isLoginRequired: true, requiredPlan: '大戶等級', excludedStoreIds: ['s1'] },
    ]
  },

  // ── 台新 OnCard卡 ──────────────────────────────────────────────
  {
    id: 'c12',
    name: '台新 OnCard卡',
    bank: '台新銀行',
    imageUrl: '/cards/oncardplus.png',
    baseRate: 0.5,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'oc_r1', storeId: 'all', paymentMethod: 'all', extraRate: 2.5, monthlyCap: 300, description: '設定指定店家模式，單一通路最高 3%（需登錄）', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 玉山 無限卡 ──────────────────────────────────────────────
  {
    id: 'c11',
    name: '玉山 無限卡',
    bank: '玉山銀行',
    imageUrl: '/cards/esun_unlimited.png',
    baseRate: 1.5,
    overseasBaseRate: 2.2,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'r22', storeId: 'all', paymentMethod: 'googlepay', extraRate: 1.0, monthlyCap: 0, description: 'Google Pay 指定通路 2.5%（無上限）', isLoginRequired: false, excludedStoreIds: ['s1'] },
      { id: 'r23', storeId: 'all', paymentMethod: 'applepay',  extraRate: 1.0, monthlyCap: 0, description: 'Apple Pay 指定通路 2.5%（無上限）',  isLoginRequired: false, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 玉山 Unicard ─────────────────────────────────────────────
  {
    id: 'c13',
    name: '玉山 Unicard',
    bank: '玉山銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    plans: ['簡單選', '任意選', 'UP選'],
    planDetails: [
      { name: '簡單選', description: '百大指定通路最高 3%', maxRate: 3.0, icon: '✨' },
      { name: '任意選', description: '自選 8 大通路最高 3.5%', maxRate: 3.5, icon: '🎯' },
      { name: 'UP選', description: '指定任務達成最高 4.5%（2027/1起訂閱199點/達標免費·不含街口/屈臣氏）', maxRate: 4.5, icon: '🚀' },
    ],
    rewards: [
      { id: 'uni_1', storeId: 'all', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 1000, description: '簡單選指定通路 3%（2027起不含街口/屈臣氏）', isLoginRequired: false, requiredPlan: '簡單選', excludedStoreIds: ['s1', 's3'] },
      { id: 'uni_2', storeId: 'all', paymentMethod: 'all', extraRate: 2.5, monthlyCap: 1000, description: '任意選指定通路 3.5%（2027起不含街口/屈臣氏）', isLoginRequired: false, requiredPlan: '任意選', excludedStoreIds: ['s1', 's3'] },
      { id: 'uni_3', storeId: 'all', paymentMethod: 'all', extraRate: 3.5, monthlyCap: 2000, description: 'UP選指定通路 4.5%（2027起不含街口/屈臣氏）', isLoginRequired: false, requiredPlan: 'UP選', excludedStoreIds: ['s1', 's3'] },
    ]
  },

  // ── 台新 玫瑰Giving卡 ────────────────────────────────────────
  {
    id: 'c14',
    name: '台新 玫瑰Giving卡',
    bank: '台新銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 3.0,
    excludedBaseStoreIds: ['s1', 's2'],
    rewards: [
      { id: 'rg_1', storeId: 'all', paymentMethod: 'all', extraRate: 2.0, daysOfWeek: [0, 6], isHolidayOnly: true, monthlyCap: 3000, description: '國內節假日最高 3%（需台新帳戶扣繳）', isLoginRequired: true, excludedStoreIds: ['s1', 's2'] },
    ]
  },

  // ── 聯邦 賴點卡 ──────────────────────────────────────────────
  {
    id: 'c15',
    name: '聯邦 賴點卡',
    bank: '聯邦銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 2.5,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'lp_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 0.5, monthlyCap: 0, description: '綁定自動扣繳國內 1.5% LINE POINTS（無上限）', isLoginRequired: true, excludedStoreIds: ['s1'] },
      { id: 'lp_2', storeId: 's3', paymentMethod: 'all', extraRate: 4.0, monthlyCap: 300, description: '偶數日指定藥妝加碼', isLoginRequired: true },
    ]
  },

  // ── 永豐 55688聯名卡 ─────────────────────────────────────────
  {
    id: 'c16',
    name: '永豐 55688聯名卡',
    bank: '永豐銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 2.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 't55688_1', storeId: 'all', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 300, description: '當月搭車享一般消費最高 3% T Points', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 匯豐 匯鑽卡 ──────────────────────────────────────────────
  {
    id: 'c17',
    name: '匯豐 匯鑽卡',
    bank: '匯豐銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'hsbc_d1', storeId: 'all', paymentMethod: 'jkopay', extraRate: 2.0, monthlyCap: 2000, description: '指定行動支付（街口/PAYPAL等）最高 3%（達成門檻可翻倍 6%）', isLoginRequired: false, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 匯豐 現金回饋御璽卡 ──────────────────────────────────────
  {
    id: 'c18',
    name: '匯豐 現金回饋御璽卡',
    bank: '匯豐銀行',
    imageUrl: '',
    baseRate: 1.22,
    overseasBaseRate: 2.22,
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 兆豐 e秒刷鈦金卡 ─────────────────────────────────────────
  {
    id: 'c19',
    name: '兆豐 e秒刷鈦金卡',
    bank: '兆豐銀行',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 0.5,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'mega_e1', storeId: 'all', paymentMethod: 'applepay', extraRate: 2.5, monthlyCap: 200, description: '網購/行動支付最高 3%（電子帳單+自動扣繳）', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 第一銀行 iLEO信用卡 ──────────────────────────────────────
  {
    id: 'c20',
    name: '第一銀行 iLEO信用卡',
    bank: '第一銀行',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 2.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'ileo_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 2.5, monthlyCap: 500, description: '指定行動支付（LINE Pay/台灣Pay等）最高 3%', isLoginRequired: true, excludedStoreIds: ['s1'] },
      { id: 'ileo_2', storeId: 'all', paymentMethod: 'taiwanpay', extraRate: 3.5, monthlyCap: 500, description: '台灣Pay 綁定加碼最高 4%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 華南 SnY信用卡 ───────────────────────────────────────────
  {
    id: 'c21',
    name: '華南 SnY信用卡',
    bank: '華南銀行',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'sny_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 4.5, monthlyCap: 300, description: '指定行動支付最高 5%（需達當月消費門檻）', isLoginRequired: true, excludedStoreIds: ['s1'] },
      { id: 'sny_2', storeId: 'all', paymentMethod: 'jkopay', extraRate: 4.5, monthlyCap: 300, description: '街口支付最高 5%（需達當月消費門檻）', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 彰化銀行 My樂現金回饋卡 ──────────────────────────────────
  {
    id: 'c22',
    name: '彰銀 My樂現金回饋卡',
    bank: '彰化銀行',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'chb_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 3.0, monthlyCap: 200, description: '指定行動支付（LINE Pay/台灣Pay等）登錄加碼', isLoginRequired: true, excludedStoreIds: ['s1'] },
      { id: 'chb_2', storeId: 'all', paymentMethod: 'taiwanpay', extraRate: 3.0, monthlyCap: 200, description: '台灣Pay 登錄加碼最高 3.5%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 遠東商銀 樂家+卡 ─────────────────────────────────────────
  {
    id: 'c23',
    name: '遠東 樂家+卡',
    bank: '遠東商銀',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 2.5,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'feib_1', storeId: 'all', storeCategory: '超市', paymentMethod: 'physical', extraRate: 4.5, monthlyCap: 500, description: '指定超市/量販/寵物最高 5%', isLoginRequired: true },
    ]
  },

  // ── 凱基 魔BUY卡 ─────────────────────────────────────────────
  {
    id: 'c24',
    name: '凱基 魔BUY卡',
    bank: '凱基銀行',
    imageUrl: '',
    baseRate: 0.7,
    overseasBaseRate: 0.7,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'kgi_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 3.3, monthlyCap: 300, description: '指定行動支付（LINE Pay/街口/Apple Pay等）登錄最高 4%', isLoginRequired: true, excludedStoreIds: ['s1'] },
      { id: 'kgi_2', storeId: 'all', paymentMethod: 'applepay', extraRate: 3.3, monthlyCap: 300, description: 'Apple Pay 登錄最高 4%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 樂天信用卡 Panda J卡 ─────────────────────────────────────
  {
    id: 'c25',
    name: '樂天 Panda J卡',
    bank: '樂天信用卡',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 1.5,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'rakuten_1', storeId: 'overseas:JP', paymentMethod: 'physical', extraRate: 3.5, monthlyCap: 500, description: '日本/韓國/泰國實體最高 5%', isLoginRequired: true },
    ]
  },

  // ── 王道銀行 簽帳金融卡 ──────────────────────────────────────
  {
    id: 'c26',
    name: '王道銀行 簽帳金融卡',
    bank: '王道銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'obank_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 2.0, monthlyCap: 300, description: '指定行動支付加碼回饋', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 上海商銀 ────────────────────────────────────────────────
  {
    id: 'c27',
    name: '上海商銀 小小兵回饋卡',
    bank: '上海商銀',
    imageUrl: '',
    baseRate: 1.234,
    overseasBaseRate: 2.234,
    officialUrl: 'https://www.scsb.com.tw/content/card/card03.html',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'scsb_m1', storeId: 'all', storeCategory: '超商', paymentMethod: 'all', extraRate: 3.766, monthlyCap: 300, description: '指定超商/超市完成扣繳最高 5%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },
  {
    id: 'c29',
    name: '上海商銀 Teresa卡 (極緻卡)',
    bank: '上海商銀',
    imageUrl: '',
    baseRate: 0.8,
    overseasBaseRate: 2.0,
    officialUrl: 'https://www.scsb.com.tw/content/card/card03.html',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'scsb_t1', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'all', extraRate: 3.0, monthlyCap: 500, description: '指定餐廳/外送/網購最高 3.8%', isLoginRequired: false },
      { id: 'scsb_t2', storeId: 'all', storeCategory: '網購', paymentMethod: 'all', extraRate: 3.0, monthlyCap: 500, description: '指定網購最高 3.8%', isLoginRequired: false },
    ]
  },
  {
    id: 'c30',
    name: '上海商銀 Visa簡單卡',
    bank: '上海商銀',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 2.0,
    officialUrl: 'https://www.scsb.com.tw/content/card/card03.html',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'scsb_s1', storeId: 'overseas:JP', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 0, description: '日韓實體消費 3% 無上限', isLoginRequired: false },
      { id: 'scsb_s2', storeId: 'overseas:KR', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 0, description: '日韓實體消費 3% 無上限', isLoginRequired: false },
    ]
  },

  // ── 合作金庫 ────────────────────────────────────────────────
  {
    id: 'c31',
    name: '合作金庫 卡娜赫拉的小動物悠遊聯名卡',
    bank: '合作金庫',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    officialUrl: 'https://www.tcb-bank.com.tw/personal-banking/credit-card/intro/overview',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'tcb_k1', storeId: 'all', paymentMethod: 'linepay', extraRate: 2.0, monthlyCap: 300, description: '指定行動支付加碼（依合庫最新公告）', isLoginRequired: false, excludedStoreIds: ['s1'] },
    ]
  },
  {
    id: 'c32',
    name: '合作金庫 漢來美食聯名卡',
    bank: '合作金庫',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 2.0,
    officialUrl: 'https://www.tcb-bank.com.tw/personal-banking/credit-card/intro/overview',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'tcb_h1', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'all', extraRate: 1.0, monthlyCap: 0, description: '漢來美食館內消費享折扣優惠', isLoginRequired: false },
    ]
  },
  {
    id: 'c33',
    name: '合作金庫 活力御璽卡',
    bank: '合作金庫',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.5,
    officialUrl: 'https://www.tcb-bank.com.tw/personal-banking/credit-card/intro/overview',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 土地銀行 ────────────────────────────────────────────────
  {
    id: 'c34',
    name: '土地銀行 icash2.0聯名鈦金卡',
    bank: '土地銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    officialUrl: 'https://www.landbank.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },
  {
    id: 'c35',
    name: '土地銀行 麟洋羽球認同卡',
    bank: '土地銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.5,
    officialUrl: 'https://www.landbank.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 臺灣企銀 ────────────────────────────────────────────────
  {
    id: 'c36',
    name: '臺灣企銀 永續生活卡',
    bank: '臺灣企銀',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 1.5,
    officialUrl: 'https://www.tbb.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'tbb_1', storeId: 'all', paymentMethod: 'all', extraRate: 2.0, monthlyCap: 500, description: '符合數位帳戶任務國內最高 2.5% / 海外 3.5%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },
  {
    id: 'c37',
    name: '臺灣企銀 銀色之愛信用卡',
    bank: '臺灣企銀',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    officialUrl: 'https://www.tbb.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 臺灣銀行 ────────────────────────────────────────────────
  {
    id: 'c38',
    name: '臺灣銀行 綠行卡',
    bank: '臺灣銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.5,
    officialUrl: 'https://www.bot.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'bot_1', storeId: 'all', paymentMethod: 'taiwanpay', extraRate: 1.0, monthlyCap: 300, description: '綠色交通/台灣Pay 加碼回饋', isLoginRequired: false, excludedStoreIds: ['s1'] },
    ]
  },
  {
    id: 'c39',
    name: '臺灣銀行 一卡通鈦金商旅卡',
    bank: '臺灣銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 2.0,
    officialUrl: 'https://www.bot.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 新光銀行 ────────────────────────────────────────────────
  {
    id: 'c40',
    name: '新光銀行 寰宇現金回饋卡',
    bank: '新光銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.5,
    officialUrl: 'https://www.skbank.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'skb_1', storeId: 'all', paymentMethod: 'applepay', extraRate: 2.0, monthlyCap: 300, description: '指定行動支付/網購最高 3%', isLoginRequired: true, excludedStoreIds: ['s1'] },
      { id: 'skb_2', storeId: 'all', paymentMethod: 'linepay', extraRate: 2.0, monthlyCap: 300, description: '指定行動支付最高 3%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 陽信銀行 ────────────────────────────────────────────────
  {
    id: 'c41',
    name: '陽信銀行 曜晶卡',
    bank: '陽信銀行',
    imageUrl: '',
    baseRate: 0.6,
    overseasBaseRate: 2.5,
    officialUrl: 'https://www.sunnybank.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 台中銀行 ────────────────────────────────────────────────
  {
    id: 'c42',
    name: '台中銀行 MySense悠遊御璽卡',
    bank: '台中銀行',
    imageUrl: '',
    baseRate: 0.5,
    overseasBaseRate: 1.0,
    officialUrl: 'https://www.tcbbank.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'tcbb_1', storeId: 'all', paymentMethod: 'linepay', extraRate: 9.5, monthlyCap: 300, description: '當期一般消費達檻享指定通路/支付最高 10%', isLoginRequired: true, excludedStoreIds: ['s1'] },
    ]
  },

  // ── 元大銀行 ────────────────────────────────────────────────
  {
    id: 'c43',
    name: '元大銀行 鑽金智富卡',
    bank: '元大銀行',
    imageUrl: '',
    baseRate: 1.2,
    overseasBaseRate: 2.2,
    officialUrl: 'https://www.yuantabank.com.tw/',
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },

  // ── 美國運通 ────────────────────────────────────────────────
  {
    id: 'c44',
    name: '美國運通 簽帳白金卡',
    bank: '美國運通',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 1.0,
    officialUrl: 'https://www.americanexpress.com/zh-tw/credit-cards/all-cards/',
    excludedBaseStoreIds: ['s1'],
    rewards: [
      { id: 'amex_1', storeId: 'all', storeCategory: '餐飲', paymentMethod: 'physical', extraRate: 1.0, monthlyCap: 0, description: '指定五星飯店餐飲兩人同行一人免費/折扣', isLoginRequired: false },
    ]
  },

  // ── 渣打 LINE Bank 聯名卡 ────────────────────────────────────
  {
    id: 'c28',
    name: '渣打 LINE Bank 聯名卡',
    bank: '渣打銀行',
    imageUrl: '',
    baseRate: 1.0,
    overseasBaseRate: 2.5,
    excludedBaseStoreIds: ['s1'],
    rewards: []
  },
];
