import { FOOD_CATEGORIES, type FoodCategoryId } from '../types/foodmap';

interface CategoryGridProps {
  selectedCategoryId: FoodCategoryId | null;
  rouletteCategoryId: FoodCategoryId | null;
  isSpinningCategory: boolean;
  categoryCounts?: Partial<Record<FoodCategoryId, number>>;
  onSelectCategory: (id: FoodCategoryId) => void;
  onSpinRandomCategory: () => void;
}

export function CategoryGrid({
  selectedCategoryId,
  rouletteCategoryId,
  isSpinningCategory,
  categoryCounts,
  onSelectCategory,
  onSpinRandomCategory,
}: CategoryGridProps) {
  return (
    <section id="categories-section" aria-labelledby="categories-heading" className="scroll-mt-20">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-4">
        <div>
          <h2
            id="categories-heading"
            className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F1D1A]"
          >
            今天想吃哪一類？
          </h2>
          <p className="text-sm text-[#6B645B] mt-1">
            點選喜愛的料理分類，或直接交給命運隨機決定
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {FOOD_CATEGORIES.map((category) => {
          const isSelected = selectedCategoryId === category.id;
          const isRouletteActive = rouletteCategoryId === category.id;
          const count = categoryCounts?.[category.id];

          return (
            <button
              key={category.id}
              type="button"
              disabled={isSpinningCategory}
              onClick={() => onSelectCategory(category.id)}
              aria-pressed={isSelected}
              className={`group relative flex flex-col items-center justify-center gap-1.5 px-3 py-4 rounded-2xl border text-center transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E85535] ${
                isRouletteActive
                  ? 'bg-[#FFF0EA] border-[#E85535] ring-2 ring-[#E85535] scale-[1.03] shadow-[0_10px_24px_-8px_rgba(232,85,53,0.45)]'
                  : isSelected
                    ? 'bg-[#FFF4EE] border-[#E85535] shadow-[0_8px_20px_-10px_rgba(232,85,53,0.35)]'
                    : 'bg-white border-[#EAE2D6] hover:border-[#D9A798] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-12px_rgba(31,29,26,0.16)]'
              }`}
            >
              <span
                aria-hidden="true"
                className="text-2xl sm:text-[26px] leading-none transition-transform duration-150 group-hover:scale-110"
              >
                {category.emoji}
              </span>
              <span
                className={`text-sm font-semibold leading-snug ${
                  isSelected || isRouletteActive
                    ? 'text-[#C83B1D]'
                    : 'text-[#2C2824]'
                }`}
              >
                {category.label}
              </span>
              {typeof count === 'number' && (
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    isSelected || isRouletteActive
                      ? 'text-[#C83B1D]/85'
                      : 'text-[#7A7268]'
                  }`}
                >
                  {count} 間
                </span>
              )}
            </button>
          );
        })}

        {/* 11th Standout Special Button: 🎲 我吃什麼都行！ */}
        <button
          type="button"
          disabled={isSpinningCategory}
          onClick={onSpinRandomCategory}
          className="col-span-2 group relative flex flex-col sm:flex-row items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-gradient-to-br from-[#EE603D] to-[#D64022] hover:from-[#F26A48] hover:to-[#C6371A] active:scale-[0.99] text-white shadow-[0_14px_28px_-10px_rgba(214,64,34,0.6)] hover:shadow-[0_18px_32px_-10px_rgba(214,64,34,0.72)] transition-all duration-150 cursor-pointer disabled:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E85535]"
        >
          <span
            aria-hidden="true"
            className={`text-2xl sm:text-3xl leading-none ${
              isSpinningCategory ? 'animate-bounce' : 'group-hover:rotate-12 transition-transform'
            }`}
          >
            🎲
          </span>
          <div className="text-center sm:text-left">
            <div className="text-base font-bold tracking-tight whitespace-nowrap">
              {isSpinningCategory ? '命運輪盤轉動中...' : '我吃什麼都行！'}
            </div>
            <div className="text-xs text-white/90 mt-0.5 whitespace-nowrap">
              隨機抽出今日料理類別
            </div>
          </div>
        </button>
      </div>
    </section>
  );
}
