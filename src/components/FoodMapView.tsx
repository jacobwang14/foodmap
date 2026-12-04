import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  FOOD_CATEGORIES,
  type RestaurantPlace,
  type SearchCenter,
} from '../types/foodmap';
import {
  buildGoogleMapsUrl,
  formatDistance,
  getZoomForRadiusKm,
} from '../utils/geo';

interface FoodMapViewProps {
  center: SearchCenter;
  maxDistanceKm: number;
  restaurants: RestaurantPlace[];
  selectedPlaceId: string | null;
  highlightedPlaceId: string | null;
  onSelectPlace: (placeId: string | null) => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createCenterIcon(): L.DivIcon {
  return L.divIcon({
    className: 'foodmap-center-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="width:28px;height:28px;border-radius:9999px;background:rgba(31,29,26,0.16);display:flex;align-items:center;justify-content:center;">
        <div style="width:14px;height:14px;border-radius:9999px;background:#1F1D1A;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
      </div>
    `,
  });
}

function createRestaurantIcon(
  emoji: string,
  rating: number,
  isEmphasized: boolean
): L.DivIcon {
  const bg = isEmphasized ? '#C83B1D' : '#E85535';
  const scale = isEmphasized ? 1.16 : 1;
  const ring = isEmphasized
    ? 'box-shadow:0 0 0 4px rgba(232,85,53,0.28),0 6px 14px rgba(31,29,26,0.32);'
    : 'box-shadow:0 4px 10px rgba(31,29,26,0.26);';

  return L.divIcon({
    className: 'foodmap-restaurant-marker',
    iconSize: [64, 34],
    iconAnchor: [32, 34],
    popupAnchor: [0, -34],
    html: `
      <div style="transform:scale(${scale});transform-origin:bottom center;display:inline-flex;flex-direction:column;align-items:center;transition:transform 150ms ease;">
        <div style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:9999px;background:${bg};color:#FFFFFF;border:2px solid #FFFFFF;font-size:12px;font-weight:700;line-height:1;white-space:nowrap;${ring}">
          <span style="font-size:13px;line-height:1;">${escapeHtml(emoji)}</span>
          <span style="font-variant-numeric:tabular-nums;">${rating.toFixed(1)}</span>
        </div>
        <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${bg};margin-top:-1px;"></div>
      </div>
    `,
  });
}

function createPopupHtml(place: RestaurantPlace): string {
  const statusLabel = place.isOpen24Hours
    ? '24小時營業'
    : place.isOpenNow
      ? '營業中'
      : '休息中';
  const statusColor =
    place.isOpen24Hours || place.isOpenNow ? '#147A50' : '#78716C';
  const mapsUrl = buildGoogleMapsUrl(place);

  return `
    <div style="font-family:'Plus Jakarta Sans','Noto Sans TC',sans-serif;color:#1F1D1A;min-width:210px;max-width:255px;padding:2px;">
      <div style="font-weight:700;font-size:14px;line-height:1.35;margin-bottom:4px;">
        ${escapeHtml(place.name)}
      </div>
      <div style="font-size:12px;color:#6B645B;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-variant-numeric:tabular-nums;margin-bottom:6px;">
        <span style="color:#D9820B;font-weight:700;">★ ${place.rating.toFixed(1)}</span>
        <span>·</span>
        <span>${escapeHtml(formatDistance(place.distanceKm))}</span>
        <span>·</span>
        <span>${escapeHtml(place.priceLabel)}</span>
        <span>·</span>
        <span style="color:${statusColor};font-weight:600;">${statusLabel}</span>
      </div>
      <div style="font-size:12px;color:#5C554D;line-height:1.45;margin-bottom:4px;">
        ${escapeHtml(place.address)}
      </div>
      <div style="font-size:11px;color:#7A7268;margin-bottom:10px;">
        營業時間：${escapeHtml(place.todayHoursText)}
      </div>
      <a
        href="${escapeHtml(mapsUrl)}"
        target="_blank"
        rel="noopener noreferrer"
        style="display:inline-flex;align-items:center;gap:5px;padding:6px 11px;border-radius:8px;background:#E85535;color:#FFFFFF;font-size:12px;font-weight:600;text-decoration:none;"
      >
        在 Google Maps 中開啟 ↗
      </a>
    </div>
  `;
}

export function FoodMapView({
  center,
  maxDistanceKm,
  restaurants,
  selectedPlaceId,
  highlightedPlaceId,
  onSelectPlace,
}: FoodMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Record<string, L.Marker>>({});
  const onSelectPlaceRef = useRef(onSelectPlace);

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace;
  }, [onSelectPlace]);

  // Initialize Leaflet Map once on mount
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: getZoomForRadiusKm(maxDistanceKm),
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);

    map.on('click', () => {
      onSelectPlaceRef.current(null);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      centerMarkerRef.current = null;
      radiusCircleRef.current = null;
      markersLayerRef.current = null;
      markersByIdRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update search center marker, radius circle, and map view
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const latLng: L.LatLngTuple = [center.lat, center.lng];
    const targetZoom = getZoomForRadiusKm(maxDistanceKm);

    map.setView(latLng, targetZoom, { animate: true, duration: 0.45 });

    if (!centerMarkerRef.current) {
      centerMarkerRef.current = L.marker(latLng, {
        icon: createCenterIcon(),
        zIndexOffset: 500,
        interactive: false,
      }).addTo(map);
    } else {
      centerMarkerRef.current.setLatLng(latLng);
    }

    if (!radiusCircleRef.current) {
      radiusCircleRef.current = L.circle(latLng, {
        radius: maxDistanceKm * 1000,
        color: '#E85535',
        weight: 1.5,
        opacity: 0.42,
        fillColor: '#E85535',
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(map);
    } else {
      radiusCircleRef.current.setLatLng(latLng);
      radiusCircleRef.current.setRadius(maxDistanceKm * 1000);
    }
  }, [center.lat, center.lng, maxDistanceKm]);

  const placesByIdRef = useRef<Record<string, RestaurantPlace>>({});
  const prevEmphasizedIdsRef = useRef<Set<string>>(new Set());

  // Render restaurant markers and popups only when the filtered list changes
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markersByIdRef.current = {};
    placesByIdRef.current = {};
    prevEmphasizedIdsRef.current = new Set();

    for (const place of restaurants) {
      const category = FOOD_CATEGORIES.find((c) => c.id === place.categoryId);

      const marker = L.marker([place.location.lat, place.location.lng], {
        icon: createRestaurantIcon(category?.emoji ?? '🍽️', place.rating, false),
        zIndexOffset: 100,
        title: `${place.name} (${place.rating.toFixed(1)}★)`,
      });

      marker.bindPopup(createPopupHtml(place), {
        maxWidth: 280,
        closeButton: true,
        autoPanPadding: [24, 24],
      });

      marker.on('click', () => {
        onSelectPlaceRef.current(place.id);
      });

      marker.addTo(layer);
      markersByIdRef.current[place.id] = marker;
      placesByIdRef.current[place.id] = place;
    }
  }, [restaurants]);

  // Patch emphasized marker styling in-place for smooth lottery & click transitions
  useEffect(() => {
    const nextEmphasized = new Set<string>();
    if (selectedPlaceId) nextEmphasized.add(selectedPlaceId);
    if (highlightedPlaceId) nextEmphasized.add(highlightedPlaceId);

    const dirtyIds = new Set<string>([
      ...prevEmphasizedIdsRef.current,
      ...nextEmphasized,
    ]);

    for (const id of dirtyIds) {
      const marker = markersByIdRef.current[id];
      const place = placesByIdRef.current[id];
      if (!marker || !place) continue;

      const isEmphasized = nextEmphasized.has(id);
      const category = FOOD_CATEGORIES.find((c) => c.id === place.categoryId);
      marker.setIcon(
        createRestaurantIcon(
          category?.emoji ?? '🍽️',
          place.rating,
          isEmphasized
        )
      );
      marker.setZIndexOffset(isEmphasized ? 900 : 100);
    }

    prevEmphasizedIdsRef.current = nextEmphasized;
  }, [restaurants, selectedPlaceId, highlightedPlaceId]);

  // Open popup and pan smoothly when a restaurant is selected from the list or lottery
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPlaceId) return;

    const marker = markersByIdRef.current[selectedPlaceId];
    if (marker) {
      map.panTo(marker.getLatLng(), { animate: true, duration: 0.35 });
      marker.openPopup();
    }
  }, [selectedPlaceId, restaurants]);

  return (
    <div className="relative w-full h-[320px] sm:h-[380px] lg:h-[430px] rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE9DF] shadow-[0_10px_30px_-14px_rgba(31,29,26,0.16)]">
      <div
        ref={containerRef}
        aria-label="台灣互動美食地圖"
        className="w-full h-full z-0"
      />

      {/* Subtle bottom-left floating legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-sm border border-[#E6DDD0] rounded-xl px-3 py-1.5 text-xs text-[#4F4942] shadow-sm flex items-center gap-3 tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1F1D1A] inline-block" />
          <span>{center.label}</span>
        </span>
        <span aria-hidden="true" className="text-[#C8BEB0]">|</span>
        <span>方圓 {maxDistanceKm} 公里</span>
        <span aria-hidden="true" className="text-[#C8BEB0]">|</span>
        <span className="font-semibold text-[#E85535]">
          {restaurants.length} 間 4.0★+ 店家
        </span>
      </div>
    </div>
  );
}
