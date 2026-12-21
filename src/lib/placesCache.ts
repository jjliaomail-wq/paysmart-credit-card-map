import { Store } from '@/data/mockData';

const GRID_CACHE_PREFIX = 'places_grid_v1:';
const LAST_COORDS_KEY = 'places_last_coords_v1';

export const PLACES_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 小時
export const GPS_DISTANCE_THRESHOLD_METERS = 80; // 位移門檻 80 公尺
export const GPS_DEBOUNCE_MS = 1000; // 防抖停留 1,000ms

interface CachedGridEntry {
  stores: Store[];
  timestamp: number;
}

interface LastCoordsEntry {
  lat: number;
  lng: number;
  lang: string;
  timestamp: number;
}

export interface FetchPlacesResult {
  stores: Store[];
  fromCache: boolean;
  quotaExceeded: boolean;
}

// 併發去重：同一網格同時只發一次請求
const inFlightRequests = new Map<string, Promise<FetchPlacesResult>>();

/** 四捨五入到小數點第 3 位（約 100 公尺網格） */
export function getSpatialGridKey(lat: number, lng: number, lang: string, radius = 500): string {
  return `${GRID_CACHE_PREFIX}${lat.toFixed(3)}:${lng.toFixed(3)}:${lang || 'zh-TW'}:r${radius}`;
}

/** Haversine 公式計算兩點距離（公尺） */
export function calculateDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function readGridCache(key: string): CachedGridEntry | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGridEntry;
    if (!parsed || !Array.isArray(parsed.stores) || typeof parsed.timestamp !== 'number') {
      return null;
    }
    if (Date.now() - parsed.timestamp > PLACES_CACHE_TTL_MS) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeGridCache(key: string, stores: Store[]): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: CachedGridEntry = { stores, timestamp: Date.now() };
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // 若 localStorage 空間不足，清除過期快取後重試一次
    try {
      const now = Date.now();
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(GRID_CACHE_PREFIX)) {
          const raw = window.localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw) as CachedGridEntry;
            if (!parsed?.timestamp || now - parsed.timestamp > PLACES_CACHE_TTL_MS) {
              window.localStorage.removeItem(k);
            }
          }
        }
      }
      window.localStorage.setItem(key, JSON.stringify({ stores, timestamp: Date.now() }));
    } catch {
      // 忽略儲存失敗
    }
  }
}

export function getLastFetchedCoords(): LastCoordsEntry | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_COORDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastCoordsEntry;
    if (typeof parsed?.lat !== 'number' || typeof parsed?.lng !== 'number') return null;
    if (Date.now() - parsed.timestamp > PLACES_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setLastFetchedCoords(lat: number, lng: number, lang: string): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: LastCoordsEntry = { lat, lng, lang, timestamp: Date.now() };
    window.localStorage.setItem(LAST_COORDS_KEY, JSON.stringify(entry));
  } catch {
    // 忽略
  }
}

/** 判斷是否超過 80m 位移門檻（或尚無快取紀錄） */
export function shouldFetchForMovement(lat: number, lng: number, lang: string, radius = 500): boolean {
  const gridKey = getSpatialGridKey(lat, lng, lang, radius);
  if (readGridCache(gridKey)) {
    // 該網格已有有效快取，交由 fetchNearbyStoresCached 直接命中快取（零 API 呼叫）
    return true;
  }
  const last = getLastFetchedCoords();
  if (!last || last.lang !== lang) return true;
  return calculateDistanceMeters(last.lat, last.lng, lat, lng) > GPS_DISTANCE_THRESHOLD_METERS;
}

export async function fetchNearbyStoresCached(params: {
  lat: number;
  lng: number;
  lang: string;
  radius?: number;
  apiKey?: string | null;
  forceRefresh?: boolean;
}): Promise<FetchPlacesResult> {
  const { lat, lng, lang, radius = 500, apiKey, forceRefresh = false } = params;
  const effectiveLang = lang || 'zh-TW';
  const gridKey = getSpatialGridKey(lat, lng, effectiveLang, radius);

  if (!forceRefresh) {
    const cached = readGridCache(gridKey);
    if (cached) {
      return { stores: cached.stores, fromCache: true, quotaExceeded: false };
    }

    // 若與上次實際呼叫座標距離 <= 80m 且上次網格快取仍有效，直接沿用
    const last = getLastFetchedCoords();
    if (last && last.lang === effectiveLang) {
      const dist = calculateDistanceMeters(last.lat, last.lng, lat, lng);
      if (dist <= GPS_DISTANCE_THRESHOLD_METERS) {
        const lastKey = getSpatialGridKey(last.lat, last.lng, last.lang, radius);
        const lastCached = readGridCache(lastKey);
        if (lastCached) {
          return { stores: lastCached.stores, fromCache: true, quotaExceeded: false };
        }
      }
    }
  }

  const existing = inFlightRequests.get(gridKey);
  if (existing && !forceRefresh) {
    return existing;
  }

  const requestPromise = (async (): Promise<FetchPlacesResult> => {
    try {
      const apiKeyParam = apiKey ? `&apiKey=${encodeURIComponent(apiKey)}` : '';
      const langParam = `&lang=${encodeURIComponent(effectiveLang)}`;
      const radiusParam = `&radius=${encodeURIComponent(String(radius))}`;
      const res = await fetch(`/api/places?lat=${lat}&lng=${lng}${radiusParam}${apiKeyParam}${langParam}`);
      const data = await res.json();
      const quotaExceeded = Boolean(data.isQuotaExceeded || res.status === 429);
      const stores: Store[] = Array.isArray(data.stores) ? data.stores : [];

      if (res.ok && !quotaExceeded && stores.length > 0) {
        writeGridCache(gridKey, stores);
        setLastFetchedCoords(lat, lng, effectiveLang);
      }

      return { stores, fromCache: false, quotaExceeded };
    } finally {
      inFlightRequests.delete(gridKey);
    }
  })();

  inFlightRequests.set(gridKey, requestPromise);
  return requestPromise;
}

