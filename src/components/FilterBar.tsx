import { ChevronDown } from 'lucide-react';
import type {
  DistanceFilter,
  FilterState,
  OpenStatusFilter,
  PriceFilter,
  SortOption,
} from '../types/foodmap';

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  totalCount: number;
  filteredCount: number;
  isLoading: boolean;
}

export function FilterBar({
  filters,
  onChange,
  totalCount,
  filteredCount,
  isLoading,
}: FilterBarProps) {
  const selectClassName =
    'w-full appearance-none bg-white border border-[#E2D9CC] hover:border-[#CFC3B2] rounded-xl pl-3.5 pr-9 py-2.5 text-sm font-medium text-[#1F1D1A] focus:outline-none focus:border-[#E85535] focus:ring-2 focus:ring-[#E85535]/20 transition-all cursor-pointer shadow-2xs';

  return (
    <section
      aria-label="餐廳條件篩選"
      className="bg-white/80 backdrop-blur-xs border border-[#E8DFD3] rounded-2xl p-4 sm:p-5 shadow-[0_6px_22px_-12px_rgba(31,29,26,0.1)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 mb-3.5">
        <h2 className="text-sm font-bold text-[#1F1D1A]">條件篩選與排序</h2>
        <div className="text-xs text-[#6B645B] tabular-nums">
          {isLoading ? (
            <span>正在搜尋 Google 評價 4.0★ 以上店家...</span>
          ) : (
            <span>
              符合條件 <strong className="text-[#E85535] font-bold">{filteredCount}</strong> 間
              {totalCount > 0 ? `（方圓 10 公里內共找到 ${totalCount} 間 4.0★+ 店家）` : ' · 皆為 4.0★ 以上'}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 選單一：距離範圍 */}
        <div>
          <label
            htmlFor="filter-distance"
            className="block text-xs font-semibold text-[#5C554D] mb-1.5"
          >
            距離範圍
          </label>
          <div className="relative">
            <select
              id="filter-distance"
              value={filters.maxDistanceKm}
              onChange={(e) =>
                onChange({
                  ...filters,
                  maxDistanceKm: Number(e.target.value) as DistanceFilter,
                })
              }
              className={selectClassName}
            >
              <option value={1}>1 公里內</option>
              <option value={3}>3 公里內</option>
              <option value={5}>5 公里內</option>
              <option value={10}>10 公里內</option>
            </select>
            <ChevronDown className="pointer-events-none w-4 h-4 text-[#7A7268] absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* 選單二：營業狀態 */}
        <div>
          <label
            htmlFor="filter-hours"
            className="block text-xs font-semibold text-[#5C554D] mb-1.5"
          >
            營業狀態
          </label>
          <div className="relative">
            <select
              id="filter-hours"
              value={filters.openStatus}
              onChange={(e) =>
                onChange({
                  ...filters,
                  openStatus: e.target.value as OpenStatusFilter,
                })
              }
              className={selectClassName}
            >
              <option value="all">不限</option>
              <option value="open_now">目前營業中</option>
              <option value="late_night">營業至深夜（22:00後）</option>
              <option value="24h">24 小時營業</option>
            </select>
            <ChevronDown className="pointer-events-none w-4 h-4 text-[#7A7268] absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* 選單三：價格區間 */}
        <div>
          <label
            htmlFor="filter-price"
            className="block text-xs font-semibold text-[#5C554D] mb-1.5"
          >
            價格區間
          </label>
          <div className="relative">
            <select
              id="filter-price"
              value={filters.priceLevel}
              onChange={(e) =>
                onChange({
                  ...filters,
                  priceLevel: e.target.value as PriceFilter,
                })
              }
              className={selectClassName}
            >
              <option value="all">不限</option>
              <option value="1">$ 平價（$200以內）</option>
              <option value="2">$$ 中等（$200-$500）</option>
              <option value="3">$$$ 精緻（$500以上）</option>
            </select>
            <ChevronDown className="pointer-events-none w-4 h-4 text-[#7A7268] absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* 選單四：排序方式 */}
        <div>
          <label
            htmlFor="filter-sort"
            className="block text-xs font-semibold text-[#5C554D] mb-1.5"
          >
            排序方式
          </label>
          <div className="relative">
            <select
              id="filter-sort"
              value={filters.sortBy}
              onChange={(e) =>
                onChange({
                  ...filters,
                  sortBy: e.target.value as SortOption,
                })
              }
              className={selectClassName}
            >
              <option value="recommended">綜合推薦</option>
              <option value="distance">距離最近</option>
              <option value="rating">評分最高</option>
              <option value="reviews">評論數最多</option>
            </select>
            <ChevronDown className="pointer-events-none w-4 h-4 text-[#7A7268] absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </div>
    </section>
  );
}
