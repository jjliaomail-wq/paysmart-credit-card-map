import { Store } from '@/data/mockData';

export type NationalityLocale = 'zh-TW' | 'en' | 'ja' | 'ko' | 'zh-CN';

export interface NationalityOption {
  code: NationalityLocale;
  name: string;
  flag: string;
  country: string;
}

export const NATIONALITY_OPTIONS: NationalityOption[] = [
  { code: 'zh-TW', name: '繁體中文', flag: '🇹🇼', country: '台灣 (預設)' },
  { code: 'en', name: 'English', flag: '🇺🇸', country: '美國 / 國際' },
  { code: 'ja', name: '日本語', flag: '🇯🇵', country: '日本' },
  { code: 'ko', name: '한국어', flag: '🇰🇷', country: '韓國' },
  { code: 'zh-CN', name: '简体中文', flag: '🇨🇳', country: '中國 / 大陸' },
];

export const STORE_NAME_TRANSLATIONS: Record<string, Record<NationalityLocale, string>> = {
  s1: {
    'zh-TW': '全聯福利中心 (中山店)',
    'en': 'PX Mart (Zhongshan)',
    'ja': 'PXマート (中山店)',
    'ko': 'PX마트 (중산점)',
    'zh-CN': '全联福利中心 (中山店)',
  },
  s2: {
    'zh-TW': '7-ELEVEn (建國門市)',
    'en': '7-Eleven (Jianguo)',
    'ja': 'セブン-イレブン (建国店)',
    'ko': '세븐일레븐 (젠궈점)',
    'zh-CN': '7-Eleven (建国门市)',
  },
  s3: {
    'zh-TW': '屈臣氏 (忠孝店)',
    'en': 'Watsons (Zhongxiao)',
    'ja': 'ワトソンズ (忠孝店)',
    'ko': '왓슨스 (중샤오점)',
    'zh-CN': '屈臣氏 (忠孝店)',
  },
  s4: {
    'zh-TW': '星巴克 (復興門市)',
    'en': 'Starbucks (Fuxing)',
    'ja': 'スターバックス (復興店)',
    'ko': '스타벅스 (푸싱점)',
    'zh-CN': '星巴克 (复兴门市)',
  },
  s5: {
    'zh-TW': '麥當勞 (林森店)',
    'en': "McDonald's (Linsen)",
    'ja': 'マクドナルド (林森店)',
    'ko': '맥도날드 (린선점)',
    'zh-CN': '麦当劳 (林森店)',
  },
  s6: {
    'zh-TW': '康是美 (復南店)',
    'en': 'COSMED (Funan)',
    'ja': 'コスメド (復南店)',
    'ko': '코斯메드 (푸난점)',
    'zh-CN': '康是美 (复南店)',
  },
  s7: {
    'zh-TW': '全家便利商店 (民生店)',
    'en': 'FamilyMart (Minsheng)',
    'ja': 'ファミリーマート (民生店)',
    'ko': '패밀리마트 (민성점)',
    'zh-CN': '全家便利店 (民生店)',
  },
};

export const CATEGORY_TRANSLATIONS: Record<string, Record<NationalityLocale, string>> = {
  '超市': { 'zh-TW': '超市', 'en': 'Supermarket', 'ja': 'スーパー', 'ko': '슈퍼마켓', 'zh-CN': '超市' },
  '超商': { 'zh-TW': '超商', 'en': 'Convenience Store', 'ja': 'コンビニ', 'ko': '편의점', 'zh-CN': '便利店' },
  '藥妝': { 'zh-TW': '藥妝', 'en': 'Drugstore', 'ja': 'ドラッグストア', 'ko': '드럭스토어', 'zh-CN': '药妆店' },
  '咖啡': { 'zh-TW': '咖啡', 'en': 'Cafe', 'ja': 'カフェ', 'ko': '카페', 'zh-CN': '咖啡厅' },
  '速食': { 'zh-TW': '速食', 'en': 'Fast Food', 'ja': 'ファストフード', 'ko': '패스트푸드', 'zh-CN': '快餐' },
  '餐飲': { 'zh-TW': '餐飲', 'en': 'Restaurant', 'ja': 'レストラン', 'ko': '음식점', 'zh-CN': '餐饮' },
  '百貨': { 'zh-TW': '百貨', 'en': 'Department Store', 'ja': 'デパート', 'ko': '백화점', 'zh-CN': '百货商场' },
  '服飾': { 'zh-TW': '服飾', 'en': 'Clothing', 'ja': 'ファッション', 'ko': '의류', 'zh-CN': '服饰' },
  '3C': { 'zh-TW': '3C 數位', 'en': 'Electronics', 'ja': '家電・デジタル', 'ko': '전자기기', 'zh-CN': '数码家电' },
  '書店': { 'zh-TW': '書店', 'en': 'Bookstore', 'ja': '書店', 'ko': '서점', 'zh-CN': '书店' },
  '生活用品': { 'zh-TW': '生活用品', 'en': 'Home Goods', 'ja': '日用品', 'ko': '생활용품', 'zh-CN': '生活用品' },
  '商店': { 'zh-TW': '商店', 'en': 'Store', 'ja': '店舗', 'ko': '상점', 'zh-CN': '商店' },
  '其他': { 'zh-TW': '其他', 'en': 'Other', 'ja': 'その他', 'ko': '기타', 'zh-CN': '其他' },
};

