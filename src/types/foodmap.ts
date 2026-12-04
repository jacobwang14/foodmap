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
  searchQuery: string;
  includedType?: string;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  {
    id: 'fried',
    label: '炸物',
    shortLabel: '炸物',
    emoji: '🍗',
    searchQuery: '炸雞 鹹酥雞 天婦羅 炸物 餐廳',
  },
  {
    id: 'ramen',
    label: '拉麵',
    shortLabel: '拉麵',
    emoji: '🍜',
    searchQuery: '拉麵 餐廳',
  },
  {
    id: 'hotpot',
    label: '火鍋',
    shortLabel: '火鍋',
    emoji: '🍲',
    searchQuery: '火鍋 涮涮鍋 麻辣鍋',
  },
  {
    id: 'western',
    label: '義大利麵 / 西餐',
    shortLabel: '義式西餐',
    emoji: '🍝',
    searchQuery: '義大利麵 西餐 餐酒館',
  },
  {
    id: 'bbq',
    label: '燒肉 / 串燒',
    shortLabel: '燒肉串燒',
    emoji: '🥩',
    searchQuery: '燒肉 串燒 居酒屋',
  },
  {
    id: 'brunch',
    label: '早午餐 / 輕食',
    shortLabel: '早午餐',
    emoji: '🥐',
    searchQuery: '早午餐 輕食 咖啡廳',
  },
  {
    id: 'burger',
    label: '漢堡 / 速食',
    shortLabel: '漢堡速食',
    emoji: '🍔',
    searchQuery: '漢堡 美式漢堡 速食',
  },
  {
    id: 'taiwanese',
    label: '台灣小吃 / 飯麵',
    shortLabel: '台灣小吃',
    emoji: '🍚',
    searchQuery: '台灣小吃 牛肉麵 滷肉飯 麵店',
  },
  {
    id: 'japanese',
    label: '日式料理 / 壽司',
    shortLabel: '日式壽司',
    emoji: '🍣',
    searchQuery: '日式料理 壽司 丼飯 定食',
  },
  {
    id: 'korean',
    label: '韓式料理',
    shortLabel: '韓式料理',
    emoji: '🥘',
    searchQuery: '韓式料理 韓式烤肉 豆腐鍋',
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
  isCurrentLocation?: boolean;
}

export interface PhotoAttributionInfo {
  displayName: string;
  uri: string | null;
}

export interface PlaceAttributionInfo {
  provider: string;
  providerURI: string | null;
}

export interface RestaurantPlace {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  distanceKm: number;
  rating: number;
  userRatingCount: number;
  priceTier: 1 | 2 | 3 | null;
  priceLabel: string;
  isOpenNow: boolean | null;
  isOpenLateNight: boolean;
  isOpen24Hours: boolean;
  todayHoursText: string | null;
  weekdayDescriptions: string[];
  googleMapsUri: string;
  photoUrl: string | null;
  photoAttributions: PhotoAttributionInfo[];
  placeAttributions: PlaceAttributionInfo[];
  primaryTypeLabel: string | null;
  categoryId: FoodCategoryId;
}

export const DEFAULT_CENTER: SearchCenter = {
  lat: 25.033964,
  lng: 121.564468,
  label: '台北市',
  isCurrentLocation: false,
};

export const QUICK_DISTRICTS: SearchCenter[] = [
  { lat: 25.033964, lng: 121.564468, label: '台北市' },
  { lat: 25.0422, lng: 121.5067, label: '西門町' },
  { lat: 25.0138, lng: 121.4638, label: '新北市板橋' },
  { lat: 24.1618, lng: 120.6469, label: '台中市' },
  { lat: 22.9997, lng: 120.227, label: '台南市' },
  { lat: 22.6273, lng: 120.3014, label: '高雄市' },
];
