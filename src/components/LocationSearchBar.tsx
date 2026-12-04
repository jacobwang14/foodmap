import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin, Search } from 'lucide-react';
import { useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import { QUICK_DISTRICTS, type SearchCenter } from '../types/foodmap';
import { isMapsQuotaError } from '../utils/geo';

interface LocationSearchBarProps {
  center: SearchCenter;
  onCenterChange: (nextCenter: SearchCenter) => void;
}

export function LocationSearchBar({
  center,
  onCenterChange,
}: LocationSearchBarProps) {
  const placesLib = useMapsLibrary('places');

  const [inputValue, setInputValue] = useState(center.label);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isResolvingText, setIsResolvingText] = useState(false);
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

  const shouldQueryAutocomplete =
    isDropdownOpen &&
    inputValue.trim().length >= 2 &&
    inputValue.trim() !== center.label;

  const { suggestions, isLoading: isSuggesting, resetSession } =
    useAutocompleteSuggestions(inputValue, shouldQueryAutocomplete);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      setIsResolvingText(true);
      setIsDropdownOpen(false);
      setStatusMessage(null);

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        if (place.location) {
          const lat =
            typeof place.location.lat === 'function'
              ? place.location.lat()
              : Number(place.location.lat);
          const lng =
            typeof place.location.lng === 'function'
              ? place.location.lng()
              : Number(place.location.lng);
          const label =
            place.displayName ||
            suggestion.placePrediction.mainText?.text ||
            inputValue.trim();

          onCenterChange({
            lat,
            lng,
            label,
            isCurrentLocation: false,
          });
          setInputValue(label);
        }
        resetSession();
      } catch (err) {
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setStatusMessage({
            type: 'error',
            text: 'Google Maps API 配額已達上限，請稍後再試。',
          });
        } else {
          setStatusMessage({
            type: 'error',
            text: '無法取得該地點座標，請重新選擇或輸入其他台灣地區。',
          });
        }
        console.error('Place fetchFields failed:', err);
      } finally {
        setIsResolvingText(false);
      }
    },
    [inputValue, onCenterChange, resetSession]
  );

  const handleManualSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const query = inputValue.trim();
      if (!query) return;

      // Match quick district shortcut immediately without spending API calls
      const preset = QUICK_DISTRICTS.find(
        (d) => d.label === query || query.includes(d.label)
      );
      if (preset && preset.label === query) {
        setIsDropdownOpen(false);
        setStatusMessage(null);
        onCenterChange(preset);
        return;
      }

      if (!placesLib) {
        setStatusMessage({
          type: 'error',
          text: '地圖服務載入中，請稍候片刻再搜尋。',
        });
        return;
      }

      setIsResolvingText(true);
      setIsDropdownOpen(false);
      setStatusMessage(null);

      try {
        const { Place } = placesLib;
        const { places } = await Place.searchByText({
          textQuery: query.includes('台灣') ? query : `台灣 ${query}`,
          fields: ['displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
          language: 'zh-TW',
          region: 'TW',
          internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
        });

        const top = places?.[0];
        if (top?.location) {
          const lat =
            typeof top.location.lat === 'function'
              ? top.location.lat()
              : Number(top.location.lat);
          const lng =
            typeof top.location.lng === 'function'
              ? top.location.lng()
              : Number(top.location.lng);
          const label = top.displayName || query;

          onCenterChange({
            lat,
            lng,
            label,
            isCurrentLocation: false,
          });
          setInputValue(label);
        } else {
          setStatusMessage({
            type: 'error',
            text: `找不到「${query}」的位置，請嘗試輸入行政區或地標名稱（例如：台北信義區、台中逢甲）。`,
          });
        }
      } catch (err) {
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setStatusMessage({
            type: 'error',
            text: 'Google Maps API 配額已達上限，請稍後再試。',
          });
        } else {
          setStatusMessage({
            type: 'error',
            text: '地點定位失敗，請確認網路連線或稍後再試。',
          });
        }
        console.error('Manual location search failed:', err);
      } finally {
        setIsResolvingText(false);
      }
    },
    [inputValue, onCenterChange, placesLib]
  );

  return (
    <div className="space-y-3" ref={containerRef}>
      {/* Full-Width Direct Location Search Box with Places Autocomplete */}
      <form onSubmit={handleManualSubmit} className="relative w-full">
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
            placeholder="輸入地點、商圈或區域，例如：台北市、信義區、逢甲夜市..."
            aria-label="搜尋地點或區域"
            className="w-full py-3 px-2.5 text-sm text-[#1F1D1A] placeholder:text-[#9E958A] bg-transparent focus:outline-none"
          />
          <button
            type="submit"
            disabled={isResolvingText || !inputValue.trim()}
            className="mr-1.5 px-4 py-2 rounded-lg bg-[#E85535] hover:bg-[#D14324] active:scale-[0.99] text-white text-xs sm:text-sm font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 shadow-[0_4px_12px_-4px_rgba(232,85,53,0.55)]"
          >
            {isResolvingText ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>搜尋地點</span>
          </button>
        </div>

        {/* Autocomplete Dropdown */}
        {isDropdownOpen && (suggestions.length > 0 || isSuggesting) && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-[#E6DDD0] rounded-xl shadow-[0_16px_36px_-12px_rgba(31,29,26,0.2)] overflow-hidden">
            {isSuggesting && suggestions.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[#6B645B] flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E85535]" />
                <span>正在搜尋台灣地點建議...</span>
              </div>
            ) : (
              <ul className="divide-y divide-[#F3EDE3] max-h-60 overflow-y-auto">
                {suggestions.map((item) => {
                  const pred = item.placePrediction;
                  if (!pred) return null;
                  return (
                    <li key={pred.placeId || pred.text.text}>
                      <button
                        type="button"
                        onClick={() => void handleSelectSuggestion(item)}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#FAF5EE] transition-colors flex items-start gap-2.5 cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 text-[#E85535] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#1F1D1A] truncate">
                            {pred.mainText?.text || pred.text.text}
                          </div>
                          {pred.secondaryText?.text && (
                            <div className="text-xs text-[#7A7268] truncate">
                              {pred.secondaryText.text}
                            </div>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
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
              onClick={() => {
                setStatusMessage(null);
                setIsDropdownOpen(false);
                onCenterChange(district);
              }}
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
