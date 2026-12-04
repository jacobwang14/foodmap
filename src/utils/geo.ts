import type { RestaurantPlace } from '../types/foodmap';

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

/**
 * Maps Places API (New) PriceLevel string/enum to 1 ($), 2 ($$), 3 ($$$) tiers.
 */
export function mapPriceLevel(
  priceLevel: google.maps.places.PriceLevel | string | null | undefined
): { tier: 1 | 2 | 3 | null; label: string } {
  if (!priceLevel) {
    return { tier: null, label: '價位依現場' };
  }
  const value = String(priceLevel).toUpperCase();
  if (value === 'FREE' || value === 'INEXPENSIVE') {
    return { tier: 1, label: '$ 平價' };
  }
  if (value === 'MODERATE') {
    return { tier: 2, label: '$$ 中等' };
  }
  if (value === 'EXPENSIVE' || value === 'VERY_EXPENSIVE') {
    return { tier: 3, label: '$$$ 精緻' };
  }
  return { tier: null, label: '價位依現場' };
}

/**
 * Evaluates opening hours periods from Places API (New) for 24h, late night (after 22:00),
 * and synchronous current open status fallback.
 */
export function analyzeOpeningHours(
  openingHours: google.maps.places.OpeningHours | null | undefined,
  utcOffsetMinutes?: number | null
): {
  isOpen24Hours: boolean;
  isOpenLateNight: boolean;
  isOpenFallback: boolean | null;
  todayHoursText: string | null;
  weekdayDescriptions: string[];
} {
  const weekdayDescriptions = openingHours?.weekdayDescriptions ?? [];
  const periods = openingHours?.periods ?? [];

  // Determine today's description string (weekdayDescriptions typically starts Monday in zh-TW or Sunday)
  let todayHoursText: string | null = null;
  if (weekdayDescriptions.length === 7) {
    const dayNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const nowDay = new Date().getDay();
    const todayPrefix = dayNames[nowDay];
    const matched = weekdayDescriptions.find((d) => d.includes(todayPrefix));
    todayHoursText = matched ?? weekdayDescriptions[(nowDay + 6) % 7] ?? null;
  }

  // Check 24h
  const is24ByPeriods =
    periods.length === 1 &&
    periods[0].open.day === 0 &&
    periods[0].open.hour === 0 &&
    periods[0].open.minute === 0 &&
    !periods[0].close;

  const is24ByText =
    weekdayDescriptions.length > 0 &&
    weekdayDescriptions.every((d) => d.includes('24 小時營業') || d.includes('Open 24 hours'));

  const isOpen24Hours = is24ByPeriods || is24ByText;

  // Check late night (closes at 22:00 or later, or crosses midnight into next day)
  let isOpenLateNight = isOpen24Hours;
  if (!isOpenLateNight && periods.length > 0) {
    for (const period of periods) {
      if (!period.close) {
        isOpenLateNight = true;
        break;
      }
      const crossesMidnight = period.close.day !== period.open.day;
      const closesLateSameDay =
        period.close.hour > 22 ||
        (period.close.hour === 22 && period.close.minute > 0);
      if (crossesMidnight || closesLateSameDay) {
        isOpenLateNight = true;
        break;
      }
    }
  }

  // Compute current open status from periods using local/place time
  let isOpenFallback: boolean | null = null;
  if (isOpen24Hours) {
    isOpenFallback = true;
  } else if (periods.length > 0) {
    const now = new Date();
    const offsetMin = utcOffsetMinutes ?? 480; // Default Taiwan UTC+8
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    const placeDate = new Date(utcMs + offsetMin * 60000);
    const currentDay = placeDate.getDay();
    const currentMinutesOfWeek =
      currentDay * 1440 + placeDate.getHours() * 60 + placeDate.getMinutes();

    let openNow = false;
    for (const period of periods) {
      const startMin =
        period.open.day * 1440 + period.open.hour * 60 + period.open.minute;
      if (!period.close) {
        openNow = true;
        break;
      }
      const endMin =
        period.close.day * 1440 + period.close.hour * 60 + period.close.minute;

      if (endMin > startMin) {
        if (currentMinutesOfWeek >= startMin && currentMinutesOfWeek < endMin) {
          openNow = true;
          break;
        }
      } else {
        // Wraps around Saturday night -> Sunday morning
        if (currentMinutesOfWeek >= startMin || currentMinutesOfWeek < endMin) {
          openNow = true;
          break;
        }
      }
    }
    isOpenFallback = openNow;
  }

  return {
    isOpen24Hours,
    isOpenLateNight,
    isOpenFallback,
    todayHoursText,
    weekdayDescriptions,
  };
}

/**
 * Builds a reliable Google Maps search / navigation URL for a restaurant.
 */
export function buildGoogleMapsUrl(place: Pick<RestaurantPlace, 'googleMapsUri' | 'name' | 'address'>): string {
  if (place.googleMapsUri) {
    return place.googleMapsUri;
  }
  const query = encodeURIComponent(`${place.name} ${place.address}`.trim());
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/**
 * Computes a balanced recommendation score combining rating, review volume, and proximity.
 */
export function computeRecommendationScore(place: RestaurantPlace): number {
  const ratingScore = (place.rating - 3.5) * 40;
  const popularityScore = Math.min(25, Math.log10(Math.max(1, place.userRatingCount)) * 7.5);
  const proximityScore = Math.max(0, 15 - place.distanceKm * 1.5);
  const openBonus = place.isOpenNow === true ? 6 : 0;
  return ratingScore + popularityScore + proximityScore + openBonus;
}

/**
 * Detects Maps Platform quota/rate-limit errors so the Tier 2 handler can trigger the notice.
 */
export function isMapsQuotaError(err: unknown): boolean {
  if (!err) return false;
  const text =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'object'
        ? JSON.stringify(err)
        : String(err);
  const upper = text.toUpperCase();
  return (
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('QUOTA') ||
    upper.includes('429')
  );
}

/**
 * Computes a reasonable Google Map zoom level for a given search radius in km.
 */
export function getZoomForRadiusKm(radiusKm: number): number {
  if (radiusKm <= 1) return 15;
  if (radiusKm <= 3) return 14;
  if (radiusKm <= 5) return 13;
  return 12;
}
