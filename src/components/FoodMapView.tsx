import { useEffect, useRef } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Star } from 'lucide-react';
import type { RestaurantPlace, SearchCenter } from '../types/foodmap';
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

interface RestaurantMarkerProps {
  place: RestaurantPlace;
  isSelected: boolean;
  isHighlighted: boolean;
  onSelect: () => void;
  onCloseInfo: () => void;
}

function RestaurantMarker({
  place,
  isSelected,
  isHighlighted,
  onSelect,
  onCloseInfo,
}: RestaurantMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isEmphasized = isSelected || isHighlighted;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={`${place.name} (${place.rating.toFixed(1)}★)`}
        zIndex={isEmphasized ? 40 : 10}
        onClick={onSelect}
      >
        <Pin
          background={isEmphasized ? '#C83B1D' : '#E85535'}
          borderColor={isEmphasized ? '#FFFFFF' : '#B5381C'}
          glyphColor="#FFFFFF"
          scale={isEmphasized ? 1.25 : 1}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={270}
          onCloseClick={onCloseInfo}
        >
          <div className="p-1 text-[#1F1D1A] font-sans">
            <h4 className="font-bold text-sm leading-snug pr-4">
              {place.name}
            </h4>
            <div className="mt-1 flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-[#6B645B] tabular-nums">
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#D9820B]">
                <Star className="w-3.5 h-3.5 fill-[#D9820B] text-[#D9820B]" />
                {place.rating.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDistance(place.distanceKm)}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  place.isOpenNow === true
                    ? 'text-[#147A50] font-medium'
                    : place.isOpenNow === false
                      ? 'text-[#78716C]'
                      : 'text-[#6B645B]'
                }
              >
                {place.isOpen24Hours
                  ? '24小時營業'
                  : place.isOpenNow === true
                    ? '營業中'
                    : place.isOpenNow === false
                      ? '休息中'
                      : '營業時間依現場'}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-[#6B645B] line-clamp-2">
              {place.address}
            </p>
            <a
              href={buildGoogleMapsUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#E85535] hover:text-[#C83B1D] transition-colors"
            >
              <span>在 Google Maps 中開啟</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

/**
 * Keeps map camera & radius circle overlay synced to center, distance filter, and selected place.
 */
function MapCameraAndCircle({
  centerLat,
  centerLng,
  maxDistanceKm,
  selectedLat,
  selectedLng,
}: {
  centerLat: number;
  centerLng: number;
  maxDistanceKm: number;
  selectedLat: number | null;
  selectedLng: number | null;
}) {
  const map = useMap();
  const circleRef = useRef<google.maps.Circle | null>(null);

  // Sync center and zoom when search center or distance filter changes
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: centerLat, lng: centerLng });
    map.setZoom(getZoomForRadiusKm(maxDistanceKm));
  }, [map, centerLat, centerLng, maxDistanceKm]);

  // Pan smoothly to selected restaurant
  useEffect(() => {
    if (!map || selectedLat === null || selectedLng === null) return;
    map.panTo({ lat: selectedLat, lng: selectedLng });
  }, [map, selectedLat, selectedLng]);

  // Imperative radius Circle stored strictly in useRef (never in useState)
  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Circle) return;

    if (!circleRef.current) {
      circleRef.current = new google.maps.Circle({
        map,
        center: { lat: centerLat, lng: centerLng },
        radius: maxDistanceKm * 1000,
        fillColor: '#E85535',
        fillOpacity: 0.06,
        strokeColor: '#E85535',
        strokeOpacity: 0.35,
        strokeWeight: 1.5,
        clickable: false,
      });
    } else {
      circleRef.current.setMap(map);
      circleRef.current.setCenter({ lat: centerLat, lng: centerLng });
      circleRef.current.setRadius(maxDistanceKm * 1000);
    }

    return () => {
      if (circleRef.current) {
        circleRef.current.setMap(null);
      }
    };
  }, [map, centerLat, centerLng, maxDistanceKm]);

  return null;
}

export function FoodMapView({
  center,
  maxDistanceKm,
  restaurants,
  selectedPlaceId,
  highlightedPlaceId,
  onSelectPlace,
}: FoodMapViewProps) {
  const selectedPlace =
    restaurants.find((r) => r.id === selectedPlaceId) ?? null;

  return (
    <div className="relative w-full h-[320px] sm:h-[380px] lg:h-[430px] rounded-2xl overflow-hidden border border-[#E6DDD0] bg-[#EFE9DF] shadow-[0_10px_30px_-14px_rgba(31,29,26,0.16)]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={{ lat: center.lat, lng: center.lng }}
        defaultZoom={getZoomForRadiusKm(maxDistanceKm)}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        clickableIcons={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        onClick={() => onSelectPlace(null)}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraAndCircle
          centerLat={center.lat}
          centerLng={center.lng}
          maxDistanceKm={maxDistanceKm}
          selectedLat={selectedPlace ? selectedPlace.location.lat : null}
          selectedLng={selectedPlace ? selectedPlace.location.lng : null}
        />

        {/* Search center marker */}
        <AdvancedMarker
          position={{ lat: center.lat, lng: center.lng }}
          title={`搜尋中心：${center.label}`}
          zIndex={50}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-8 h-8 rounded-full bg-[#1F1D1A]/15 flex items-center justify-center">
              <div className="w-4 h-4 rounded-full bg-[#1F1D1A] border-[2.5px] border-white shadow-md" />
            </div>
          </div>
        </AdvancedMarker>

        {/* Filtered restaurant pins */}
        {restaurants.map((place) => (
          <RestaurantMarker
            key={place.id}
            place={place}
            isSelected={selectedPlaceId === place.id}
            isHighlighted={highlightedPlaceId === place.id}
            onSelect={() => onSelectPlace(place.id)}
            onCloseInfo={() => onSelectPlace(null)}
          />
        ))}
      </GoogleMap>

      {/* Subtle bottom-left floating legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm border border-[#E6DDD0] rounded-xl px-3 py-1.5 text-xs text-[#4F4942] shadow-sm flex items-center gap-3 tabular-nums">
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
