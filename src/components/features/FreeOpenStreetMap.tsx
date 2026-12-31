"use client";

import { useEffect, useRef } from "react";
import type L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Store } from "@/data/mockData";

export interface FreeMapStoreMarker {
  store: Store;
  color: string;
  isExplored: boolean;
  isSelected: boolean;
}

interface FreeOpenStreetMapProps {
  center: { lat: number; lng: number };
  userLocation: { lat: number; lng: number } | null;
  markers: FreeMapStoreMarker[];
  onSelectStore: (store: Store) => void;
  onCenterChange: (lat: number, lng: number) => void;
}

export function FreeOpenStreetMap({
  center,
  userLocation,
  markers,
  onSelectStore,
  onCenterChange,
}: FreeOpenStreetMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const storeLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const suppressMoveEndRef = useRef(false);
  const onSelectRef = useRef(onSelectStore);
  const onCenterChangeRef = useRef(onCenterChange);

  useEffect(() => {
    onSelectRef.current = onSelectStore;
  }, [onSelectStore]);

  useEffect(() => {
    onCenterChangeRef.current = onCenterChange;
  }, [onCenterChange]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!mounted || !containerRef.current) return;
      leafletRef.current = leaflet;

      const map = leaflet.map(containerRef.current, {
        center: [center.lat, center.lng],
        zoom: 16,
        zoomControl: true,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        })
        .addTo(map);

      storeLayerRef.current = leaflet.layerGroup().addTo(map);
      userLayerRef.current = leaflet.layerGroup().addTo(map);

      map.on("dragend", () => {
        if (suppressMoveEndRef.current) {
          suppressMoveEndRef.current = false;
          return;
        }
        const c = map.getCenter();
        onCenterChangeRef.current(c.lat, c.lng);
      });

      map.on("click", (e: L.LeafletMouseEvent) => {
        suppressMoveEndRef.current = true;
        map.panTo(e.latlng);
        onCenterChangeRef.current(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
    };

    void init();

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      storeLayerRef.current = null;
      userLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外部 center 更新時同步移動地圖
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const cur = map.getCenter();
    const diff = Math.abs(cur.lat - center.lat) + Math.abs(cur.lng - center.lng);
    if (diff > 0.0002) {
      suppressMoveEndRef.current = true;
      map.panTo([center.lat, center.lng]);
    }
  }, [center.lat, center.lng]);

  // 更新使用者藍點
  useEffect(() => {
    const leaflet = leafletRef.current;
    const layer = userLayerRef.current;
    if (!leaflet || !layer) return;
    layer.clearLayers();
    if (!userLocation) return;

    leaflet
      .circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#2563eb",
        fillOpacity: 1,
      })
      .addTo(layer);
  }, [userLocation]);

  // 更新店家圓點
  useEffect(() => {
    const leaflet = leafletRef.current;
    const layer = storeLayerRef.current;
    if (!leaflet || !layer) return;
    layer.clearLayers();

    for (const item of markers) {
      const marker = leaflet.circleMarker([item.store.lat, item.store.lng], {
        radius: item.isSelected ? 11 : 8,
        color: "#ffffff",
        weight: item.isSelected ? 3 : 2,
        fillColor: item.color,
        fillOpacity: 0.95,
      });
      marker.bindTooltip(`${item.store.name} (${item.store.category})`, {
        direction: "top",
        offset: [0, -6],
      });
      marker.on("click", (e) => {
        leaflet.DomEvent.stopPropagation(e);
        onSelectRef.current(item.store);
      });
      marker.addTo(layer);
    }
  }, [markers]);

  return <div ref={containerRef} className="w-full h-[50vh] z-0" />;
}

