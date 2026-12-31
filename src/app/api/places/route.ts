import { NextResponse } from 'next/server';
import { getLocalizedStore } from '@/utils/storeLocalization';
import { checkRateLimit } from '@/lib/rateLimit';

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  primaryType?: string;
  location?: { latitude?: number; longitude?: number };
  types?: string[];
}

interface RawStoreEntry {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  address: string;
  updatedAt?: number;
}

interface ServerGridCacheEntry {
  rawStores: RawStoreEntry[];
  maxRadius: number;
  timestamp: number;
}

const SERVER_GRID_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 小時
const serverGridCache = new Map<string, ServerGridCacheEntry>();

const NON_COMMERCIAL_TYPES = new Set([
  'park',
  'playground',
  'athletic_field',
  'sports_complex',
  'stadium',
  'school',
  'primary_school',
  'secondary_school',
  'university',
  'preschool',
  'library',
  'museum',
  'place_of_worship',
  'church',
  'hindu_temple',
  'mosque',
  'synagogue',
  'cemetery',
  'bus_station',
  'bus_stop',
  'subway_station',
  'train_station',
  'transit_station',
  'local_government_office',
  'city_hall',
  'courthouse',
  'police',
  'fire_station',
  'post_office',
  'natural_feature',
  'campground',
]);

const NON_COMMERCIAL_NAME_REGEX =
  /(籃球場|排球場|網球場|羽球場|棒球場|足球場|運動場|操場|公園|涼亭|公廁|廁所|宿舍|警衛室|大門|停車場出入口|變電站|機房|土地公|廟|教會|教堂|宮廟)/i;

function isConsumablePlace(name: string, types: string[] = [], primaryType = ''): boolean {
  if (NON_COMMERCIAL_NAME_REGEX.test(name)) return false;
  if (primaryType && NON_COMMERCIAL_TYPES.has(primaryType)) return false;
  const hasCommercialType = types.some((t) =>
    [
      'supermarket',
      'grocery_or_supermarket',
      'grocery_store',
      'convenience_store',
      'bakery',
      'cafe',
      'coffee_shop',
      'restaurant',
      'food',
      'fast_food_restaurant',
      'meal_takeaway',
      'pharmacy',
      'drugstore',
      'hospital',
      'dentist',
      'doctor',
      'beauty_salon',
      'hair_care',
      'gas_station',
      'parking',
      'bank',
      'lodging',
      'hotel',
      'department_store',
      'shopping_mall',
      'clothing_store',
      'shoe_store',
      'electronics_store',
      'book_store',
      'home_goods_store',
      'furniture_store',
      'pet_store',
      'veterinary_care',
      'gym',
      'fitness_center',
      'movie_theater',
      'store',
    ].includes(t)
  );
  if (!hasCommercialType && types.some((t) => NON_COMMERCIAL_TYPES.has(t))) {
    return false;
  }
  return true;
}

function mapBrandStore(
  rawId: string,
  name: string,
  defaultCategory: string
): { id: string; category: string } {
  let id = rawId;
  let category = defaultCategory;
  if (name.includes('大全聯') || name.includes('大潤發') || name.toLowerCase().includes('mega px mart') || name.toLowerCase().includes('rt-mart')) {
    id = 's1_mega';
    category = '量販';
  } else if (name.includes('全聯') || name.toLowerCase().includes('px mart')) {
    id = 's1';
    category = '超市';
  } else if (name.toUpperCase().includes('7-ELEVEN') || name.includes('7-11') || name.includes('統一超商')) {
    id = 's2';
    category = '超商';
  } else if (name.includes('屈臣氏') || name.toLowerCase().includes('watsons')) {
    id = 's3';
    category = '藥妝';
  } else if (name.includes('星巴克') || name.toLowerCase().includes('starbucks')) {
    id = 's4';
    category = '咖啡';
  } else if (name.includes('麥當勞') || name.toLowerCase().includes('mcdonald')) {
    id = 's5';
    category = '餐飲';
  } else if (name.includes('康是美') || name.toLowerCase().includes('cosmed')) {
    id = 's6';
    category = '藥妝';
  } else if (name.includes('全家') || name.toLowerCase().includes('familymart')) {
    id = 's7';
    category = '超商';
  }
  return { id, category };
}

