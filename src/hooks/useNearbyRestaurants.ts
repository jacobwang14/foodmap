import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  FOOD_CATEGORIES,
  type FoodCategoryId,
  type RestaurantPlace,
  type SearchCenter,
} from '../types/foodmap';
import {
  analyzeOpeningHours,
  calculateDistanceKm,
  isMapsQuotaError,
  mapPriceLevel,
} from '../utils/geo';

export interface UseNearbyRestaurantsResult {
  restaurants: RestaurantPlace[];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
}

const REQUESTED_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'rating',
  'userRatingCount',
  'priceLevel',
  'regularOpeningHours',
  'utcOffsetMinutes',
  'businessStatus',
  'googleMapsURI',
  'photos',
  'primaryTypeDisplayName',
];

/**
 * Fetches real nearby restaurants (>= 4.0 stars, within 10km) using Places API (New)
 * Place.searchByText with session caching, StrictMode in-flight deduplication,
 * and quota protection.
 */
export function useNearbyRestaurants(
  center: SearchCenter,
  categoryId: FoodCategoryId | null
): UseNearbyRestaurantsResult {
  const placesLib = useMapsLibrary('places');

  const cacheRef = useRef<Record<string, RestaurantPlace[]>>({});
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<RestaurantPlace[]>;
  } | null>(null);

  const [restaurants, setRestaurants] = useState<RestaurantPlace[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  // Primitive keys to satisfy React dependency hygiene & prevent infinite loops
  const latKey = center.lat.toFixed(4);
  const lngKey = center.lng.toFixed(4);
  const centerLabel = center.label;
  const isCurrentLoc = Boolean(center.isCurrentLocation);

  useEffect(() => {
    if (!categoryId) {
      setRestaurants([]);
      setIsLoading(false);
      setError(null);
      return;
    }

    const cacheKey = `${latKey},${lngKey}::${categoryId}`;
    const cached = cacheRef.current[cacheKey];
    if (cached) {
      setRestaurants(cached);
      setIsLoading(false);
      setError(null);
      return;
    }

    if (!placesLib) {
      setIsLoading(true);
      return;
    }

    const requestKey = `${cacheKey}::${retryTick}`;
    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    const category = FOOD_CATEGORIES.find((c) => c.id === categoryId);
    if (!category) return;

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const runQuery = async (): Promise<RestaurantPlace[]> => {
      const { Place } = placesLib;
      const centerLat = Number(latKey);
      const centerLng = Number(lngKey);

      const textQuery = isCurrentLoc
        ? category.searchQuery
        : `${centerLabel} ${category.searchQuery}`;

      const request: google.maps.places.SearchByTextRequest = {
        textQuery,
        fields: REQUESTED_FIELDS,
        locationBias: {
          center: { lat: centerLat, lng: centerLng },
          radius: 10000,
        },
        minRating: 4.0,
        maxResultCount: 20,
        language: 'zh-TW',
        region: 'TW',
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      };

      const response = await Place.searchByText(request);
      const rawPlaces = response?.places ?? [];

      const mapped = await Promise.all(
        rawPlaces.map(async (place): Promise<RestaurantPlace | null> => {
          const loc = place.location;
          if (!loc) return null;

          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          const rating = place.rating ?? 0;

          if (rating < 4.0) return null;
          if (place.businessStatus === 'CLOSED_PERMANENTLY') return null;

          const distanceKm = calculateDistanceKm(
            { lat: centerLat, lng: centerLng },
            { lat, lng }
          );
          if (distanceKm > 10.0) return null;

          const hoursInfo = analyzeOpeningHours(
            place.regularOpeningHours,
            place.utcOffsetMinutes
          );

          let isOpenNow: boolean | null = hoursInfo.isOpenFallback;
          try {
            const sdkIsOpen = await place.isOpen();
            if (typeof sdkIsOpen === 'boolean') {
              isOpenNow = sdkIsOpen;
            }
          } catch {
            // Fall back to computed opening hours status
          }

          const priceInfo = mapPriceLevel(place.priceLevel);

          let photoUrl: string | null = null;
          const photoAttributions: RestaurantPlace['photoAttributions'] = [];
          if (place.photos && place.photos.length > 0) {
            try {
              const firstPhoto = place.photos[0];
              photoUrl = firstPhoto.getURI({ maxWidth: 640, maxHeight: 420 });
              if (firstPhoto.authorAttributions) {
                for (const attr of firstPhoto.authorAttributions) {
                  if (attr.displayName) {
                    photoAttributions.push({
                      displayName: attr.displayName,
                      uri: attr.uri ?? null,
                    });
                  }
                }
              }
            } catch {
              photoUrl = null;
            }
          }

          const placeAttributions: RestaurantPlace['placeAttributions'] = [];
          if (place.attributions && place.attributions.length > 0) {
            for (const attr of place.attributions) {
              if (attr.provider) {
                placeAttributions.push({
                  provider: attr.provider,
                  providerURI: attr.providerURI ?? null,
                });
              }
            }
          }

          const displayName = place.displayName || '未命名餐廳';
          const formattedAddress = place.formattedAddress || '台灣';
          const googleMapsUri =
            place.googleMapsURI ||
            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${displayName} ${formattedAddress}`
            )}`;

          return {
            id: place.id,
            name: displayName,
            address: formattedAddress,
            location: { lat, lng },
            distanceKm,
            rating,
            userRatingCount: place.userRatingCount ?? 0,
            priceTier: priceInfo.tier,
            priceLabel: priceInfo.label,
            isOpenNow,
            isOpenLateNight: hoursInfo.isOpenLateNight,
            isOpen24Hours: hoursInfo.isOpen24Hours,
            todayHoursText: hoursInfo.todayHoursText,
            weekdayDescriptions: hoursInfo.weekdayDescriptions,
            googleMapsUri,
            photoUrl,
            photoAttributions,
            placeAttributions,
            primaryTypeLabel: place.primaryTypeDisplayName ?? null,
            categoryId,
          };
        })
      );

      return mapped.filter((item): item is RestaurantPlace => item !== null);
    };

    const activePromise =
      inFlightRef.current && inFlightRef.current.key === requestKey
        ? inFlightRef.current.promise
        : runQuery();

    if (!inFlightRef.current || inFlightRef.current.key !== requestKey) {
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then((items) => {
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        cacheRef.current[cacheKey] = items;
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        setRestaurants(items);
        setIsLoading(false);
        setError(null);
      })
      .catch((err: unknown) => {
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        if (cancelled) return;
        // Latch key so failed/rate-limited requests never auto-retry
        lastFetchedKeyRef.current = requestKey;
        setRestaurants([]);
        setIsLoading(false);
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setError('Google Maps API 配額已達上限，請稍後再試或檢查 API 配額。');
        } else {
          setError('載入餐廳資料時發生錯誤，請檢查網路連線後重試。');
        }
        console.error('Place.searchByText failed:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, latKey, lngKey, centerLabel, isCurrentLoc, categoryId, retryTick]);

  const retry = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setError(null);
    setRetryTick((t) => t + 1);
  }, []);

  return {
    restaurants,
    isLoading,
    error,
    retry,
  };
}
