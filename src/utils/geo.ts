import type { RestaurantPlace, RestaurantSeed } from '../types/foodmap';

/**
 * Calculates great-circle distance between two coordinates in kilometers.
 */
export function calculateDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 100) / 100;
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) {
    return `${Math.max(50, Math.round(distanceKm * 1000))} 公尺`;
  }
  return `${distanceKm.toFixed(1)} 公里`;
}

export function getPriceLabel(priceTier: 1 | 2 | 3): string {
  if (priceTier === 1) return '$ 平價';
  if (priceTier === 2) return '$$ 中等';
  return '$$$ 精緻';
}

/**
 * Returns current time of day in minutes (0..1439) in Taiwan timezone (UTC+8).
 */
export function getTaiwanMinutesOfDay(date: Date = new Date()): number {
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
  const twDate = new Date(utcMs + 8 * 60 * 60 * 1000);
  return twDate.getHours() * 60 + twDate.getMinutes();
}

/**
 * Evaluates whether a restaurant seed is currently open (Taiwan UTC+8) and whether it stays open past 22:00.
 */
export function evaluateSeedSchedule(
  seed: RestaurantSeed,
  nowMinutesTw: number
): { isOpenNow: boolean; isOpenLateNight: boolean; isOpen24Hours: boolean } {
  if (seed.is24Hours) {
    return { isOpenNow: true, isOpenLateNight: true, isOpen24Hours: true };
  }

  const intervals = seed.schedule ?? [{ startMin: 11 * 60, endMin: 21 * 60 + 30 }];
  let isOpenNow = false;
  let isOpenLateNight = false;

  for (const interval of intervals) {
    // Late night: stays open past 22:00 (1320 mins)
    if (interval.endMin > 22 * 60) {
      isOpenLateNight = true;
    }

    if (interval.endMin <= 1440) {
      if (nowMinutesTw >= interval.startMin && nowMinutesTw < interval.endMin) {
        isOpenNow = true;
      }
    } else {
      // Crosses midnight (e.g. 17:00 to 02:00 -> 1020..1560)
      const wrappedEnd = interval.endMin - 1440;
      if (nowMinutesTw >= interval.startMin || nowMinutesTw < wrappedEnd) {
        isOpenNow = true;
      }
    }
  }

  return { isOpenNow, isOpenLateNight, isOpen24Hours: false };
}

/**
 * Builds a direct Google Maps search/navigation URL for a restaurant.
 */
export function buildGoogleMapsUrl(
  place: Pick<RestaurantPlace, 'googleMapsUri' | 'name' | 'address'>
): string {
  if (place.googleMapsUri) {
    return place.googleMapsUri;
  }
  const query = encodeURIComponent(`${place.name} ${place.address}`.trim());
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/**
 * Hydrates a RestaurantSeed relative to a search center into a full RestaurantPlace record.
 */
export function hydrateRestaurant(
  seed: RestaurantSeed,
  center: { lat: number; lng: number },
  nowMinutesTw: number
): RestaurantPlace {
  const distanceKm = calculateDistanceKm(center, seed.location);
  const { isOpenNow, isOpenLateNight, isOpen24Hours } = evaluateSeedSchedule(
    seed,
    nowMinutesTw
  );
  const query = encodeURIComponent(`${seed.name} ${seed.address}`);

  return {
    id: seed.id,
    name: seed.name,
    district: seed.district,
    address: seed.address,
    location: seed.location,
    distanceKm,
    rating: seed.rating,
    userRatingCount: seed.userRatingCount,
    priceTier: seed.priceTier,
    priceLabel: getPriceLabel(seed.priceTier),
    isOpenNow,
    isOpenLateNight,
    isOpen24Hours,
    todayHoursText: seed.hoursLabel,
    highlight: seed.highlight,
    googleMapsUri: `https://www.google.com/maps/search/?api=1&query=${query}`,
    categoryId: seed.categoryId,
  };
}

/**
 * Computes a balanced recommendation score combining rating, review volume, and proximity.
 */
export function computeRecommendationScore(place: RestaurantPlace): number {
  const ratingScore = (place.rating - 3.5) * 40;
  const popularityScore = Math.min(
    25,
    Math.log10(Math.max(1, place.userRatingCount)) * 7.5
  );
  const proximityScore = Math.max(0, 15 - place.distanceKm * 1.5);
  const openBonus = place.isOpenNow ? 6 : 0;
  return ratingScore + popularityScore + proximityScore + openBonus;
}

/**
 * Computes a suitable Leaflet map zoom level for a given search radius in km.
 */
export function getZoomForRadiusKm(radiusKm: number): number {
  if (radiusKm <= 1) return 15;
  if (radiusKm <= 3) return 14;
  if (radiusKm <= 5) return 13;
  return 12;
}