async function queryOsmLocation(queryText: string): Promise<{ name: string; lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(queryText)}`,
      {
        headers: { 'User-Agent': 'PaySmartCreditMap/1.0' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ display_name?: string; lat?: string; lon?: string }>;
    const first = rows?.[0];
    if (!first?.lat || !first?.lon) return null;
    const lat = parseFloat(first.lat);
    const lng = parseFloat(first.lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
    return { name: first.display_name || queryText, lat, lng };
  } catch {
    return null;
  }
}

function mapOsmTagsToCategory(tags: Record<string, string>): string {
  const shop = tags.shop || '';
  const amenity = tags.amenity || '';
  if (shop === 'convenience') return '超商';
  if (shop === 'supermarket') return '超市';
  if (shop === 'department_store' || shop === 'mall') return '百貨';
  if (shop === 'bakery') return '烘焙甜點';
  if (shop === 'chemist' || amenity === 'pharmacy') return '藥妝';
  if (shop === 'clothes' || shop === 'fashion') return '服飾';
  if (shop === 'electronics' || shop === 'mobile_phone') return '3C';
  if (shop === 'books') return '書店';
  if (amenity === 'cafe') return '咖啡';
  if (amenity === 'restaurant' || amenity === 'fast_food' || amenity === 'food_court') return '餐飲';
  if (amenity === 'fuel') return '加油站';
  if (amenity === 'clinic' || amenity === 'hospital' || amenity === 'dentist') return '醫療診所';
  if (shop === 'hairdresser' || shop === 'beauty') return '美容美髮';
  if (shop) return '商店';
  return '一般店家';
}

async function queryOsmOverpassStores(lat: number, lng: number, radiusMeters: number): Promise<RawStoreEntry[]> {
  try {
    const r = Math.min(2000, Math.max(150, Math.round(radiusMeters)));
    const ql = `[out:json][timeout:8];(node["shop"]["name"](around:${r},${lat},${lng});node["amenity"~"^(restaurant|cafe|fast_food|pharmacy|fuel|clinic|dentist|bank)$"]["name"](around:${r},${lat},${lng});way["shop"]["name"](around:${r},${lat},${lng});way["amenity"~"^(restaurant|cafe|fast_food|pharmacy|fuel)$"]["name"](around:${r},${lat},${lng}););out center 25;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(ql)}`,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      elements?: Array<{
        type: string;
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat?: number; lon?: number };
        tags?: Record<string, string>;
      }>;
    };
    const nowTs = Date.now();
    const out: RawStoreEntry[] = [];
    for (const el of json.elements || []) {
      const tags = el.tags || {};
      const name = tags.name?.trim();
      const sLat = el.lat ?? el.center?.lat;
      const sLng = el.lon ?? el.center?.lon;
      if (!name || typeof sLat !== 'number' || typeof sLng !== 'number') continue;
      if (!isConsumablePlace(name)) continue;
      const mapped = mapBrandStore(`osm_${el.type}_${el.id}`, name, mapOsmTagsToCategory(tags));
      out.push({
        id: mapped.id,
        name,
        category: mapped.category,
        lat: sLat,
        lng: sLng,
        address: '',
        updatedAt: nowTs,
      });
    }
    return out.slice(0, 20);
  } catch {
    return [];
  }
}

function getServerGridKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)}:${lng.toFixed(3)}`;
}

function getSupabaseRestConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || url.includes('your-project-id')) return null;
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'supabase.co') return null;
    return { url: url.replace(/\/$/, ''), key };
  } catch {
    return null;
  }
}

async function queryDbStores(lat: number, lng: number, radiusMeters: number): Promise<RawStoreEntry[]> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return [];
  try {
    const dLat = radiusMeters / 111320;
    const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const dLng = radiusMeters / (111320 * cosLat);
    const params = new URLSearchParams({
      select: 'id,name,category,lat,lng,updated_at',
      lat: `gte.${lat - dLat}`,
      lng: `gte.${lng - dLng}`,
      order: 'updated_at.desc',
      limit: '30',
    });
    // PostgREST 同欄位雙重條件需重複參數
    const queryStr = `${params.toString()}&lat=lte.${lat + dLat}&lng=lte.${lng + dLng}`;
    const res = await fetch(`${cfg.url}/rest/v1/cached_stores?${queryStr}`, {
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      id: string;
      name: string;
      category: string;
      lat: number;
      lng: number;
      updated_at: string;
    }>;
    return rows
      .filter((r) => isConsumablePlace(r.name))
      .map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        lat: r.lat,
        lng: r.lng,
        address: '',
        updatedAt: new Date(r.updated_at).getTime() || Date.now(),
      }));
  } catch {
    return [];
  }
}

