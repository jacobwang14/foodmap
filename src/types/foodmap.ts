export type FoodCategoryId =
  | 'fried'
  | 'ramen'
  | 'hotpot'
  | 'western'
  | 'bbq'
  | 'brunch'
  | 'burger'
  | 'taiwanese'
  | 'japanese'
  | 'korean';

export interface FoodCategory {
  id: FoodCategoryId;
  label: string;
  shortLabel: string;
  emoji: string;
  accentGradient: string;
  accentText: string;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  {
    id: 'fried',
    label: '炸物',
    shortLabel: '炸物',
    emoji: '🍗',
    accentGradient: 'from-[#FFF1DB] via-[#FDE4C4] to-[#F7D1A4]',
    accentText: 'text-[#8F4712]',
  },
  {
    id: 'ramen',
    label: '拉麵',
    shortLabel: '拉麵',
    emoji: '🍜',
    accentGradient: 'from-[#FCE8DF] via-[#F9D6C6] to-[#F4BEA8]',
    accentText: 'text-[#96361D]',
  },
  {
    id: 'hotpot',
    label: '火鍋',
    shortLabel: '火鍋',
    emoji: '🍲',
    accentGradient: 'from-[#FDE7E3] via-[#FAD0C8] to-[#F5B4A8]',
    accentText: 'text-[#9A2B1D]',
  },
  {
    id: 'western',
    label: '義大利麵 / 西餐',
    shortLabel: '義式西餐',
    emoji: '🍝',
    accentGradient: 'from-[#F7EFE2] via-[#EFE0CA] to-[#E5CEB0]',
    accentText: 'text-[#734A22]',
  },
  {
    id: 'bbq',
    label: '燒肉 / 串燒',
    shortLabel: '燒肉串燒',
    emoji: '🥩',
    accentGradient: 'from-[#F8E6DF] via-[#F0CEC2] to-[#E6B5A3]',
    accentText: 'text-[#84301B]',
  },
  {
    id: 'brunch',
    label: '早午餐 / 輕食',
    shortLabel: '早午餐',
    emoji: '🥐',
    accentGradient: 'from-[#F9F2E1] via-[#F2E5C6] to-[#E9D5AA]',
    accentText: 'text-[#7B561B]',
  },
  {
    id: 'burger',
    label: '漢堡 / 速食',
    shortLabel: '漢堡速食',
    emoji: '🍔',
    accentGradient: 'from-[#FDEEE0] via-[#FADBC0] to-[#F5C59E]',
    accentText: 'text-[#8D4114]',
  },
  {
    id: 'taiwanese',
    label: '台灣小吃 / 飯麵',
    shortLabel: '台灣小吃',
    emoji: '🍚',
    accentGradient: 'from-[#F8EFE2] via-[#EFE0CA] to-[#E6CEAF]',
    accentText: 'text-[#784A1E]',
  },
  {
    id: 'japanese',
    label: '日式料理 / 壽司',
    shortLabel: '日式壽司',
    emoji: '🍣',
    accentGradient: 'from-[#FBEAE4] via-[#F6D5C9] to-[#EEBFAC]',
    accentText: 'text-[#8F3722]',
  },
  {
    id: 'korean',
    label: '韓式料理',
    shortLabel: '韓式料理',
    emoji: '🥘',
    accentGradient: 'from-[#FDE8E2] via-[#F8D0C5] to-[#F1B7A7]',
    accentText: 'text-[#962F1F]',
  },
];

export type DistanceFilter = 1 | 3 | 5 | 10;
export type OpenStatusFilter = 'all' | 'open_now' | 'late_night' | '24h';
export type PriceFilter = 'all' | '1' | '2' | '3';
export type SortOption = 'recommended' | 'distance' | 'rating' | 'reviews';

export interface FilterState {
  maxDistanceKm: DistanceFilter;
  openStatus: OpenStatusFilter;
  priceLevel: PriceFilter;
  sortBy: SortOption;
}

export interface SearchCenter {
  lat: number;
  lng: number;
  label: string;
  regionHint?: string;
}

export interface TimeRange {
  /** Start time in minutes from 00:00 (e.g. 11:30 = 690) */
  startMin: number;
  /** End time in minutes from 00:00; values > 1440 indicate past midnight (e.g. 02:00 next day = 1560) */
  endMin: number;
}

export interface RestaurantSeed {
  id: string;
  categoryId: FoodCategoryId;
  name: string;
  district: string;
  address: string;
  location: { lat: number; lng: number };
  rating: number;
  userRatingCount: number;
  priceTier: 1 | 2 | 3;
  hoursLabel: string;
  is24Hours?: boolean;
  /** Operating intervals in Taiwan local time (UTC+8); omitted when is24Hours is true */
  schedule?: TimeRange[];
  highlight: string;
}

export interface RestaurantPlace {
  id: string;
  name: string;
  district: string;
  address: string;
  location: { lat: number; lng: number };
  distanceKm: number;
  rating: number;
  userRatingCount: number;
  priceTier: 1 | 2 | 3;
  priceLabel: string;
  isOpenNow: boolean;
  isOpenLateNight: boolean;
  isOpen24Hours: boolean;
  todayHoursText: string;
  highlight: string;
  googleMapsUri: string;
  categoryId: FoodCategoryId;
}

export const DEFAULT_CENTER: SearchCenter = {
  lat: 25.033964,
  lng: 121.564468,
  label: '台北市',
  regionHint: '台北市信義區・台北 101 周邊',
};

export const QUICK_DISTRICTS: SearchCenter[] = [
  { lat: 25.033964, lng: 121.564468, label: '台北市', regionHint: '台北市中心' },
  { lat: 25.0422, lng: 121.5067, label: '西門町', regionHint: '台北市萬華區' },
  { lat: 25.0138, lng: 121.4638, label: '新北市板橋', regionHint: '板橋車站周邊' },
  { lat: 24.1618, lng: 120.6469, label: '台中市', regionHint: '台中市西屯區' },
  { lat: 22.9997, lng: 120.227, label: '台南市', regionHint: '台南市中西區' },
  { lat: 22.6273, lng: 120.3014, label: '高雄市', regionHint: '高雄市中心' },
];