const BRAND_LOCALIZATION_RULES: Array<{
  match: RegExp;
  names: Record<NationalityLocale, string>;
}> = [
  {
    match: /7[- ]?eleven|統一超商/i,
    names: { 'zh-TW': '7-ELEVEn', 'en': '7-Eleven', 'ja': 'セブン-イレブン', 'ko': '세븐일레븐', 'zh-CN': '7-Eleven' }
  },
  {
    match: /全家|familymart/i,
    names: { 'zh-TW': '全家便利商店', 'en': 'FamilyMart', 'ja': 'ファミリーマート', 'ko': '패밀리마트', 'zh-CN': '全家便利店' }
  },
  {
    match: /大全聯|mega px mart/i,
    names: { 'zh-TW': '大全聯', 'en': 'Mega PX Mart', 'ja': 'メガPXマート', 'ko': '메가 PX마트', 'zh-CN': '大全联' }
  },
  {
    match: /全聯|px\s*mart/i,
    names: { 'zh-TW': '全聯福利中心', 'en': 'PX Mart', 'ja': 'PXマート', 'ko': 'PX마트', 'zh-CN': '全联福利中心' }
  },
  {
    match: /星巴克|starbucks/i,
    names: { 'zh-TW': '星巴克', 'en': 'Starbucks', 'ja': 'スターバックス', 'ko': '스타벅스', 'zh-CN': '星巴克' }
  },
  {
    match: /麥當勞|mcdonald/i,
    names: { 'zh-TW': '麥當勞', 'en': "McDonald's", 'ja': 'マクドナルド', 'ko': '맥도날드', 'zh-CN': '麦当劳' }
  },
  {
    match: /肯德基|kfc/i,
    names: { 'zh-TW': '肯德基', 'en': 'KFC', 'ja': 'ケンタッキー', 'ko': 'KFC', 'zh-CN': '肯德基' }
  },
  {
    match: /屈臣氏|watsons/i,
    names: { 'zh-TW': '屈臣氏', 'en': 'Watsons', 'ja': 'ワトソンズ', 'ko': '왓슨스', 'zh-CN': '屈臣氏' }
  },
  {
    match: /康是美|cosmed/i,
    names: { 'zh-TW': '康是美', 'en': 'COSMED', 'ja': 'コスメド', 'ko': '코스메드', 'zh-CN': '康是美' }
  },
  {
    match: /家樂福|carrefour/i,
    names: { 'zh-TW': '家樂福', 'en': 'Carrefour', 'ja': 'カルフール', 'ko': '까르푸', 'zh-CN': '家乐福' }
  },
  {
    match: /大潤發|rt[- ]?mart/i,
    names: { 'zh-TW': '大潤發', 'en': 'RT-Mart', 'ja': 'RTマート', 'ko': 'RT마트', 'zh-CN': '大润发' }
  },
  {
    match: /摩斯漢堡|mos burger/i,
    names: { 'zh-TW': '摩斯漢堡', 'en': 'MOS Burger', 'ja': 'モスバーガー', 'ko': '모스버거', 'zh-CN': '摩斯汉堡' }
  },
  {
    match: /路易莎|louisa/i,
    names: { 'zh-TW': '路易莎咖啡', 'en': 'Louisa Coffee', 'ja': 'ルイサコーヒー', 'ko': '루이사 커피', 'zh-CN': '路易莎咖啡' }
  },
  {
    match: /寶雅|poya/i,
    names: { 'zh-TW': '寶雅 POYA', 'en': 'POYA', 'ja': 'ポヤ (POYA)', 'ko': '포야 (POYA)', 'zh-CN': '宝雅 POYA' }
  },
  {
    match: /無印良品|muji/i,
    names: { 'zh-TW': '無印良品', 'en': 'MUJI', 'ja': '無印良品', 'ko': '무인양품', 'zh-CN': '无印良品' }
  },
  {
    match: /優衣庫|uniqlo/i,
    names: { 'zh-TW': 'UNIQLO 優衣庫', 'en': 'UNIQLO', 'ja': 'ユニクロ', 'ko': '유니클로', 'zh-CN': '优衣库' }
  },
  {
    match: /誠品|eslite/i,
    names: { 'zh-TW': '誠品生活', 'en': 'eslite spectrum', 'ja': '誠品生活', 'ko': '에스라이트', 'zh-CN': '诚品生活' }
  }
];

export function getLocalizedStore(store: Store, locale: string = 'zh-TW'): Store {
  const targetLocale = (['zh-TW', 'en', 'ja', 'ko', 'zh-CN'].includes(locale) ? locale : 'zh-TW') as NationalityLocale;

  let localizedName = store.name;
  if (store.id && STORE_NAME_TRANSLATIONS[store.id]?.[targetLocale]) {
    localizedName = STORE_NAME_TRANSLATIONS[store.id][targetLocale];
  } else {
    for (const rule of BRAND_LOCALIZATION_RULES) {
      if (rule.match.test(store.name)) {
        const brand = rule.names[targetLocale];
        const branchMatch = store.name.match(/\((.*?)\)|（(.*?)）/);
        if (branchMatch) {
          const branch = branchMatch[1] || branchMatch[2];
          localizedName = `${brand} (${branch})`;
        } else {
          localizedName = brand;
        }
        break;
      }
    }
  }

  const localizedCategory = CATEGORY_TRANSLATIONS[store.category]?.[targetLocale] || store.category;

  return {
    ...store,
    name: localizedName,
    category: localizedCategory,
  };
}
