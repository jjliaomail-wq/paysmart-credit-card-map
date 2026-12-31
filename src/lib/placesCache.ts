import { Store } from '@/data/mockData';

const GRID_CACHE_PREFIX = 'places_grid_v2:';
const LAST_COORDS_KEY = 'places_last_coords_v1';

export const PLACES_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 小時
export const STORE_STALE_MS = 180 * 24 * 60 * 60 * 1000; // 半年（180 天）
export const GPS_DISTANCE_THRESHOLD_METERS = 100; // 位移門檻 100 公尺
export const GPS_DEBOUNCE_MS = 1000; // 防抖停留 1,000ms

export function getStoreStalenessInfo(updatedAt?: number): {
  isStale: boolean;
  opacity: number;
  monthsOld: number;
} {
  if (!updatedAt) return { isStale: false, opacity: 1, monthsOld: 0 };
  const age = Math.max(0, Date.now() - updatedAt);
  if (age <= STORE_STALE_MS) {
    return { isStale: false, opacity: 1, monthsOld: 0 };
  }
  const extraRatio = Math.min(1, (age - STORE_STALE_MS) / STORE_STALE_MS);
  const opacity = Number(Math.max(0.45, 0.85 - extraRatio * 0.4).toFixed(2));
  const monthsOld = Math.max(6, Math.floor(age / (30 * 24 * 60 * 60 * 1000)));
  return { isStale: true, opacity, monthsOld };
}

interface CachedGridEntry {
  stores: Store[];
  maxRadius: number;
  timestamp: number;
}

interface LastCoordsEntry {
  lat: number;
  lng: number;
  lang: string;
  maxRadius: number;
  timestamp: number;
}

export interface FetchPlacesResult {
  stores: Store[];
  fromCache: boolean;
  quotaExceeded: boolean;
  error?: string;
  missingKey?: boolean;
}

// 併發去重：同一網格同時只發一次請求
const inFlightRequests = new Map<string, Promise<FetchPlacesResult>>();

/** 四捨五入到小數點第 3 位（約 100 公尺網格），不包含半徑/樓層/分類 */
export function getSpatialGridKey(lat: number, lng: number, lang: string): string {
  return `${GRID_CACHE_PREFIX}${lat.toFixed(3)}:${lng.toFixed(3)}:${lang || 'zh-TW'}`;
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
    if (
      !parsed ||
      !Array.isArray(parsed.stores) ||
      typeof parsed.timestamp !== 'number' ||
      typeof parsed.maxRadius !== 'number'
    ) {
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

function writeGridCache(key: string, stores: Store[], maxRadius: number): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: CachedGridEntry = { stores, maxRadius, timestamp: Date.now() };
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    try {
      const now = Date.now();
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith(GRID_CACHE_PREFIX) || k.startsWith('places_grid_v1:'))) {
          const raw = window.localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw) as CachedGridEntry;
            if (!parsed?.timestamp || now - parsed.timestamp > PLACES_CACHE_TTL_MS) {
              window.localStorage.removeItem(k);
            }
          }
        }
      }
      window.localStorage.setItem(key, JSON.stringify({ stores, maxRadius, timestamp: Date.now() }));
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

function setLastFetchedCoords(lat: number, lng: number, lang: string, maxRadius: number): void {
  if (typeof window === 'undefined') return;
  try {
    const entry: LastCoordsEntry = { lat, lng, lang, maxRadius, timestamp: Date.now() };
    window.localStorage.setItem(LAST_COORDS_KEY, JSON.stringify(entry));
  } catch {
    // 忽略
  }
}

/** 判斷是否超過 100m 位移門檻或超出已快取半徑 */
export function shouldFetchForMovement(lat: number, lng: number, lang: string, radius = 500): boolean {
  const gridKey = getSpatialGridKey(lat, lng, lang);
  const cached = readGridCache(gridKey);
  if (cached && radius <= cached.maxRadius) {
    // 該網格已有涵蓋此半徑的有效快取（零 API 呼叫）
    return false;
  }
  const last = getLastFetchedCoords();
  if (!last || last.lang !== lang) return true;
  if (radius > (last.maxRadius || 500)) return true;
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
  const gridKey = getSpatialGridKey(lat, lng, effectiveLang);

  if (!forceRefresh) {
    const cached = readGridCache(gridKey);
    if (cached && radius <= cached.maxRadius) {
      return { stores: cached.stores, fromCache: true, quotaExceeded: false };
    }

    // 若與上次實際呼叫座標距離 <= 100m 且上次快取半徑 >= 需求半徑，直接沿用（縮小半徑不發 API）
    const last = getLastFetchedCoords();
    if (last && last.lang === effectiveLang && radius <= (last.maxRadius || 500)) {
      const dist = calculateDistanceMeters(last.lat, last.lng, lat, lng);
      if (dist <= GPS_DISTANCE_THRESHOLD_METERS) {
        const lastKey = getSpatialGridKey(last.lat, last.lng, last.lang);
        const lastCached = readGridCache(lastKey);
        if (lastCached && radius <= lastCached.maxRadius) {
          return { stores: lastCached.stores, fromCache: true, quotaExceeded: false };
        }
      }
    }
  }

  const inFlightKey = `${gridKey}:r${radius}`;
  const existing = inFlightRequests.get(inFlightKey);
  if (existing && !forceRefresh) {
    return existing;
  }

  const requestPromise = (async (): Promise<FetchPlacesResult> => {
    try {
      const apiKeyParam = apiKey ? `&apiKey=${encodeURIComponent(apiKey)}` : '';
      const langParam = `&lang=${encodeURIComponent(effectiveLang)}`;
      const radiusParam = `&radius=${encodeURIComponent(String(radius))}`;
      const forceParam = forceRefresh ? '&forceRefresh=1' : '';
      const res = await fetch(`/api/places?lat=${lat}&lng=${lng}${radiusParam}${apiKeyParam}${langParam}${forceParam}`);
      const data = await res.json();
      const quotaExceeded = Boolean(data.isQuotaExceeded || res.status === 429);
      const stores: Store[] = Array.isArray(data.stores) ? data.stores : [];
      const errorMsg = !res.ok && typeof data.error === 'string' ? data.error : undefined;
      const missingKey = Boolean(data.missingKey);

      if (!quotaExceeded && stores.length > 0) {
        const prev = readGridCache(gridKey);
        const nextMaxRadius = forceRefresh ? radius : Math.max(prev?.maxRadius ?? 0, radius);
        writeGridCache(gridKey, stores, nextMaxRadius);
        setLastFetchedCoords(lat, lng, effectiveLang, nextMaxRadius);
      }

      return { stores, fromCache: false, quotaExceeded, error: errorMsg, missingKey };
    } finally {
      inFlightRequests.delete(inFlightKey);
    }
  })();

  inFlightRequests.set(inFlightKey, requestPromise);
  return requestPromise;
}
