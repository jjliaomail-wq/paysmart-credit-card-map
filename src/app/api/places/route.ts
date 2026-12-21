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
}

interface ServerGridCacheEntry {
  rawStores: RawStoreEntry[];
  maxRadius: number;
  timestamp: number;
}

const SERVER_GRID_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 小時
const serverGridCache = new Map<string, ServerGridCacheEntry>();

function getServerGridKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)}:${lng.toFixed(3)}`;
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
  const lat = searchParams.get('lat');
  const lng = searchParams.get('lng');
  const radius = searchParams.get('radius') || '500'; // Default 500m
  const clientApiKey = searchParams.get('apiKey');
  const lang = searchParams.get('lang') || 'zh-TW';
  const forceRefresh = searchParams.get('forceRefresh') === '1';

  if (!lat || !lng) {
    return NextResponse.json({ error: 'Missing lat or lng' }, { status: 400 });
  }

  const latNum = parseFloat(lat);
  const lngNum = parseFloat(lng);
  const radiusNum = parseFloat(radius) || 500.0;
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
    return NextResponse.json({ error: 'Invalid lat or lng' }, { status: 400 });
  }

  // 後端座標網格快取（小數第 3 位, TTL 12 小時；不含樓層與分類）
  const serverGridKey = getServerGridKey(latNum, lngNum);
  if (!forceRefresh) {
    const cached = serverGridCache.get(serverGridKey);
    if (cached && Date.now() - cached.timestamp <= SERVER_GRID_CACHE_TTL_MS && radiusNum <= cached.maxRadius) {
      const stores = cached.rawStores.map((s) => getLocalizedStore(s, lang));
      return NextResponse.json({ stores, cached: true });
    }
  }

  const apiKey = clientApiKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ 
      error: '尚未設定 Google Maps API 金鑰，請先至「我的」頁面進行設定。',
      missingKey: true,
      stores: [] 
    }, { status: 400 });
  }

  try {
    // 開放搜尋所有周邊一般店家與場所（僅排除純行政區/道路地標），並依距離由近到遠排序
    const requestBody = {
      excludedTypes: [
        "locality",
        "political",
        "route",
        "street_address",
        "postal_code",
        "country",
        "administrative_area_level_1",
        "administrative_area_level_2",
        "sublocality",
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

    // Map Google Place results to our Store format
    const rawStores = data.places.map((place: GooglePlace, index: number) => {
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

      return {
        id,
        name,
        category,
        lat: place.location?.latitude || 0,
        lng: place.location?.longitude || 0,
        address: ''
      };
    });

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
