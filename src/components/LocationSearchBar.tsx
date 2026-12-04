import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { TAIWAN_LOCATIONS, type TaiwanLocationPreset } from '../data/taiwanLocations';
import { QUICK_DISTRICTS, type SearchCenter } from '../types/foodmap';

interface LocationSearchBarProps {
  center: SearchCenter;
  onCenterChange: (nextCenter: SearchCenter) => void;
}

export function LocationSearchBar({
  center,
  onCenterChange,
}: LocationSearchBarProps) {
  const [inputValue, setInputValue] = useState(center.label);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Sync input when center changes externally (e.g. quick district click)
  useEffect(() => {
    setInputValue(center.label);
  }, [center.label]);

  // Close dropdown on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Instant local Taiwan location matching
  const matchedLocations = useMemo(() => {
    const q = inputValue.trim().toLowerCase();
    if (!q) {
      return TAIWAN_LOCATIONS.slice(0, 6);
    }
    return TAIWAN_LOCATIONS.filter((loc) => {
      if (loc.label.toLowerCase().includes(q)) return true;
      if (loc.regionHint?.toLowerCase().includes(q)) return true;
      return loc.keywords.some((kw) => kw.toLowerCase().includes(q) || q.includes(kw.toLowerCase()));
    }).slice(0, 6);
  }, [inputValue]);

  const selectPreset = useCallback(
    (loc: TaiwanLocationPreset | SearchCenter) => {
      setIsDropdownOpen(false);
      setStatusMessage(null);
      setInputValue(loc.label);
      onCenterChange({
        lat: loc.lat,
        lng: loc.lng,
        label: loc.label,
        regionHint: loc.regionHint,
      });
    },
    [onCenterChange]
  );

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const query = inputValue.trim();
      if (!query) return;

      setIsDropdownOpen(false);
      setStatusMessage(null);

      // 1. Check instant local Taiwan presets first
      const qLower = query.toLowerCase();
      const exactOrTopLocal = TAIWAN_LOCATIONS.find(
        (loc) =>
          loc.label.toLowerCase() === qLower ||
          loc.keywords.some((kw) => kw.toLowerCase() === qLower)
      );

      if (exactOrTopLocal) {
        selectPreset(exactOrTopLocal);
        return;
      }

      const partialLocal = TAIWAN_LOCATIONS.find(
        (loc) =>
          loc.label.toLowerCase().includes(qLower) ||
          loc.keywords.some((kw) => kw.toLowerCase().includes(qLower) || qLower.includes(kw.toLowerCase()))
      );

      // 2. Try free OpenStreetMap Nominatim geocoding for specific street/landmark names
      setIsSearchingRemote(true);
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 5000);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&countrycodes=tw&accept-language=zh-TW&limit=1&q=${encodeURIComponent(
            query
          )}`,
          {
            signal: controller.signal,
            headers: {
              Accept: 'application/json',
            },
          }
        );
        window.clearTimeout(timeoutId);

        if (res.ok) {
          const data = (await res.json()) as Array<{
            lat: string;
            lon: string;
            display_name?: string;
          }>;
          if (data.length > 0) {
            const first = data[0];
            const lat = Number(first.lat);
            const lng = Number(first.lon);
            if (Number.isFinite(lat) && Number.isFinite(lng)) {
              onCenterChange({
                lat,
                lng,
                label: query,
                regionHint: first.display_name?.split(',').slice(0, 2).join('・'),
              });
              setIsSearchingRemote(false);
              return;
            }
          }
        }
      } catch {
        // Fall through cleanly to local partial match or helpful message
      } finally {
        setIsSearchingRemote(false);
      }

      if (partialLocal) {
        selectPreset(partialLocal);
        return;
      }

      setStatusMessage({
        type: 'error',
        text: `找不到「${query}」的座標，請嘗試輸入台灣縣市或熱門商圈（例如：台北市、西門町、板橋、台中市、台南市、高雄市）。`,
      });
    },
    [inputValue, onCenterChange, selectPreset]
  );

  return (
    <div className="space-y-3" ref={containerRef}>
      {/* Full-Width Direct Location Search Box (100% Free, Zero API Key) */}
      <form onSubmit={handleSubmit} className="relative w-full">
        <div className="flex items-center bg-white border border-[#E2D9CC] rounded-xl focus-within:border-[#E85535] focus-within:ring-2 focus-within:ring-[#E85535]/20 transition-all shadow-xs">
          <MapPin className="w-4 h-4 text-[#E85535] ml-3.5 shrink-0" />
          <input
            type="text"
            value={inputValue}
            onFocus={() => setIsDropdownOpen(true)}
            onChange={(e) => {
              setInputValue(e.target.value);
              setIsDropdownOpen(true);
            }}
            placeholder="輸入台灣地點、商圈或區域（例如：台北市、西門町、台中市）"
            aria-label="搜尋地點或區域"
            className="w-full py-3 px-2.5 text-sm text-[#1F1D1A] placeholder:text-[#9E958A] bg-transparent focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSearchingRemote || !inputValue.trim()}
            className="mr-1.5 px-4 py-2 rounded-lg bg-[#E85535] hover:bg-[#D14324] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 shadow-[0_4px_12px_-4px_rgba(232,85,53,0.55)]"
          >
            {isSearchingRemote ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>搜尋地點</span>
          </button>
        </div>

        {/* Instant Local Autocomplete Dropdown */}
        {isDropdownOpen && matchedLocations.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-[500] bg-white border border-[#E6DDD0] rounded-xl shadow-[0_16px_36px_-12px_rgba(31,29,26,0.2)] overflow-hidden">
            <ul className="divide-y divide-[#F3EDE3] max-h-60 overflow-y-auto">
              {matchedLocations.map((loc) => (
                <li key={loc.label}>
                  <button
                    type="button"
                    onClick={() => selectPreset(loc)}
                    className="w-full text-left px-4 py-2.5 hover:bg-[#FAF5EE] transition-colors flex items-start gap-2.5 cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 text-[#E85535] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1F1D1A] truncate">
                        {loc.label}
                      </div>
                      {loc.regionHint && (
                        <div className="text-xs text-[#7A7268] truncate">
                          {loc.regionHint}
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>

      {/* Quick Region Presets */}
      <div className="flex items-center flex-wrap gap-x-2 gap-y-1.5 text-xs">
        <span className="text-[#7A7268] font-medium">熱門區域：</span>
        {QUICK_DISTRICTS.map((district) => {
          const isActive = center.label === district.label;
          return (
            <button
              key={district.label}
              type="button"
              onClick={() => selectPreset(district)}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#FFF1EC] text-[#C83B1D] font-semibold'
                  : 'text-[#5C554D] hover:bg-[#EFE8DC] hover:text-[#1F1D1A]'
              }`}
            >
              {district.label}
            </button>
          );
        })}
      </div>

      {/* Feedback / Status Message */}
      {statusMessage && (
        <p
          role={statusMessage.type === 'error' ? 'alert' : 'status'}
          className={`text-xs leading-relaxed ${
            statusMessage.type === 'error'
              ? 'text-[#B9381F] font-medium'
              : 'text-[#147A50]'
          }`}
        >
          {statusMessage.text}
        </p>
      )}
    </div>
  );
}