async function upsertDbStores(rawStores: RawStoreEntry[], gridKey: string): Promise<void> {
  const cfg = getSupabaseRestConfig();
  if (!cfg || rawStores.length === 0) return;
  try {
    const nowIso = new Date().toISOString();
    const payload = rawStores.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      lat: s.lat,
      lng: s.lng,
      grid_key: gridKey,
      updated_at: nowIso,
    }));
    await fetch(`${cfg.url}/rest/v1/cached_stores`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // 靜默忽略寫入錯誤，不影響主流程
  }
}

export async function GET(request: Request) {
  // IP 速率限制保護（每分鐘單一 IP 最多 15 次）
  const rateLimit = checkRateLimit(request, { limit: 15, windowMs: 60 * 1000 });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `請求過於頻繁（每分鐘上限 15 次），請等待 ${rateLimit.resetInSec} 秒後再試。`,
        isRateLimited: true,
        stores: [],
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.resetInSec),
        },
      }
    );
  }

  const { searchParams } = new URL(request.url);
  const queryText = searchParams.get('q')?.trim();
  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');
  const radius = searchParams.get('radius') || '500'; // Default 500m
  const clientApiKey = searchParams.get('apiKey');
  const lang = searchParams.get('lang') || 'zh-TW';
  const forceRefresh = searchParams.get('forceRefresh') === '1';

  // 若帶入 q 參數，優先用 Google Places Text Search，無金鑰或失敗時自動降級為免費 OSM Nominatim
  if (queryText) {
    const apiKey = clientApiKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (apiKey) {
      try {
        const textRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'places.displayName,places.location',
          },
          body: JSON.stringify({
            textQuery: queryText,
            languageCode: lang,
            maxResultCount: 1,
          }),
        });
        if (textRes.ok) {
          const textData = (await textRes.json()) as {
            places?: Array<{ displayName?: { text?: string }; location?: { latitude?: number; longitude?: number } }>;
          };
          const first = textData.places?.[0];
          if (first?.location?.latitude && first?.location?.longitude) {
            return NextResponse.json({
              location: {
                name: first.displayName?.text || queryText,
                lat: first.location.latitude,
                lng: first.location.longitude,
              },
            });
          }
        }
      } catch {
        // 降級改用免費 OSM Nominatim
      }
    }

    const osmLoc = await queryOsmLocation(queryText);
    if (osmLoc) {
      return NextResponse.json({ location: osmLoc, fromOsm: true });
    }
    return NextResponse.json({ error: `找不到「${queryText}」的位置` }, { status: 404 });
  }

  if (!lat || !lng) {
    return NextResponse.json({ error: 'Missing lat or lng' }, { status: 400 });
  }

  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);
  const radiusNum = parseFloat(radius) || 500.0;
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
    return NextResponse.json({ error: 'Invalid lat or lng' }, { status: 400 });
  }

  // 1. 後端記憶體座標網格快取（小數第 3 位, TTL 12 小時；不含樓層與分類）
  const serverGridKey = getServerGridKey(latNum, lngNum);
  if (!forceRefresh) {
    const cached = serverGridCache.get(serverGridKey);
    if (cached && Date.now() - cached.timestamp <= SERVER_GRID_CACHE_TTL_MS && radiusNum <= cached.maxRadius) {
      const stores = cached.rawStores
        .filter((s) => isConsumablePlace(s.name))
        .map((s) => getLocalizedStore(s, lang));
      return NextResponse.json({ stores, cached: true });
    }

    // 2. 查 Supabase 共用店家資料庫（12 小時內有人搜尋過就直接回傳，不花費 Google API）
    const dbStores = await queryDbStores(latNum, lngNum, radiusNum);
    const hasFreshDb = dbStores.some(
      (s) => s.updatedAt && Date.now() - s.updatedAt <= SERVER_GRID_CACHE_TTL_MS
    );
    if (hasFreshDb && dbStores.length > 0) {
      serverGridCache.set(serverGridKey, {
        rawStores: dbStores,
        maxRadius: radiusNum,
        timestamp: Date.now(),
      });
      const stores = dbStores.map((s) => getLocalizedStore(s, lang));
      return NextResponse.json({ stores, cached: true, fromDb: true });
    }
  }

  const apiKey = clientApiKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    const dbStores = await queryDbStores(latNum, lngNum, radiusNum);
    if (dbStores.length > 0) {
      const stores = dbStores.map((s) => getLocalizedStore(s, lang));
      return NextResponse.json({ stores, fromDbFallback: true, missingKey: true });
    }
    const osmStores = await queryOsmOverpassStores(latNum, lngNum, radiusNum);
    if (osmStores.length > 0) {
      await upsertDbStores(osmStores, serverGridKey);
      const stores = osmStores.map((s) => getLocalizedStore(s, lang));
      return NextResponse.json({ stores, fromOsmFallback: true, missingKey: true });
    }
    return NextResponse.json({
      error: '尚未設定 Google Maps API 金鑰（且此區暫無免費地圖店家資料），請至「我的」設定金鑰或移動至其他區域。',
      missingKey: true,
      stores: []
    }, { status: 400 });
  }

  try {
    // 開放搜尋周邊可消費店家（排除純行政區、公園、球場、學校、車站、宗教場所等非消費地標）
    const requestBody = {
      excludedTypes: [
        "locality",
        "postal_code",
        "country",
        "administrative_area_level_1",
        "administrative_area_level_2",
        "park",
        "playground",
        "athletic_field",
        "sports_complex",
        "stadium",
        "school",
        "university",
        "place_of_worship",
        "cemetery",
        "bus_station",
        "transit_station",
      ],
      maxResultCount: 20,
      rankPreference: "DISTANCE",
      languageCode: lang,
      locationRestriction: {
        circle: {
          center: {
            latitude: parseFloat(lat),
            longitude: parseFloat(lng)
          },
          radius: parseFloat(radius) || 500.0
        }
      }
    };

    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.primaryType,places.location,places.types'
      },
      body: JSON.stringify(requestBody)
    });

    const responseText = await response.text();
    let data: { places?: GooglePlace[]; error?: { message?: string; status?: string } } = {};
    try {
      data = JSON.parse(responseText);
    } catch {
      // Google returned non-JSON (HTML error page, etc.)
      console.error('Places API non-JSON response:', responseText.slice(0, 300));
    }

    if (!response.ok) {
      const errMsg = data.error?.message || responseText.slice(0, 200) || '';
      const errStatus = data.error?.status || '';
      const isQuota = response.status === 429 ||
        errStatus === 'RESOURCE_EXHAUSTED' ||
        errMsg.toLowerCase().includes('quota') ||
        errMsg.toLowerCase().includes('rate limit') ||
        errMsg.toLowerCase().includes('over query limit') ||
        errMsg.toLowerCase().includes('billing');
      const isKeyInvalid = response.status === 400 || response.status === 403 ||
        errMsg.toLowerCase().includes('api_key_invalid') ||
        errMsg.toLowerCase().includes('not authorized') ||
        errMsg.toLowerCase().includes('request denied') ||
        errMsg.toLowerCase().includes('not enabled');

      if (isQuota || isKeyInvalid || !response.ok) {
        // 即使 API 額度滿了或發生錯誤，優先從 Supabase 資料庫撈取歷史店家資料，其次使用免費 OSM Overpass
        const dbStores = await queryDbStores(latNum, lngNum, radiusNum);
        if (dbStores.length > 0) {
          const stores = dbStores.map((s) => getLocalizedStore(s, lang));
          return NextResponse.json(
            {
              stores,
              fromDbFallback: true,
              isQuotaExceeded: isQuota,
              quotaType: isQuota ? 'google_maps' : undefined,
            },
            { status: 200 }
          );
        }
        const osmStores = await queryOsmOverpassStores(latNum, lngNum, radiusNum);
        if (osmStores.length > 0) {
          await upsertDbStores(osmStores, serverGridKey);
          const stores = osmStores.map((s) => getLocalizedStore(s, lang));
          return NextResponse.json(
            {
              stores,
              fromOsmFallback: true,
              isQuotaExceeded: isQuota,
              quotaType: isQuota ? 'google_maps' : undefined,
            },
            { status: 200 }
          );
        }
      }

      if (isQuota) {
        return NextResponse.json({
          error: '⚠️ Google Maps API 金鑰已達調用上限 (Quota Exceeded)！請前往「我的」更新金鑰。',
          isQuotaExceeded: true, quotaType: 'google_maps', stores: []
        }, { status: 429 });
      }
      if (isKeyInvalid) {
        return NextResponse.json({
          error: `金鑰驗證失敗（${response.status}${errStatus ? ' ' + errStatus : ''}）：${errMsg || '請確認金鑰是否已在 Google Cloud Console 啟用 Places API (New)。'}`,
          stores: []
        }, { status: response.status });
      }

      return NextResponse.json({ error: errMsg || 'Places API 回傳錯誤', stores: [] }, { status: response.status });
    }

    if (!data.places || data.places.length === 0) {
      return NextResponse.json({ stores: [] });
    }

    // Filter out non-consumable landmarks and map Google Place results to our Store format
    const consumablePlaces = data.places.filter((place: GooglePlace) =>
      isConsumablePlace(
        place.displayName?.text || '',
        place.types || [],
        place.primaryType || ''
      )
    );

    const rawStores = consumablePlaces.map((place: GooglePlace, index: number) => {
      // Try to determine category based on types
      let category = '一般店家';
      const types = place.types || [];
      const primaryType = place.primaryType || '';
      if (types.includes('supermarket') || types.includes('grocery_or_supermarket') || primaryType === 'supermarket') category = '超市';
      else if (types.includes('convenience_store') || primaryType === 'convenience_store') category = '超商';
      else if (types.includes('bakery') || primaryType === 'bakery') category = '烘焙甜點';
      else if (types.includes('cafe') || primaryType === 'cafe') category = '咖啡';
      else if (types.includes('restaurant') || types.includes('food') || primaryType === 'restaurant') category = '餐飲';
      else if (types.includes('pharmacy') || types.includes('drugstore') || primaryType === 'pharmacy') category = '藥妝';
      else if (types.includes('hospital') || types.includes('dentist') || types.includes('doctor') || primaryType === 'hospital') category = '醫療診所';
      else if (types.includes('beauty_salon') || types.includes('hair_care') || primaryType === 'beauty_salon' || primaryType === 'hair_care') category = '美容美髮';
      else if (types.includes('gas_station') || primaryType === 'gas_station') category = '加油站';
      else if (types.includes('parking') || primaryType === 'parking') category = '停車場';
      else if (types.includes('bank') || types.includes('atm') || primaryType === 'bank') category = '銀行';
      else if (types.includes('lodging') || types.includes('hotel') || primaryType === 'lodging') category = '住宿旅遊';
      else if (types.includes('department_store') || types.includes('shopping_mall') || primaryType === 'shopping_mall') category = '百貨';
      else if (types.includes('clothing_store') || primaryType === 'clothing_store') category = '服飾';
      else if (types.includes('electronics_store') || primaryType === 'electronics_store') category = '3C';
      else if (types.includes('book_store') || primaryType === 'book_store') category = '書店';
      else if (types.includes('home_goods_store') || primaryType === 'home_goods_store') category = '生活用品';
      else if (types.includes('pet_store') || types.includes('veterinary_care')) category = '寵物';
      else if (types.includes('gym') || types.includes('fitness_center')) category = '運動健身';
      else if (types.includes('store') || primaryType === 'store') category = '商店';

      let id = place.id || `place_${index}`;
      const name = place.displayName?.text || 'Unknown Store';

      // Map to mock store IDs so rewards work
      // ⚠️ 特別注意區分「大全聯 / 大潤發」與「一般全聯」
      if (name.includes('大全聯') || name.includes('大潤發') || name.toLowerCase().includes('mega px mart') || name.toLowerCase().includes('rt-mart')) {
        id = 's1_mega';
        category = '量販';
      } else if (name.includes('全聯') || name.toLowerCase().includes('px mart')) {
        id = 's1';
        category = '超市';
      }
      else if (name.toUpperCase().includes('7-ELEVEN') || name.includes('7-11') || name.includes('統一超商')) id = 's2';
      else if (name.includes('屈臣氏') || name.toLowerCase().includes('watsons')) id = 's3';
      else if (name.includes('星巴克') || name.toLowerCase().includes('starbucks')) id = 's4';
      else if (name.includes('麥當勞') || name.toLowerCase().includes('mcdonald')) id = 's5';
      else if (name.includes('康是美') || name.toLowerCase().includes('cosmed')) id = 's6';
      else if (name.includes('全家') || name.toLowerCase().includes('familymart')) id = 's7';

      const nowTs = Date.now();
      return {
        id,
        name,
        category,
        lat: place.location?.latitude || 0,
        lng: place.location?.longitude || 0,
        address: '',
        updatedAt: nowTs,
      };
    });

    // 寫入 Supabase 全站共用資料庫（讓其他人不用再花費 API）
    await upsertDbStores(rawStores, serverGridKey);

    // 寫入後端網格快取（12 小時，保留涵蓋的最大半徑）
    const prevServerCache = serverGridCache.get(serverGridKey);
    const nextMaxRadius = forceRefresh ? radiusNum : Math.max(prevServerCache?.maxRadius ?? 0, radiusNum);
    serverGridCache.set(serverGridKey, {
      rawStores,
      maxRadius: nextMaxRadius,
      timestamp: Date.now(),
    });

    // Apply customer nationality localization
    const stores = rawStores.map((s) => getLocalizedStore(s, lang));

    return NextResponse.json({ stores });
  } catch (error) {
    console.error('Error fetching places:', error);
    return NextResponse.json({ error: 'Internal server error', stores: [] }, { status: 500 });
  }
}
