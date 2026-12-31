"use client";

import { useState, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from "@react-google-maps/api";
import { useCardStore } from "@/store/useCardStore";
import { mockStores, mockCards, Store, mobilePayments } from "@/data/mockData";
import { getBestCardsForStore, getPromotedCardRecommendation, getMergedCards, EvaluatedReward, PromotedCardRecommendation } from "@/utils/cardUtils";
import { getLocalizedStore } from "@/utils/storeLocalization";
import { fetchNearbyStoresCached, shouldFetchForMovement, getStoreStalenessInfo, GPS_DEBOUNCE_MS } from "@/lib/placesCache";
import { ArrowLeft, MapPin, Navigation, Info, AlertTriangle, Trash2, CheckCircle2, RefreshCw, Pencil, Search } from "lucide-react";
import Link from "next/link";
import { CardAvatar } from "@/components/ui/CardAvatar";
import { AffiliatePromoBanner } from "@/components/features/AffiliatePromoBanner";
import { FreeOpenStreetMap, FreeMapStoreMarker } from "@/components/features/FreeOpenStreetMap";
import { StorePaymentEditModal } from "@/components/features/StorePaymentEditModal";
import {
  PaymentVoteControls,
  StoreCashAlertBanner,
  CashFirstRankingCard,
  StoreRatingBadge,
  isHighCashOnlyRatio,
  isPaymentOptionUnusable,
} from "@/components/features/PaymentFeedbackWidget";
import { makePaymentFeedbackKey, pickEffectiveStoreSubmission, upsertCachedStoreToSupabase } from "@/lib/supabase/sync";
import { getPaymentAppLink, launchPaymentApp } from "@/lib/paymentAppLinks";

const QUICK_CATEGORIES = [
  { label: "🏪 超商", keyword: "超商 便利商店", matchCategories: ["超商"], matchKeywords: ["7-eleven", "7-11", "全家", "萊爾富", "ok", "超商"] },
  { label: "🍜 餐廳", keyword: "餐廳 restaurant", matchCategories: ["餐飲", "速食"], matchKeywords: ["餐廳", "麥當勞", "火鍋", "燒肉", "拉麵"] },
  { label: "☕ 咖啡", keyword: "咖啡 cafe", matchCategories: ["咖啡"], matchKeywords: ["咖啡", "星巴克", "路易莎", "cama"] },
  { label: "🍞 烘焙甜點", keyword: "烘焙 麵包", matchCategories: ["烘焙甜點"], matchKeywords: ["麵包", "烘焙", "蛋糕", "甜點"] },
  { label: "🏪 超市", keyword: "超市 supermarket", matchCategories: ["超市", "量販"], matchKeywords: ["全聯", "大全聯", "家樂福", "大潤發", "超市"] },
  { label: "🏬 百貨", keyword: "百貨 mall", matchCategories: ["百貨"], matchKeywords: ["百貨", "誠品", "新光", "遠東", "微風", "sogo"] },
  { label: "💊 藥妝", keyword: "藥妝 pharmacy", matchCategories: ["藥妝"], matchKeywords: ["屈臣氏", "康是美", "藥局", "藥妝", "寶雅"] },
  { label: "🏥 醫療診所", keyword: "診所 醫院", matchCategories: ["醫療診所"], matchKeywords: ["診所", "醫院", "牙醫", "中醫"] },
  { label: "💈 美容美髮", keyword: "美髮 美容", matchCategories: ["美容美髮"], matchKeywords: ["髮廊", "美髮", "美容", "美甲"] },
  { label: "🛍️ 服飾/3C", keyword: "服飾 3C", matchCategories: ["服飾", "3C", "書店", "生活用品"], matchKeywords: ["uniqlo", "zara", "apple", "燦坤", "書店"] },
  { label: "⛽ 加油站", keyword: "加油站 gas station", matchCategories: ["加油站"], matchKeywords: ["加油", "中油", "台塑"] },
  { label: "🅿️ 停車場", keyword: "停車場 parking", matchCategories: ["停車場"], matchKeywords: ["停車"] },
  { label: "🏦 銀行/ATM", keyword: "銀行 ATM", matchCategories: ["銀行"], matchKeywords: ["銀行", "atm"] },
  { label: "🏨 住宿旅遊", keyword: "飯店 住宿", matchCategories: ["住宿旅遊"], matchKeywords: ["飯店", "旅店", "酒店", "hotel"] },
  { label: "🐾 寵物/運動", keyword: "寵物 健身", matchCategories: ["寵物", "運動健身", "一般店家", "商店"], matchKeywords: ["寵物", "健身", "運動"] },
];

// 類別對應顏色（用於探索圓點）
const CATEGORY_COLORS: Record<string, string> = {
  超商: "#f59e0b",
  超市: "#10b981",
  咖啡: "#92400e",
  餐飲: "#ef4444",
  藥妝: "#8b5cf6",
  百貨: "#3b82f6",
  服飾: "#ec4899",
  "3C": "#6366f1",
  加油站: "#f97316",
  銀行: "#14b8a6",
  停車場: "#6b7280",
  其他: "#94a3b8",
};

function getCategoryColor(cat: string) {
  return CATEGORY_COLORS[cat] || CATEGORY_COLORS["其他"];
}

// 自訂 SVG marker（data URL）
function makeCircleMarker(color: string, withCheck = false) {
  const check = withCheck
    ? `<path d="M7 12l3.5 3.5L17 9" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
    : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
    <circle cx="14" cy="14" r="11" fill="${color}" stroke="white" stroke-width="2.5"/>
    ${check}
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const containerStyle = { width: "100%", height: "50vh", borderRadius: "16px" };
const defaultCenter = { lat: 25.0422, lng: 121.5332 };

const emptySubscribe = () => () => { };

export default function LocationPage() {
  const hasHydrated = useSyncExternalStore(
    (onStoreChange) => useCardStore.persist.onFinishHydration(onStoreChange),
    () => useCardStore.persist.hasHydrated(),
    () => false
  );
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const googleMapsApiKey = useCardStore((s) => s.googleMapsApiKey);
  const resolvedMapsApiKey = googleMapsApiKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

  if (!isClient || !hasHydrated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center text-sm text-muted-foreground">
        地圖載入準備中...
      </div>
    );
  }

  return <LocationContent resolvedMapsApiKey={resolvedMapsApiKey} />;
}

function GoogleMapCanvas({
  apiKey,
  initialCenter,
  userLocation,
  displayedStores,
  exploredIdSet,
  selectedStore,
  onLoad,
  onUnmount,
  onDragEnd,
  onClick,
  onStoreClick,
  onCloseInfo,
  getMarkerProps,
  onLoadError,
}: {
  apiKey: string;
  initialCenter: google.maps.LatLngLiteral;
  userLocation: google.maps.LatLngLiteral | null;
  displayedStores: Store[];
  exploredIdSet: Set<string>;
  selectedStore: Store | null;
  onLoad: (m: google.maps.Map) => void;
  onUnmount: () => void;
  onDragEnd: () => void;
  onClick: (e: google.maps.MapMouseEvent) => void;
  onStoreClick: (store: Store) => void;
  onCloseInfo: () => void;
  getMarkerProps: (store: Store) => { iconUrl: string; isExplored: boolean };
  onLoadError: () => void;
}) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: apiKey,
  });

  useEffect(() => {
    if (loadError) onLoadError();
  }, [loadError, onLoadError]);

  if (loadError || !isLoaded) {
    return (
      <div className="w-full h-[50vh] flex items-center justify-center">
        <span className="text-muted-foreground">{loadError ? "切換免費地圖中..." : "載入地圖中..."}</span>
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerStyle={containerStyle}
      center={initialCenter}
      zoom={16}
      onLoad={onLoad}
      onUnmount={onUnmount}
      onDragEnd={onDragEnd}
      onClick={onClick}
      options={{ disableDefaultUI: true, zoomControl: true }}
    >
      {userLocation && (
        <Marker
          position={userLocation}
          icon={{ url: "http://maps.google.com/mapfiles/ms/icons/blue-dot.png" }}
          zIndex={200}
        />
      )}

      {displayedStores.map((store) => {
        const { iconUrl, isExplored } = getMarkerProps(store);
        return (
          <Marker
            key={store.id}
            position={{ lat: store.lat, lng: store.lng }}
            onClick={() => onStoreClick(store)}
            icon={{
              url: iconUrl,
              scaledSize: window.google?.maps ? new window.google.maps.Size(28, 28) : undefined,
              anchor: window.google?.maps ? new window.google.maps.Point(14, 14) : undefined,
            }}
            zIndex={selectedStore?.id === store.id ? 100 : isExplored ? 10 : 1}
          />
        );
      })}

      {selectedStore && (
        <InfoWindow
          position={{ lat: selectedStore.lat, lng: selectedStore.lng }}
          onCloseClick={onCloseInfo}
        >
          <div className="p-1 text-black">
            <div className="flex items-center gap-1.5 mb-0.5">
              {exploredIdSet.has(selectedStore.id) && (
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ background: getCategoryColor(selectedStore.category) }}
                />
              )}
              <h3 className="font-bold text-sm">{selectedStore.name}</h3>
            </div>
            <p className="text-xs text-gray-500">{selectedStore.category}</p>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
}

function LocationContent({ resolvedMapsApiKey }: { resolvedMapsApiKey: string }) {
  const {
    ownedCardIds,
    ownedPaymentMethods,
    currentLocation,
    setCurrentLocation,
    customCards,
    userNationality,
    googleMapsApiKey,
    googleMapsQuotaExceeded,
    setGoogleMapsQuotaExceeded,
    exploredStores,
    markStoreExplored,
    clearExploredStores,
    pendingStoreId,
    setPendingStoreId,
    strategyMode,
    spendAmount,
    promotedCards,
    fetchPromotedCards,
    cloudCards,
    fetchCloudCards,
    storeCashAlerts,
    feedbackMap,
    cloudFeedbackByTarget,
    fetchCloudFeedback,
    searchRadius,
    setSearchRadius,
    searchResultLimit,
    manualFloor,
    setManualFloor,
    authUser,
    storeSubmissions,
    fetchStoreSubmissions,
  } = useCardStore();

  useEffect(() => {
    fetchPromotedCards();
    fetchCloudCards();
    fetchCloudFeedback();
    fetchStoreSubmissions();
  }, [fetchPromotedCards, fetchCloudCards, fetchCloudFeedback, fetchStoreSubmissions]);

  const [mapLoadFailed, setMapLoadFailed] = useState(false);
  const [preferFreeMap, setPreferFreeMap] = useState(false);
  const useFreeMap = !resolvedMapsApiKey || googleMapsQuotaExceeded || mapLoadFailed || preferFreeMap;

  const allCards = getMergedCards(cloudCards.length ? cloudCards : mockCards, customCards);

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [userLocation, setUserLocation] = useState<google.maps.LatLngLiteral | null>(currentLocation);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [fetchedStores, setFetchedStores] = useState<Store[]>(mockStores);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [isRefreshingArea, setIsRefreshingArea] = useState(false);
  const [showAllInRadius, setShowAllInRadius] = useState(true);
  const [locationQuery, setLocationQuery] = useState("");
  const [isSearchingLocation, setIsSearchingLocation] = useState(false);
  const [locationSearchError, setLocationSearchError] = useState<string | null>(null);
  const [storesFetchError, setStoresFetchError] = useState<string | null>(null);

  // 固定初始 center，避免每次拖曳/定位造成地圖元件重新定位或重建
  const [initialCenter] = useState<google.maps.LatLngLiteral>(() => currentLocation || defaultCenter);
  const dragDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onLoad = useCallback((m: google.maps.Map) => setMap(m), []);
  const onUnmount = useCallback(() => setMap(null), []);

  // 本地即時篩選：半徑縮減、家數(含同距離)、15種分類全部在記憶體完成（零 Google API 呼叫）
  const displayedStores = useMemo(() => {
    const refLat = userLocation?.lat ?? currentLocation?.lat ?? defaultCenter.lat;
    const refLng = userLocation?.lng ?? currentLocation?.lng ?? defaultCenter.lng;
    const distances = fetchedStores.map((store) => ({
      store,
      distance: getDistance(refLat, refLng, store.lat, store.lng),
    }));
    distances.sort((a, b) => a.distance - b.distance);

    const radiusKm = (searchRadius || 500) / 1000;
    const withinRadius = distances.filter((d) => d.distance <= radiusKm);
    const pool = withinRadius.length > 0 ? withinRadius : distances;

    const limit = Math.max(1, searchResultLimit || 5);
    let sliced = pool;
    if (!showAllInRadius && pool.length > limit) {
      const cutoffMeters = Math.round(pool[limit - 1].distance * 1000);
      sliced = pool.filter((d, idx) => idx < limit || Math.round(d.distance * 1000) <= cutoffMeters);
    }
    const baseStores = sliced.map((d) => d.store);

    if (!activeCategory) return baseStores;
    const cat = QUICK_CATEGORIES.find((c) => c.keyword === activeCategory);
    if (!cat) return baseStores;
    const filtered = baseStores.filter((s) => {
      const catMatch = cat.matchCategories.includes(s.category);
      const nameLower = s.name.toLowerCase();
      const kwMatch = cat.matchKeywords.some((kw) => nameLower.includes(kw));
      return catMatch || kwMatch;
    });
    return filtered.length > 0 ? filtered : baseStores;
  }, [fetchedStores, activeCategory, userLocation, currentLocation, searchRadius, searchResultLimit, showAllInRadius]);

  const verifiedSubmission = useMemo(() => {
    if (!selectedStore) return undefined;
    return pickEffectiveStoreSubmission(storeSubmissions[selectedStore.id], authUser?.id);
  }, [selectedStore, storeSubmissions, authUser?.id]);

  const bestCards = useMemo<EvaluatedReward[]>(() => {
    if (!selectedStore) return [];
    return getBestCardsForStore(
      selectedStore.id,
      ownedCardIds,
      ownedPaymentMethods,
      allCards,
      selectedStore.category,
      {
        strategy: strategyMode,
        spendAmount,
        currentDate: new Date(),
        verifiedSupportedMethods: verifiedSubmission?.supportedMethods,
        cashOnly: verifiedSubmission?.cashOnly,
      }
    );
  }, [selectedStore, ownedCardIds, ownedPaymentMethods, allCards, strategyMode, spendAmount, verifiedSubmission]);

  const promotedCard = useMemo<PromotedCardRecommendation | null>(() => {
    if (!selectedStore || verifiedSubmission?.cashOnly) return null;
    return getPromotedCardRecommendation(
      selectedStore.id,
      ownedCardIds,
      allCards,
      bestCards[0],
      selectedStore.category,
      { strategy: strategyMode, spendAmount, currentDate: new Date(), promotedCards }
    );
  }, [selectedStore, verifiedSubmission, ownedCardIds, allCards, bestCards, strategyMode, spendAmount, promotedCards]);

  const handleStoreClick = (store: Store) => {
    setSelectedStore(store);
    // 記錄探索並同步存入 Supabase cached_stores，減少後續 Google API 使用
    markStoreExplored({ id: store.id, name: store.name, category: store.category });
    void upsertCachedStoreToSupabase(store);
  };

  const handleRadiusChange = (nextRadius: number) => {
    const prevRadius = searchRadius || 500;
    setSearchRadius(nextRadius);
    setShowAllInRadius(true);
    const refLat = userLocation?.lat ?? currentLocation?.lat ?? defaultCenter.lat;
    const refLng = userLocation?.lng ?? currentLocation?.lng ?? defaultCenter.lng;
    if (nextRadius > prevRadius || shouldFetchForMovement(refLat, refLng, userNationality || "zh-TW", nextRadius)) {
      void fetchStoresData(refLat, refLng, nextRadius > prevRadius, nextRadius);
    }
  };

  const fetchStoresData = async (
    lat: number,
    lng: number,
    forceRefresh = false,
    radiusOverride?: number
  ) => {
    setIsRefreshingArea(true);
    setStoresFetchError(null);
    const effectiveRadius = radiusOverride ?? searchRadius ?? 500;
    try {
      const { stores: apiStores, quotaExceeded, error } = await fetchNearbyStoresCached({
        lat,
        lng,
        lang: userNationality || "zh-TW",
        radius: effectiveRadius,
        apiKey: googleMapsApiKey,
        forceRefresh,
      });
      if (quotaExceeded) setGoogleMapsQuotaExceeded(true);
      if (error) {
        setStoresFetchError(error);
        if (apiStores.length === 0) {
          return;
        }
      }
      let stores: Store[] = apiStores;
      if (stores.length === 0 && !forceRefresh && !userLocation && !currentLocation && !error) {
        stores = mockStores.map((s) => getLocalizedStore(s, userNationality));
      } else {
        stores = stores.map((s) => getLocalizedStore(s, userNationality));
      }
      const distances = stores.map((store) => ({ store, distance: getDistance(lat, lng, store.lat, store.lng) }));
      distances.sort((a, b) => a.distance - b.distance);
      const sorted = distances.map((d) => d.store);
      setFetchedStores(sorted);

      if (forceRefresh) {
        setSelectedStore((prev) => (prev && sorted.some((s) => s.id === prev.id) ? prev : null));
      }

      // 若有 pending store，自動選中
      if (pendingStoreId) {
        const target = sorted.find((s) => s.id === pendingStoreId);
        if (target) {
          setSelectedStore(target);
          markStoreExplored({ id: target.id, name: target.name, category: target.category });
        }
        setPendingStoreId(null);
      }
    } catch (error) {
      console.error("Failed to fetch stores:", error);
      setStoresFetchError("取得附近店家失敗，請稍後再試");
    } finally {
      setIsRefreshingArea(false);
    }
  };

  const scheduleMovementFetch = (lat: number, lng: number) => {
    if (dragDebounceRef.current) clearTimeout(dragDebounceRef.current);
    const lang = userNationality || "zh-TW";
    dragDebounceRef.current = setTimeout(() => {
      if (shouldFetchForMovement(lat, lng, lang, searchRadius || 500)) {
        void fetchStoresData(lat, lng, false);
      }
    }, GPS_DEBOUNCE_MS);
  };

  const handleCategoryClick = (cat: (typeof QUICK_CATEGORIES)[0]) => {
    const isActive = activeCategory === cat.keyword;
    setActiveCategory(isActive ? null : cat.keyword);
  };

  useEffect(() => {
    if (!currentLocation) return;
    const id = setTimeout(() => {
      void fetchStoresData(currentLocation.lat, currentLocation.lng, false);
    }, 0);
    return () => {
      clearTimeout(id);
      if (dragDebounceRef.current) clearTimeout(dragDebounceRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleMapDragEnd = () => {
    if (!map) return;
    const center = map.getCenter();
    if (center) {
      const lat = center.lat(), lng = center.lng();
      setCurrentLocation(lat, lng);
      setUserLocation({ lat, lng });
      scheduleMovementFetch(lat, lng);
    }
  };

  const handleMapClick = (e: google.maps.MapMouseEvent) => {
    if (!e.latLng) return;
    const lat = e.latLng.lat(), lng = e.latLng.lng();
    setCurrentLocation(lat, lng);
    setUserLocation({ lat, lng });
    map?.panTo({ lat, lng });
    scheduleMovementFetch(lat, lng);
  };

  const handleManualRefreshArea = () => {
    const center = map?.getCenter();
    const lat = center ? center.lat() : (userLocation?.lat ?? defaultCenter.lat);
    const lng = center ? center.lng() : (userLocation?.lng ?? defaultCenter.lng);
    setCurrentLocation(lat, lng);
    setUserLocation({ lat, lng });
    setShowAllInRadius(true);
    void fetchStoresData(lat, lng, true, searchRadius || 500);
  };

  const handleSearchLocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = locationQuery.trim();
    if (!q) return;
    setIsSearchingLocation(true);
    setLocationSearchError(null);
    try {
      const keyParam = googleMapsApiKey ? `&apiKey=${encodeURIComponent(googleMapsApiKey)}` : "";
      const langParam = `&lang=${encodeURIComponent(userNationality || "zh-TW")}`;
      const res = await fetch(`/api/places?q=${encodeURIComponent(q)}${keyParam}${langParam}`);
      const data = await res.json();
      if (!res.ok || !data.location) {
        setLocationSearchError(data.error || "找不到該地點，請嘗試更明確的名稱或地址");
        return;
      }
      const nextLoc = { lat: Number(data.location.lat), lng: Number(data.location.lng) };
      setCurrentLocation(nextLoc.lat, nextLoc.lng);
      setUserLocation(nextLoc);
      setShowAllInRadius(true);
      map?.panTo(nextLoc);
      map?.setZoom(16);
      await fetchStoresData(nextLoc.lat, nextLoc.lng, true, searchRadius || 500);
    } catch {
      setLocationSearchError("地點搜尋失敗，請稍後再試");
    } finally {
      setIsSearchingLocation(false);
    }
  };

  const locateUser = () => {
    if (!navigator.geolocation) { alert("您的瀏覽器不支援定位功能。"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        setCurrentLocation(loc.lat, loc.lng);
        map?.panTo(loc);
        map?.setZoom(16);
        if (shouldFetchForMovement(loc.lat, loc.lng, userNationality || "zh-TW", searchRadius || 500)) {
          void fetchStoresData(loc.lat, loc.lng, false);
        }
      },
      () => alert("無法取得您的位置權限。")
    );
  };

  // 探索圓點的 set，方便 O(1) 查詢
  const exploredIdSet = new Set(exploredStores.map((s) => s.id));

  const getStoreMarkerVisual = useCallback(
    (store: Store) => {
      const isExplored = exploredIdSet.has(store.id);
      const verifiedSub = pickEffectiveStoreSubmission(storeSubmissions[store.id], authUser?.id);
      const storeBestCards = getBestCardsForStore(
        store.id,
        ownedCardIds,
        ownedPaymentMethods,
        allCards,
        store.category,
        {
          strategy: strategyMode,
          spendAmount,
          currentDate: new Date(),
          verifiedSupportedMethods: verifiedSub?.supportedMethods,
          cashOnly: verifiedSub?.cashOnly,
        }
      );
      const hasBestCard = storeBestCards.length > 0;
      const catColor = getCategoryColor(store.category);
      const dotColor = isExplored
        ? hasBestCard
          ? catColor
          : "#6b7280"
        : hasBestCard
          ? catColor
          : "#ef4444";
      const iconUrl = makeCircleMarker(dotColor, isExplored);
      return { iconUrl, dotColor, isExplored };
    },
    [exploredStores, storeSubmissions, authUser?.id, ownedCardIds, ownedPaymentMethods, allCards, strategyMode, spendAmount]
  );

  const freeMapMarkers = useMemo<FreeMapStoreMarker[]>(
    () =>
      displayedStores.map((store) => {
        const { dotColor, isExplored } = getStoreMarkerVisual(store);
        return {
          store,
          color: dotColor,
          isExplored,
          isSelected: selectedStore?.id === store.id,
        };
      }),
    [displayedStores, getStoreMarkerVisual, selectedStore?.id]
  );

  const handleFreeMapCenterChange = useCallback(
    (lat: number, lng: number) => {
      setCurrentLocation(lat, lng);
      setUserLocation({ lat, lng });
      scheduleMovementFetch(lat, lng);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchRadius, userNationality]
  );

  return (
    <div className="flex flex-col min-h-screen bg-background max-w-6xl mx-auto w-full">
      <div className="flex items-center justify-between p-4 gap-2">
        <div className="flex items-center min-w-0">
          <Link href="/" className="p-2 -ml-2 text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-6 h-6" />
          </Link>
          <h1 className="text-2xl font-bold ml-2 truncate">搜尋附近店家</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!resolvedMapsApiKey) return;
            setMapLoadFailed(false);
            setPreferFreeMap((v) => !v);
          }}
          disabled={!resolvedMapsApiKey}
          className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors whitespace-nowrap ${useFreeMap
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
              : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          title={resolvedMapsApiKey ? "切換 Google 地圖 / 免費 OpenStreetMap" : "目前無 Google 金鑰，已自動啟用免費地圖"}
        >
          {useFreeMap ? "🆓 免費地圖 (OSM)" : "Google 地圖"}
        </button>
      </div>

      {/* 更改搜尋位置列 */}
      <form onSubmit={handleSearchLocationSubmit} className="px-4 mb-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={locationQuery}
              onChange={(e) => {
                setLocationQuery(e.target.value);
                if (locationSearchError) setLocationSearchError(null);
              }}
              placeholder="輸入地點或地址切換位置（例如：台北車站、新竹巨城）"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <button
            type="submit"
            disabled={isSearchingLocation || !locationQuery.trim()}
            className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            {isSearchingLocation ? "搜尋中..." : "切換位置"}
          </button>
        </div>
        {locationSearchError && (
          <p className="text-xs text-destructive mt-1.5 px-1">{locationSearchError}</p>
        )}
      </form>

      {googleMapsQuotaExceeded && (
        <div className="mx-4 mb-3 p-3 bg-amber-500/15 border-2 border-amber-500/40 rounded-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200 font-medium">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>Google Maps API 金鑰已達調用上限！請更新金鑰。</span>
          </div>
          <Link href="/profile" className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg whitespace-nowrap">
            前往更新
          </Link>
        </div>
      )}

      <div className="px-4 relative flex-1 flex flex-col lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <div className="lg:col-span-7 flex flex-col">
          {/* ── 地圖 ── */}
          <div className="relative mb-4 shadow-sm border rounded-2xl overflow-hidden bg-muted">
            {useFreeMap ? (
              <FreeOpenStreetMap
                center={userLocation || currentLocation || initialCenter}
                userLocation={userLocation}
                markers={freeMapMarkers}
                onSelectStore={handleStoreClick}
                onCenterChange={handleFreeMapCenterChange}
              />
            ) : (
              <GoogleMapCanvas
                apiKey={resolvedMapsApiKey}
                initialCenter={initialCenter}
                userLocation={userLocation}
                displayedStores={displayedStores}
                exploredIdSet={exploredIdSet}
                selectedStore={selectedStore}
                onLoad={onLoad}
                onUnmount={onUnmount}
                onDragEnd={handleMapDragEnd}
                onClick={handleMapClick}
                onStoreClick={handleStoreClick}
                onCloseInfo={() => setSelectedStore(null)}
                getMarkerProps={getStoreMarkerVisual}
                onLoadError={() => setMapLoadFailed(true)}
              />
            )}

            {/* 手動重新搜尋此區域按鈕 */}
            <button
              onClick={handleManualRefreshArea}
              disabled={isRefreshingArea}
              className="absolute bottom-4 left-4 z-[450] bg-background/95 backdrop-blur border shadow-md px-3 py-2 rounded-full text-xs font-bold text-foreground hover:bg-muted transition-colors flex items-center gap-1.5 disabled:opacity-60"
              aria-label="手動重新搜尋此區域"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-primary ${isRefreshingArea ? "animate-spin" : ""}`} />
              {isRefreshingArea ? "搜尋中..." : "重新搜尋此區域"}
            </button>

            {/* 定位按鈕 */}
            <button
              onClick={locateUser}
              className="absolute bottom-4 right-4 z-[450] bg-background border shadow-md p-3 rounded-full text-foreground hover:bg-muted transition-colors"
              aria-label="定位"
            >
              <Navigation className="w-5 h-5 text-primary" />
            </button>
          </div>

          {/* ── 探索紀錄圓點列 ── */}
          {exploredStores.length > 0 && (
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">👣 探索紀錄</span>
                  <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-bold">
                    {exploredStores.length}
                  </span>
                </div>
                <button
                  onClick={clearExploredStores}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  清除
                </button>
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
                {exploredStores.map((s) => (
                  <button
                    key={`${s.id}-${s.exploredAt}`}
                    onClick={() => {
                      const store = fetchedStores.find((fs) => fs.id === s.id);
                      if (store) handleStoreClick(store);
                    }}
                    className="flex-shrink-0 flex flex-col items-center gap-1 group"
                    title={s.name}
                  >
                    {/* 彩色圓點 */}
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm ring-2 ring-white dark:ring-background transition-transform group-hover:scale-110"
                      style={{ background: getCategoryColor(s.category) }}
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M2.5 7l3 3 6-6" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    {/* 店名（截短） */}
                    <span className="text-[10px] text-muted-foreground max-w-[52px] truncate text-center leading-tight">
                      {s.name.length > 6 ? s.name.slice(0, 6) + "…" : s.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── 搜尋範圍 (半徑) 調整 ── */}
          <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
            <span className="text-xs font-bold text-muted-foreground flex-shrink-0 mr-1">
              📏 範圍：
            </span>
            {[
              { value: 200, label: "200m" },
              { value: 500, label: "500m" },
              { value: 1000, label: "1km" },
              { value: 2000, label: "2km" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleRadiusChange(opt.value)}
                className={`flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border transition-all ${(searchRadius || 500) === opt.value
                  ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* ── 定位高度 (樓層) 調整 ── */}
          <div className="mb-3 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
            <span className="text-xs font-bold text-muted-foreground flex-shrink-0 mr-1">
              🏢 高度：
            </span>
            <button
              type="button"
              onClick={() => setManualFloor(null)}
              className={`flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border transition-all ${manualFloor === null
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
            >
              自動
            </button>
            {[-2, -1, 1, 2, 3, 5].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setManualFloor(f)}
                className={`flex-shrink-0 px-2.5 py-1 rounded-full text-xs font-bold border transition-all ${manualFloor === f
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
                  }`}
              >
                {f < 0 ? `B${Math.abs(f)}` : `${f}F`}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const next = (manualFloor ?? 1) - 1;
                setManualFloor(next === 0 ? -1 : next);
              }}
              className="flex-shrink-0 w-7 h-7 rounded-full border border-border bg-card text-xs font-bold hover:bg-muted"
              title="降低樓層"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => {
                const next = (manualFloor ?? 1) + 1;
                setManualFloor(next === 0 ? 1 : next);
              }}
              className="flex-shrink-0 w-7 h-7 rounded-full border border-border bg-card text-xs font-bold hover:bg-muted"
              title="提高樓層"
            >
              +
            </button>
            {manualFloor !== null && (
              <span className="flex-shrink-0 text-[11px] font-bold text-primary ml-1">
                目前 {manualFloor < 0 ? `B${Math.abs(manualFloor)}` : `${manualFloor}F`}
              </span>
            )}
          </div>

          {/* ── 類別快選 ── */}
          <div className="mb-4">
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
              {QUICK_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.keyword;
                return (
                  <button
                    key={cat.keyword}
                    onClick={() => handleCategoryClick(cat)}
                    className={`flex-shrink-0 px-3.5 py-2 rounded-full text-sm font-medium border transition-all ${isActive
                      ? "bg-primary text-primary-foreground border-primary shadow-sm scale-95"
                      : "bg-card border-border text-foreground hover:bg-muted hover:border-primary/40"
                      }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

        </div>

        {/* ── 選中店家與搜尋結果面板 ── */}
        <div className="flex-1 pb-24 md:pb-12 lg:col-span-5 space-y-4">
          {/* 搜尋到的店家列表（電腦版右側直接列出，點擊即切換並連動地圖） */}
          <div className="bg-card border border-border rounded-2xl p-3.5 shadow-xs">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-bold text-foreground">附近搜尋到的店家</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {displayedStores.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAllInRadius((v) => !v)}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  {showAllInRadius ? `精簡前 ${searchResultLimit || 5} 家` : "顯示全部"}
                </button>
                {activeCategory && (
                  <button
                    type="button"
                    onClick={() => setActiveCategory(null)}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline"
                  >
                    顯示全部類別
                  </button>
                )}
              </div>
            </div>

            {storesFetchError ? (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive space-y-1.5">
                <p className="font-medium">{storesFetchError}</p>
                <Link href="/profile" className="inline-block font-bold underline">
                  前往「我的」檢查或更新 Google Maps 金鑰 →
                </Link>
              </div>
            ) : displayedStores.length === 0 ? (
              <p className="text-xs text-muted-foreground py-3 text-center">
                {isRefreshingArea
                  ? "正在搜尋此區域的店家..."
                  : "目前範圍內沒有符合條件的店家，可放大搜尋範圍或拖曳地圖後點擊「重新搜尋此區域」。"}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-56 lg:max-h-72 overflow-y-auto pr-1">
                {displayedStores.map((store) => {
                  const isSelected = selectedStore?.id === store.id;
                  const isExplored = exploredIdSet.has(store.id);
                  const refLat = userLocation?.lat ?? currentLocation?.lat ?? defaultCenter.lat;
                  const refLng = userLocation?.lng ?? currentLocation?.lng ?? defaultCenter.lng;
                  const distMeters = Math.round(getDistance(refLat, refLng, store.lat, store.lng) * 1000);
                  const verifiedSub = pickEffectiveStoreSubmission(storeSubmissions[store.id], authUser?.id);
                  const isCashOnly = Boolean(verifiedSub?.cashOnly);
                  const storeBest = getBestCardsForStore(
                    store.id,
                    ownedCardIds,
                    ownedPaymentMethods,
                    allCards,
                    store.category,
                    {
                      strategy: strategyMode,
                      spendAmount,
                      currentDate: new Date(),
                      verifiedSupportedMethods: verifiedSub?.supportedMethods,
                      cashOnly: verifiedSub?.cashOnly,
                    }
                  );
                  const topRate = isCashOnly ? undefined : storeBest[0]?.rewardInfo.totalRate;

                  return (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => {
                        handleStoreClick(store);
                        map?.panTo({ lat: store.lat, lng: store.lng });
                      }}
                      className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${isSelected
                        ? "border-primary bg-primary/10 ring-1 ring-primary/40"
                        : "border-border/70 bg-background hover:bg-muted/60"
                        }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ background: getCategoryColor(store.category) }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-foreground truncate">{store.name}</span>
                            {isExplored && (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex-shrink-0">
                                ✓
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {store.category} ・ {distMeters < 1000 ? `${distMeters}m` : `${(distMeters / 1000).toFixed(1)}km`}
                          </div>
                        </div>
                      </div>
                      {isCashOnly ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 flex-shrink-0">
                          💵 僅收現金
                        </span>
                      ) : topRate !== undefined ? (
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex-shrink-0">
                          {topRate.toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-[10px] text-muted-foreground flex-shrink-0">查看</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!selectedStore ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground border border-dashed rounded-2xl">
              <MapPin className="w-7 h-7 mb-2 opacity-50" />
              <p className="text-sm">點擊上方店家或地圖圓點，查看推薦信用卡</p>
            </div>
          ) : (() => {
            const selectedStaleness = getStoreStalenessInfo(selectedStore.updatedAt);
            return (
              <div className="space-y-4" style={selectedStaleness.isStale ? { opacity: selectedStaleness.opacity } : undefined}>
                <div className="flex items-center gap-2 pb-2 border-b">
                  {/* 探索狀態圓點 */}
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0 ring-2 ring-background shadow-sm"
                    style={{ background: getCategoryColor(selectedStore.category) }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setEditingStore(selectedStore)}
                        className="group/title inline-flex items-center gap-1.5 text-left hover:text-primary transition-colors cursor-pointer min-w-0"
                        title="點擊修訂此店支付方式"
                      >
                        <h2 className="text-xl font-bold truncate underline decoration-dashed decoration-border underline-offset-4 group-hover/title:decoration-primary">
                          {selectedStore.name}
                        </h2>
                        <Pencil className="w-3.5 h-3.5 text-muted-foreground group-hover/title:text-primary flex-shrink-0" />
                      </button>
                      <StoreRatingBadge storeId={selectedStore.id} storeName={selectedStore.name} />
                      {selectedStaleness.isStale && (
                        <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">
                          🕒 {selectedStaleness.monthsOld} 個月前資料
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{selectedStore.category}</p>
                  </div>
                  {exploredIdSet.has(selectedStore.id) && (
                    <span className="text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full font-bold flex-shrink-0">
                      ✓ 已探索
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingStore(selectedStore)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-bold flex-shrink-0 transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                    修改支付／回饋
                  </button>
                </div>

                {ownedCardIds.length === 0 ? (
                  <div className="p-4 bg-primary/5 rounded-2xl border border-primary/20 flex items-start gap-3">
                    <Info className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-primary">您尚未設定持有的信用卡</p>
                      <Link href="/dashboard" className="text-sm underline text-primary/80">前往「我的錢包」設定</Link>
                    </div>
                  </div>
                ) : bestCards.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    <h3 className="font-medium text-sm text-muted-foreground">為您推薦最佳支付組合</h3>

                    {/* 社群回報「僅收現金 / 不可刷卡」警示條（所有人可見） */}
                    {(() => {
                      const cashAlert = storeCashAlerts[selectedStore.id];
                      const hasLocalCashReport = Object.entries(feedbackMap).some(
                        ([k, v]) =>
                          (k === selectedStore.id || k.startsWith(`${selectedStore.id}::`)) &&
                          v.type === "down" &&
                          Boolean(v.reason && (v.reason.includes("不可用信用卡") || v.reason.includes("只收現金")))
                      );
                      const cashFirst = isHighCashOnlyRatio(cashAlert, hasLocalCashReport);
                      return (
                        <>
                          <StoreCashAlertBanner
                            storeId={selectedStore.id}
                            cashAlert={cashAlert}
                            hasLocalCashReport={hasLocalCashReport}
                          />
                          {cashFirst && <CashFirstRankingCard cashAlert={cashAlert} />}
                        </>
                      );
                    })()}

                    {/* 若在「推薦更強神卡」模式下且手頭卡片已是市場最高，正面提示使用者不用多辦卡 */}
                    {strategyMode === 'max_rate' && !promotedCard && bestCards.length > 0 && (
                      <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300 shadow-2xs">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                        <div className="text-xs">
                          <span className="font-extrabold text-sm">🎉 不用多辦卡，你的卡已經夠用了！</span>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            您現有卡片回饋（{bestCards[0]?.rewardInfo.totalRate.toFixed(1)}%）已是市場最高，無需額外申辦。
                          </p>
                        </div>
                      </div>
                    )}

                    {/* 若市場推廣卡回饋高於持有卡，優先顯示推薦申辦選項；若被回報不可用則移到最後並變色 */}
                    {promotedCard && (() => {
                      const pMethod = promotedCard.bestReward.paymentMethod || 'physical';
                      const pLabel = mobilePayments.find(m => m.id === pMethod)?.name || '實體卡';
                      const pKey = makePaymentFeedbackKey(selectedStore.id, promotedCard.card.id, pMethod);
                      const pUnusable = isPaymentOptionUnusable({
                        storeId: selectedStore.id,
                        cardId: promotedCard.card.id,
                        paymentMethod: pMethod,
                        cloudStats: cloudFeedbackByTarget[pKey],
                        localFeedback: feedbackMap[pKey],
                      });
                      const applyUrl = promotedCard.card.affiliateUrl || promotedCard.card.officialUrl;
                      return (
                        <div
                          className={`flex items-start p-3.5 border-2 rounded-2xl shadow-xs gap-3.5 transition-all group ${pUnusable
                            ? 'order-last bg-rose-500/10 border-rose-400/60 opacity-75 dark:bg-rose-950/30 dark:border-rose-700/60'
                            : 'border-amber-400/80 bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-primary/5 hover:border-amber-500'
                            }`}
                        >
                          <div className={`w-16 h-10 rounded-md bg-muted overflow-hidden flex-shrink-0 border ${pUnusable ? 'grayscale border-border/60' : 'border-amber-300/60'}`}>
                            <CardAvatar bank={promotedCard.card.bank} name={promotedCard.card.name} imageUrl={promotedCard.card.imageUrl} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white flex-shrink-0 ${pUnusable ? 'bg-rose-600' : 'bg-gradient-to-r from-amber-500 to-orange-500'}`}>
                                  {pUnusable ? '⛔ 不可用' : '#1 推薦神卡'}
                                </span>
                                <h4 className={`font-bold text-sm leading-tight truncate ${pUnusable ? 'line-through text-rose-700 dark:text-rose-300' : ''}`}>{promotedCard.card.name}</h4>
                              </div>
                              {!pUnusable && (
                                <span className="inline-block px-2 py-0.5 text-xs font-extrabold rounded-full bg-gradient-to-r from-orange-500 to-rose-500 text-white flex-shrink-0">
                                  {promotedCard.bestReward.totalRate.toFixed(1)}%
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                              <span className="text-[10px] font-bold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 rounded-full">
                                比持卡多出 +{promotedCard.rateDiff}%
                              </span>
                              {promotedCard.bestReward.requiredPlan && (
                                <span className="text-[10px] text-muted-foreground bg-background px-1.5 py-0.5 rounded border border-border">
                                  {promotedCard.bestReward.requiredPlan}方案
                                </span>
                              )}
                              {!pUnusable && applyUrl && (
                                <a
                                  href={applyUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[11px] text-primary font-bold underline hover:opacity-80 ml-auto"
                                >
                                  前往申辦 →
                                </a>
                              )}
                            </div>
                            {promotedCard.card.promoHighlight && (
                              <p className="text-[11px] text-muted-foreground mt-1 truncate">
                                ✨ {promotedCard.card.promoHighlight}
                              </p>
                            )}
                            <PaymentVoteControls
                              storeId={selectedStore.id}
                              storeName={selectedStore.name}
                              cardId={promotedCard.card.id}
                              cardName={promotedCard.card.name}
                              paymentMethod={pMethod}
                              paymentLabel={pLabel}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {[...bestCards].sort((a, b) => {
                      const keyA = makePaymentFeedbackKey(selectedStore.id, a.card.id, a.rewardInfo.paymentMethod);
                      const keyB = makePaymentFeedbackKey(selectedStore.id, b.card.id, b.rewardInfo.paymentMethod);
                      const badA = isPaymentOptionUnusable({
                        storeId: selectedStore.id,
                        cardId: a.card.id,
                        paymentMethod: a.rewardInfo.paymentMethod,
                        cloudStats: cloudFeedbackByTarget[keyA],
                        localFeedback: feedbackMap[keyA],
                      });
                      const badB = isPaymentOptionUnusable({
                        storeId: selectedStore.id,
                        cardId: b.card.id,
                        paymentMethod: b.rewardInfo.paymentMethod,
                        cloudStats: cloudFeedbackByTarget[keyB],
                        localFeedback: feedbackMap[keyB],
                      });
                      return Number(badA) - Number(badB);
                    }).map((evaluated, index) => {
                      const { planMatched, requiredPlan, totalRate, paymentMethod, description } = evaluated.rewardInfo;
                      const needsPlanSwitch = !planMatched && !!requiredPlan;
                      const optKey = makePaymentFeedbackKey(selectedStore.id, evaluated.card.id, paymentMethod);
                      const isUnusable = isPaymentOptionUnusable({
                        storeId: selectedStore.id,
                        cardId: evaluated.card.id,
                        paymentMethod,
                        cloudStats: cloudFeedbackByTarget[optKey],
                        localFeedback: feedbackMap[optKey],
                      });
                      return (
                        <div
                          key={`${evaluated.card.id}-${paymentMethod}-${index}`}
                          className={`flex items-start p-4 border rounded-2xl shadow-sm gap-4 ${isUnusable
                            ? 'bg-rose-500/10 border-rose-400/60 opacity-75 dark:bg-rose-950/30 dark:border-rose-700/60'
                            : needsPlanSwitch
                              ? 'bg-card border-amber-300/70'
                              : 'bg-card'
                            }`}
                        >
                          <div className={`w-16 h-10 rounded-md bg-muted overflow-hidden flex-shrink-0 ${isUnusable ? 'grayscale' : ''}`}>
                            <CardAvatar
                              bank={evaluated.card.bank}
                              name={evaluated.card.name}
                              imageUrl={evaluated.card.imageUrl}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-2">
                              <h4 className={`font-bold text-sm leading-tight ${isUnusable ? 'line-through text-rose-700 dark:text-rose-300' : ''}`}>
                                {evaluated.card.name}
                              </h4>
                              {isUnusable ? (
                                <span className="inline-block px-2 py-0.5 text-xs font-bold rounded-full flex-shrink-0 bg-rose-600 text-white">
                                  ⛔ 不可用（已移至最後）
                                </span>
                              ) : (
                                <span className={`inline-block px-2 py-0.5 text-xs font-bold rounded-full flex-shrink-0 ${needsPlanSwitch
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-green-100 text-green-700'
                                  }`}>
                                  {totalRate.toFixed(1)}%
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              {strategyMode === 'max_rate' && needsPlanSwitch ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    useCardStore.getState().updateCardPlan(evaluated.card.id, requiredPlan);
                                    handleStoreClick(selectedStore);
                                  }}
                                  className="inline-block px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-700 text-[10px] font-bold rounded-full transition-colors cursor-pointer"
                                  title={`點擊立即切換為「${requiredPlan}」`}
                                >
                                  ⚡ 切換至「{requiredPlan}」方案
                                </button>
                              ) : (evaluated.rewardInfo.selectedPlan || requiredPlan) ? (
                                <span className="inline-block px-1.5 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold rounded-full">
                                  ✓ {evaluated.rewardInfo.selectedPlan || requiredPlan} 方案
                                </span>
                              ) : null}
                              {paymentMethod !== 'physical' && (
                                <span className="inline-block px-1.5 py-0 bg-purple-100 text-purple-700 text-[10px] font-bold rounded-full">
                                  {paymentMethod === 'all'
                                    ? '任意支付'
                                    : mobilePayments.find(m => m.id === paymentMethod)?.name || paymentMethod}
                                </span>
                              )}
                              {!isUnusable && (() => {
                                const appLink = getPaymentAppLink(paymentMethod);
                                if (!appLink) return null;
                                return (
                                  <button
                                    type="button"
                                    onClick={() => launchPaymentApp(appLink)}
                                    className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-primary/10 hover:bg-primary/20 text-primary text-[10px] font-bold rounded-full"
                                    title={appLink.hint || appLink.label}
                                  >
                                    📱 {appLink.label}
                                  </button>
                                );
                              })()}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">{description}</p>
                            <PaymentVoteControls
                              storeId={selectedStore.id}
                              storeName={selectedStore.name}
                              cardId={evaluated.card.id}
                              cardName={evaluated.card.name}
                              paymentMethod={paymentMethod}
                              paymentLabel={
                                paymentMethod === "all"
                                  ? "任意支付"
                                  : mobilePayments.find((m) => m.id === paymentMethod)?.name || paymentMethod
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : verifiedSubmission?.cashOnly ? (
                  <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-center text-sm font-medium text-amber-800 dark:text-amber-200">
                    {verifiedSubmission.status === "verified"
                      ? "💵 此店家經社群實測確認為「僅收現金」，無法使用信用卡或行動支付回饋。"
                      : "💵 已套用您的修訂為「僅收現金」（個人帳號即時生效；待 2～3 位網友實測確認後同步至全站）。"}
                  </div>
                ) : (
                  <div className="p-4 bg-muted rounded-2xl text-center text-sm text-muted-foreground">
                    您目前沒有適合該店家的信用卡。
                  </div>
                )}

                {/* 銀行辦卡聯盟行銷推薦 */}
                {promotedCard && (
                  <div className="pt-1">
                    <AffiliatePromoBanner recommendation={promotedCard} />
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      <StorePaymentEditModal
        store={editingStore}
        onClose={() => setEditingStore(null)}
      />
    </div>
  );
}
