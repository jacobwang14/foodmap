import { useState } from 'react';
import { Clock, ExternalLink, MapPin, Navigation, Star, UtensilsCrossed } from 'lucide-react';
import { FOOD_CATEGORIES, type RestaurantPlace } from '../types/foodmap';
import { buildGoogleMapsUrl, formatDistance } from '../utils/geo';

interface RestaurantCardProps {
  place: RestaurantPlace;
  isSelected: boolean;
  isLotteryHighlight: boolean;
  onFocusOnMap: (placeId: string) => void;
}

export function RestaurantCard({
  place,
  isSelected,
  isLotteryHighlight,
  onFocusOnMap,
}: RestaurantCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const category = FOOD_CATEGORIES.find((c) => c.id === place.categoryId);

  const openStatusText = place.isOpen24Hours
    ? '24小時營業'
    : place.isOpenNow === true
      ? '營業中'
      : place.isOpenNow === false
        ? '休息中'
        : '營業時間依現場';

  const openStatusClass =
    place.isOpen24Hours || place.isOpenNow === true
      ? 'text-[#147A50] font-semibold'
      : place.isOpenNow === false
        ? 'text-[#78716C] font-medium'
        : 'text-[#6B645B]';

  const mapsUrl = buildGoogleMapsUrl(place);

  return (
    <article
      className={`group flex flex-col bg-white rounded-2xl overflow-hidden border transition-all duration-150 ${
        isLotteryHighlight
          ? 'border-[#E85535] ring-2 ring-[#E85535] shadow-[0_16px_34px_-12px_rgba(232,85,53,0.45)] -translate-y-1'
          : isSelected
            ? 'border-[#E85535] shadow-[0_14px_30px_-14px_rgba(232,85,53,0.3)]'
            : 'border-[#EBE4DA] hover:border-[#D9CBB9] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-16px_rgba(31,29,26,0.16)]'
      }`}
    >
      {/* Photo area with resilient fallback & Google author attribution */}
      <div className="relative h-44 w-full bg-[#F3ECE1] overflow-hidden shrink-0">
        {place.photoUrl && !imgFailed ? (
          <>
            <img
              src={place.photoUrl}
              alt={`${place.name} 餐廳實景`}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            {place.photoAttributions.length > 0 && (
              <div className="absolute bottom-1.5 right-2 bg-black/55 backdrop-blur-xs text-[10px] text-white/90 px-2 py-0.5 rounded">
                照片：{place.photoAttributions[0].displayName}
              </div>
            )}
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F7EFE4] to-[#EDE2D3] text-[#8D7F70] px-4 text-center">
            <UtensilsCrossed className="w-7 h-7 mb-2 text-[#C96446]/70" />
            <span className="text-xs font-medium line-clamp-1">
              {category?.label ?? '精選美食'} · {place.name}
            </span>
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-5">
        {/* Clean unboxed metadata kicker (Zero-Pill Discipline) */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#6B645B] tabular-nums">
          <span className="inline-flex items-center gap-1 font-bold text-[#1F1D1A]">
            <Star className="w-3.5 h-3.5 fill-[#E59312] text-[#E59312]" />
            <span>{place.rating.toFixed(1)}</span>
          </span>
          <span className="text-[#8A8177]">
            ({place.userRatingCount.toLocaleString()} 則)
          </span>
          <span aria-hidden="true" className="text-[#C8BEB0]">·</span>
          <span>{formatDistance(place.distanceKm)}</span>
          <span aria-hidden="true" className="text-[#C8BEB0]">·</span>
          <span>{place.priceLabel}</span>
          <span aria-hidden="true" className="text-[#C8BEB0]">·</span>
          <span className={openStatusClass}>{openStatusText}</span>
        </div>

        {/* Restaurant Name */}
        <h3 className="mt-2 text-[17px] font-bold text-[#1F1D1A] leading-snug line-clamp-1 group-hover:text-[#D14324] transition-colors">
          {place.name}
        </h3>

        {/* Address & Hours */}
        <div className="mt-2 space-y-1 text-xs text-[#6B645B]">
          <p className="flex items-start gap-1.5 leading-relaxed">
            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9A9084]" />
            <span className="line-clamp-2">{place.address}</span>
          </p>
          {place.todayHoursText && (
            <p className="flex items-start gap-1.5 leading-relaxed">
              <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#9A9084]" />
              <span className="line-clamp-1">{place.todayHoursText}</span>
            </p>
          )}
        </div>

        {/* Provider Attributions if returned by Places API */}
        {place.placeAttributions.length > 0 && (
          <div className="mt-2 text-[11px] text-[#8C8378]">
            資料來源：
            {place.placeAttributions.map((attr, idx) => (
              <span key={`${attr.provider}-${idx}`}>
                {idx > 0 ? '、' : ''}
                {attr.providerURI ? (
                  <a
                    href={attr.providerURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-[#1F1D1A]"
                  >
                    {attr.provider}
                  </a>
                ) : (
                  attr.provider
                )}
              </span>
            ))}
          </div>
        )}

        {/* Action Row */}
        <div className="mt-auto pt-4 flex items-center gap-2.5 border-t border-[#F2ECE2]">
          <button
            type="button"
            onClick={() => onFocusOnMap(place.id)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F7F2EA] hover:bg-[#EFE6D8] text-[#2C2824] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5 text-[#E85535]" />
            <span>在地圖查看</span>
          </button>

          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-[1.35] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#1F1D1A] hover:bg-[#E85535] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <span>前往 Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
