import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AlertCircle, Dices, RefreshCw, RotateCcw } from 'lucide-react';
import { CategoryGrid } from './components/CategoryGrid';
import { FilterBar } from './components/FilterBar';
import { FoodMapView } from './components/FoodMapView';
import { LocationSearchBar } from './components/LocationSearchBar';
import { RestaurantCard } from './components/RestaurantCard';
import { WinnerModal } from './components/WinnerModal';
import { useNearbyRestaurants } from './hooks/useNearbyRestaurants';
import {
  DEFAULT_CENTER,
  FOOD_CATEGORIES,
  type FilterState,
  type FoodCategoryId,
  type RestaurantPlace,
  type SearchCenter,
} from './types/foodmap';
import { computeRecommendationScore } from './utils/geo';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';

const INITIAL_FILTERS: FilterState = {
  maxDistanceKm: 10,
  openStatus: 'all',
  priceLevel: 'all',
  sortBy: 'recommended',
};

function FoodMapWorkspace() {
  const [center, setCenter] = useState<SearchCenter>(DEFAULT_CENTER);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [selectedCategoryId, setSelectedCategoryId] =
    useState<FoodCategoryId | null>('ramen');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

  // Category random roulette state
  const [isSpinningCategory, setIsSpinningCategory] = useState(false);
  const [rouletteCategoryId, setRouletteCategoryId] =
    useState<FoodCategoryId | null>(null);
  const categoryTimersRef = useRef<number[]>([]);

  // Restaurant ultimate draw (slot-machine / card highlight) state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRollingRestaurant, setIsRollingRestaurant] = useState(false);
  const [rollingCandidate, setRollingCandidate] =
    useState<RestaurantPlace | null>(null);
  const [winner, setWinner] = useState<RestaurantPlace | null>(null);
  const [highlightedPlaceId, setHighlightedPlaceId] = useState<string | null>(
    null
  );
  const restaurantTimersRef = useRef<number[]>([]);

  const { restaurants, isLoading, error, retry } = useNearbyRestaurants(
    center,
    selectedCategoryId
  );

  // Clean up any active animation timers on unmount
  useEffect(() => {
    return () => {
      categoryTimersRef.current.forEach((id) => window.clearTimeout(id));
      restaurantTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Apply the 4 dropdown filters & sorting instantaneously on client side
  const filteredRestaurants = useMemo(() => {
    const filtered = restaurants.filter((place) => {
      if (place.rating < 4.0) return false;
      if (place.distanceKm > filters.maxDistanceKm) return false;

      if (filters.openStatus === 'open_now') {
        if (!(place.isOpenNow === true || place.isOpen24Hours)) return false;
      } else if (filters.openStatus === 'late_night') {
        if (!place.isOpenLateNight) return false;
      } else if (filters.openStatus === '24h') {
        if (!place.isOpen24Hours) return false;
      }

      if (filters.priceLevel !== 'all') {
        const targetTier = Number(filters.priceLevel);
        if (place.priceTier !== targetTier) return false;
      }

      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (filters.sortBy) {
        case 'distance':
          return a.distanceKm - b.distanceKm;
        case 'rating':
          return b.rating - a.rating || b.userRatingCount - a.userRatingCount;
        case 'reviews':
          return b.userRatingCount - a.userRatingCount || b.rating - a.rating;
        case 'recommended':
        default:
          return computeRecommendationScore(b) - computeRecommendationScore(a);
      }
    });

    return sorted;
  }, [restaurants, filters]);

  // Clear selected marker if filtered out
  useEffect(() => {
    if (
      selectedPlaceId &&
      !filteredRestaurants.some((item) => item.id === selectedPlaceId)
    ) {
      setSelectedPlaceId(null);
    }
  }, [filteredRestaurants, selectedPlaceId]);

  const activeCategory = useMemo(
    () => FOOD_CATEGORIES.find((c) => c.id === selectedCategoryId) ?? null,
    [selectedCategoryId]
  );

  const handleCenterChange = useCallback((nextCenter: SearchCenter) => {
    setCenter(nextCenter);
    setSelectedPlaceId(null);
  }, []);

  const handleSelectCategory = useCallback((id: FoodCategoryId) => {
    categoryTimersRef.current.forEach((t) => window.clearTimeout(t));
    categoryTimersRef.current = [];
    setIsSpinningCategory(false);
    setRouletteCategoryId(null);
    setSelectedCategoryId(id);
    setSelectedPlaceId(null);
  }, []);

  // 11th Button: 🎲 我吃什麼都行！ random category roulette animation
  const handleSpinRandomCategory = useCallback(() => {
    categoryTimersRef.current.forEach((t) => window.clearTimeout(t));
    categoryTimersRef.current = [];

    const pool = FOOD_CATEGORIES;
    const finalIndex = Math.floor(Math.random() * pool.length);
    const totalSteps = 14;

    setIsSpinningCategory(true);
    setSelectedPlaceId(null);

    let elapsed = 0;
    for (let step = 0; step < totalSteps; step++) {
      const delay = 55 + Math.round(step * step * 1.15);
      elapsed += delay;
      const isLast = step === totalSteps - 1;
      const pickIndex = isLast
        ? finalIndex
        : (finalIndex + step * 3 + Math.floor(Math.random() * 2)) % pool.length;

      const timerId = window.setTimeout(() => {
        const picked = pool[pickIndex];
        setRouletteCategoryId(picked.id);

        if (isLast) {
          setSelectedCategoryId(picked.id);
          setIsSpinningCategory(false);

          const clearGlowId = window.setTimeout(() => {
            setRouletteCategoryId(null);
            const resultsEl = document.getElementById('results-section');
            resultsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 320);
          categoryTimersRef.current.push(clearGlowId);
        }
      }, elapsed);

      categoryTimersRef.current.push(timerId);
    }
  }, []);

  // Ultimate Slot-Machine Restaurant Draw
  const startRestaurantLottery = useCallback(
    (excludeId?: string) => {
      if (filteredRestaurants.length === 0) return;

      restaurantTimersRef.current.forEach((t) => window.clearTimeout(t));
      restaurantTimersRef.current = [];

      const candidates =
        excludeId && filteredRestaurants.length > 1
          ? filteredRestaurants.filter((r) => r.id !== excludeId)
          : filteredRestaurants;

      const finalWinner =
        candidates[Math.floor(Math.random() * candidates.length)];

      setIsModalOpen(true);
      setIsRollingRestaurant(true);
      setWinner(null);

      // Single restaurant: reveal cleanly after short suspense
      if (filteredRestaurants.length === 1) {
        setRollingCandidate(finalWinner);
        setHighlightedPlaceId(finalWinner.id);
        const timerId = window.setTimeout(() => {
          setIsRollingRestaurant(false);
          setWinner(finalWinner);
          setSelectedPlaceId(finalWinner.id);
          setHighlightedPlaceId(null);
        }, 650);
        restaurantTimersRef.current.push(timerId);
        return;
      }

      const totalSteps = 16;
      let elapsed = 0;
      for (let step = 0; step < totalSteps; step++) {
        const delay = 55 + Math.round(step * step * 0.95);
        elapsed += delay;
        const isLast = step === totalSteps - 1;

        const timerId = window.setTimeout(() => {
          const currentPick = isLast
            ? finalWinner
            : filteredRestaurants[
                (step * 2 + Math.floor(Math.random() * filteredRestaurants.length)) %
                  filteredRestaurants.length
              ];

          setRollingCandidate(currentPick);
          setHighlightedPlaceId(currentPick.id);

          if (isLast) {
            setIsRollingRestaurant(false);
            setWinner(finalWinner);
            setSelectedPlaceId(finalWinner.id);
            const clearTimer = window.setTimeout(() => {
              setHighlightedPlaceId(null);
            }, 900);
            restaurantTimersRef.current.push(clearTimer);
          }
        }, elapsed);

        restaurantTimersRef.current.push(timerId);
      }
    },
    [filteredRestaurants]
  );

  const handleFocusOnMap = useCallback((placeId: string) => {
    setSelectedPlaceId(placeId);
    const mapEl = document.getElementById('map-section');
    mapEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleHeaderCta = useCallback(() => {
    if (filteredRestaurants.length > 0) {
      startRestaurantLottery();
    } else {
      const el = document.getElementById('categories-section');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [filteredRestaurants.length, startRestaurantLottery]);

  const hasActiveNonDefaultFilters =
    filters.maxDistanceKm !== 10 ||
    filters.openStatus !== 'all' ||
    filters.priceLevel !== 'all';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1F1D1A]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#EAE1D5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="text-xl font-extrabold tracking-tight text-[#1F1D1A] hover:text-[#E85535] transition-colors whitespace-nowrap shrink-0"
          >
            你到底在選擇什麼?
          </a>

          {/* Zone 2: Clean single-line text links */}
          <nav
            aria-label="主導覽"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C554D]"
          >
            <a
              href="#map-section"
              className="hover:text-[#1F1D1A] transition-colors whitespace-nowrap shrink-0"
            >
              美食地圖
            </a>
            <a
              href="#filters-section"
              className="hover:text-[#1F1D1A] transition-colors whitespace-nowrap shrink-0"
            >
              條件篩選
            </a>
            <a
              href="#categories-section"
              className="hover:text-[#1F1D1A] transition-colors whitespace-nowrap shrink-0"
            >
              美食類別
            </a>
            <a
              href="#results-section"
              className="hover:text-[#1F1D1A] transition-colors whitespace-nowrap shrink-0"
            >
              餐廳清單
            </a>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleHeaderCta}
              className="px-4 py-2 rounded-xl bg-[#E85535] hover:bg-[#D14324] text-white text-sm font-semibold transition-colors shadow-[0_6px_16px_-6px_rgba(232,85,53,0.55)] cursor-pointer whitespace-nowrap shrink-0"
            >
              幫我抽一間
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
          {/* 1. Location & Interactive Google Map Hero Section */}
          <section
            id="map-section"
            aria-labelledby="hero-heading"
            className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
          >
            <div className="lg:col-span-5 flex flex-col justify-between bg-white rounded-3xl border border-[#E8DFD3] p-6 sm:p-7 shadow-[0_12px_32px_-16px_rgba(31,29,26,0.12)]">
              <div>
                <p className="text-xs font-semibold text-[#C83B1D] tracking-wide">
                  foodmap.app · 台灣美食地圖
                </p>
                <h1
                  id="hero-heading"
                  className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1F1D1A] leading-[1.18]"
                >
                  你到底在選擇什麼?
                </h1>
                <p className="mt-3 text-sm sm:text-[15px] text-[#5C554D] leading-relaxed">
                  自動鎖定方圓 10 公里內 Google 評價 <strong className="text-[#1F1D1A]">4.0 顆星以上</strong>的真實好評餐廳，自由篩選或交給命運一秒抽籤。
                </p>

                <div className="mt-6">
                  <LocationSearchBar
                    center={center}
                    onCenterChange={handleCenterChange}
                  />
                </div>
              </div>

              {/* Concise Summary Line (Zero-Pill Discipline) */}
              <div className="mt-6 pt-4 border-t border-[#F2ECE2] flex items-center justify-between text-xs text-[#6B645B] tabular-nums">
                <span>
                  目前搜尋中心：<strong className="text-[#1F1D1A]">{center.label}</strong>
                </span>
                <span>
                  {activeCategory
                    ? `${activeCategory.emoji} ${activeCategory.shortLabel}`
                    : '尚未選擇類別'}
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col">
              <FoodMapView
                center={center}
                maxDistanceKm={filters.maxDistanceKm}
                restaurants={filteredRestaurants}
                selectedPlaceId={selectedPlaceId}
                highlightedPlaceId={highlightedPlaceId}
                onSelectPlace={setSelectedPlaceId}
              />
            </div>
          </section>

          {/* 2. Four Horizontal Condition Filter Dropdowns */}
          <div id="filters-section" className="scroll-mt-20">
            <FilterBar
              filters={filters}
              onChange={setFilters}
              totalCount={restaurants.length}
              filteredCount={filteredRestaurants.length}
              isLoading={isLoading}
            />
          </div>

          {/* 3. Food Category Selection Grid (10 Categories + 11th Standout Button) */}
          <CategoryGrid
            selectedCategoryId={selectedCategoryId}
            rouletteCategoryId={rouletteCategoryId}
            isSpinningCategory={isSpinningCategory}
            onSelectCategory={handleSelectCategory}
            onSpinRandomCategory={handleSpinRandomCategory}
          />

          {/* 4. Restaurant List & Ultimate Draw Button */}
          <section
            id="results-section"
            aria-labelledby="results-heading"
            className="scroll-mt-20 space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[#E8DFD3]">
              <div>
                <h2
                  id="results-heading"
                  className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F1D1A] flex items-center gap-2"
                >
                  {activeCategory ? (
                    <>
                      <span aria-hidden="true">{activeCategory.emoji}</span>
                      <span>
                        {center.label}・{activeCategory.label}
                      </span>
                    </>
                  ) : (
                    <span>精選餐廳清單</span>
                  )}
                </h2>
                <p className="mt-1 text-sm text-[#6B645B] tabular-nums">
                  {isLoading
                    ? '正在即時查詢附近 4.0★ 以上高評價店家...'
                    : `顯示 ${filteredRestaurants.length} 間符合條件的 4.0★ 以上餐廳（方圓 ${filters.maxDistanceKm} 公里內）`}
                </p>
              </div>

              {/* Standout Ultimate Draw CTA */}
              <button
                type="button"
                disabled={isLoading || filteredRestaurants.length === 0}
                onClick={() => startRestaurantLottery()}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-[#E85535] hover:bg-[#D14324] active:scale-[0.99] text-white font-bold text-sm sm:text-[15px] shadow-[0_12px_26px_-8px_rgba(232,85,53,0.6)] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E85535]"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  🎯
                </span>
                <span>還是選不出來？幫我抽一間！</span>
              </button>
            </div>

            {/* Error State */}
            {error && (
              <div
                role="alert"
                className="bg-white border border-[#EBC6BD] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-[#C83B1D] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-[#1F1D1A]">
                      暫時無法取得餐廳資料
                    </h3>
                    <p className="text-xs text-[#6B645B] mt-1">{error}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={retry}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1F1D1A] hover:bg-[#38332E] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>重新載入</span>
                </button>
              </div>
            )}

            {/* Loading Skeleton Grid */}
            {isLoading && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border border-[#EBE4DA] overflow-hidden animate-pulse"
                  >
                    <div className="h-44 bg-[#EFE8DC]" />
                    <div className="p-5 space-y-3">
                      <div className="h-3.5 w-2/3 bg-[#EFE8DC] rounded" />
                      <div className="h-5 w-4/5 bg-[#E6DDD0] rounded" />
                      <div className="h-3.5 w-full bg-[#F3EDE3] rounded" />
                      <div className="pt-3 flex gap-2.5">
                        <div className="h-9 flex-1 bg-[#F3EDE3] rounded-xl" />
                        <div className="h-9 flex-[1.35] bg-[#E6DDD0] rounded-xl" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty Filter Result State */}
            {!isLoading && !error && filteredRestaurants.length === 0 && (
              <div className="bg-white border border-[#E8DFD3] rounded-3xl p-10 text-center max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-[#FFF1EC] text-[#E85535] flex items-center justify-center mx-auto mb-4">
                  <Dices className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-[#1F1D1A]">
                  目前條件下沒有符合的 4.0★ 以上餐廳
                </h3>
                <p className="mt-2 text-sm text-[#6B645B] leading-relaxed">
                  建議放寬距離範圍、將營業狀態或價格區間調整為「不限」，或切換其他料理類別試試看。
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  {hasActiveNonDefaultFilters && (
                    <button
                      type="button"
                      onClick={() => setFilters(INITIAL_FILTERS)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1F1D1A] hover:bg-[#E85535] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重設篩選條件</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSpinRandomCategory}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFF1EC] hover:bg-[#FFE3D9] text-[#C83B1D] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>🎲 隨機換個類別</span>
                  </button>
                </div>
              </div>
            )}

            {/* Restaurant Cards Grid */}
            {!isLoading && !error && filteredRestaurants.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredRestaurants.map((place) => (
                  <RestaurantCard
                    key={place.id}
                    place={place}
                    isSelected={selectedPlaceId === place.id}
                    isLotteryHighlight={highlightedPlaceId === place.id}
                    onFocusOnMap={handleFocusOnMap}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Clean Quiet Footer with Google Maps Terms / Privacy Compliance Links */}
      <footer className="mt-12 border-t border-[#E8DFD3] bg-[#F4EFE6]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B645B]">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#1F1D1A]">你到底在選擇什麼?</span>
            <span aria-hidden="true">·</span>
            <span>https://www.foodmap.app</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span>地圖與店家資訊由 Google Maps Platform 提供</span>
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#1F1D1A] transition-colors"
            >
              Google Maps 服務條款
            </a>
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#1F1D1A] transition-colors"
            >
              隱私權政策
            </a>
          </div>
        </div>
      </footer>

      {/* Grand Winner & Slot-Machine Modal */}
      <WinnerModal
        isOpen={isModalOpen}
        isRolling={isRollingRestaurant}
        rollingCandidate={rollingCandidate}
        winner={winner}
        candidateCount={filteredRestaurants.length}
        onClose={() => setIsModalOpen(false)}
        onRedraw={() => startRestaurantLottery(winner?.id)}
      />
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Top-level quota exceeded listener persists across child component unmounts
  useEffect(() => {
    const handleQuotaExceeded = () => {
      setQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

  return (
    <>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <APIProvider
        apiKey={MAPS_API_KEY}
        language="zh-TW"
        region="TW"
        libraries={['places', 'marker']}
      >
        <FoodMapWorkspace />
      </APIProvider>
    </>
  );
}
