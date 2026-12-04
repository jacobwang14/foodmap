import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Star,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { FOOD_CATEGORIES, type RestaurantPlace } from '../types/foodmap';
import { buildGoogleMapsUrl, formatDistance } from '../utils/geo';

interface WinnerModalProps {
  isOpen: boolean;
  isRolling: boolean;
  rollingCandidate: RestaurantPlace | null;
  winner: RestaurantPlace | null;
  candidateCount: number;
  onClose: () => void;
  onRedraw: () => void;
}

export function WinnerModal({
  isOpen,
  isRolling,
  rollingCandidate,
  winner,
  candidateCount,
  onClose,
  onRedraw,
}: WinnerModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  // Reset image fallback state when winner changes
  useEffect(() => {
    setImgFailed(false);
  }, [winner?.id]);

  // Allow ESC key to close modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isRolling) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isRolling, onClose]);

  const activePlace = isRolling ? rollingCandidate : winner;
  const category = activePlace
    ? FOOD_CATEGORIES.find((c) => c.id === activePlace.categoryId)
    : null;

  return (
    <AnimatePresence>
      {isOpen && activePlace && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="winner-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              if (!isRolling) onClose();
            }}
            className="fixed inset-0 bg-[#1F1D1A]/60 backdrop-blur-xs"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg bg-[#FAF7F2] rounded-3xl overflow-hidden border border-[#E8DFD3] shadow-[0_28px_64px_-16px_rgba(31,29,26,0.45)]"
          >
            {/* Close Button */}
            {!isRolling && (
              <button
                type="button"
                onClick={onClose}
                aria-label="關閉抽籤視窗"
                className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1F1D1A] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {isRolling ? (
              /* Slot-Machine Rolling Phase */
              <div className="p-8 sm:p-10 text-center">
                <div className="text-3xl mb-3" aria-hidden="true">
                  🎯
                </div>
                <p className="text-sm font-semibold text-[#E85535]">
                  正在從 {candidateCount} 間 4.0★+ 精選餐廳中抽籤...
                </p>

                <div className="mt-6 bg-white border-2 border-[#E85535] rounded-2xl p-6 shadow-[0_12px_30px_-10px_rgba(232,85,53,0.28)] overflow-hidden">
                  <motion.div
                    key={activePlace.id}
                    initial={{ y: 18, opacity: 0.5 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.08 }}
                  >
                    <div className="text-xl sm:text-2xl font-extrabold text-[#1F1D1A] line-clamp-1">
                      {activePlace.name}
                    </div>
                    <div className="mt-2 flex items-center justify-center gap-2.5 text-sm text-[#6B645B] tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#D9820B]">
                        <Star className="w-4 h-4 fill-[#E59312] text-[#E59312]" />
                        {activePlace.rating.toFixed(1)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDistance(activePlace.distanceKm)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activePlace.priceLabel}</span>
                    </div>
                  </motion.div>
                </div>

                <p className="mt-5 text-xs text-[#8A8177]">
                  即將揭曉今日命定餐廳
                </p>
              </div>
            ) : (
              /* Grand Winner Reveal Phase */
              <div>
                {/* Hero Photo */}
                <div className="relative h-56 w-full bg-[#EFE7DB] overflow-hidden">
                  {activePlace.photoUrl && !imgFailed ? (
                    <>
                      <img
                        src={activePlace.photoUrl}
                        alt={`${activePlace.name} 餐廳照片`}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      {activePlace.photoAttributions.length > 0 && (
                        <div className="absolute top-3.5 left-4 bg-black/50 backdrop-blur-xs text-[10px] text-white/90 px-2 py-0.5 rounded">
                          照片：{activePlace.photoAttributions[0].displayName}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F4E6D6] to-[#E9D5C2] text-[#7A6A5B]">
                      <UtensilsCrossed className="w-10 h-10 mb-2 text-[#E85535]/75" />
                      <span className="text-sm font-semibold">
                        {category?.emoji} {category?.label}
                      </span>
                    </div>
                  )}

                  {/* Overlay Title */}
                  <div className="absolute bottom-4 left-6 right-6">
                    <p
                      className={`text-xs font-semibold tracking-wide ${
                        activePlace.photoUrl && !imgFailed
                          ? 'text-[#FFD5C8]'
                          : 'text-[#C83B1D]'
                      }`}
                    >
                      🎉 今天就決定吃這間！
                    </p>
                    <h3
                      id="winner-modal-title"
                      className={`mt-1 text-2xl font-extrabold leading-tight ${
                        activePlace.photoUrl && !imgFailed
                          ? 'text-white'
                          : 'text-[#1F1D1A]'
                      }`}
                    >
                      {activePlace.name}
                    </h3>
                  </div>
                </div>

                {/* Winner Details */}
                <div className="p-6 space-y-4">
                  {/* Metadata Line */}
                  <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-sm text-[#5C554D] tabular-nums">
                    <span className="inline-flex items-center gap-1 font-bold text-[#1F1D1A]">
                      <Star className="w-4 h-4 fill-[#E59312] text-[#E59312]" />
                      {activePlace.rating.toFixed(1)}
                    </span>
                    <span className="text-[#8A8177]">
                      ({activePlace.userRatingCount.toLocaleString()} 則評論)
                    </span>
                    <span aria-hidden="true" className="text-[#C8BEB0]">·</span>
                    <span>{formatDistance(activePlace.distanceKm)}</span>
                    <span aria-hidden="true" className="text-[#C8BEB0]">·</span>
                    <span>{activePlace.priceLabel}</span>
                    <span aria-hidden="true" className="text-[#C8BEB0]">·</span>
                    <span
                      className={
                        activePlace.isOpen24Hours || activePlace.isOpenNow === true
                          ? 'text-[#147A50] font-semibold'
                          : activePlace.isOpenNow === false
                            ? 'text-[#78716C]'
                            : 'text-[#6B645B]'
                      }
                    >
                      {activePlace.isOpen24Hours
                        ? '24小時營業'
                        : activePlace.isOpenNow === true
                          ? '目前營業中'
                          : activePlace.isOpenNow === false
                            ? '目前休息中'
                            : '營業時間依現場'}
                    </span>
                  </div>

                  {/* Address & Opening Hours */}
                  <div className="bg-white rounded-2xl border border-[#EBE4DA] p-4 space-y-2 text-sm text-[#4F4942]">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#E85535] mt-0.5 shrink-0" />
                      <span>{activePlace.address}</span>
                    </div>
                    {activePlace.todayHoursText && (
                      <div className="flex items-start gap-2 text-xs text-[#6B645B]">
                        <Clock className="w-4 h-4 text-[#8C8378] mt-0.5 shrink-0" />
                        <span>{activePlace.todayHoursText}</span>
                      </div>
                    )}
                  </div>

                  {/* Primary Navigation CTA & Redraw CTA */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-1">
                    <a
                      href={buildGoogleMapsUrl(activePlace)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#E85535] hover:bg-[#D14324] text-white font-bold text-sm shadow-[0_10px_24px_-8px_rgba(232,85,53,0.6)] transition-all whitespace-nowrap"
                    >
                      <span>在 Google Maps 中開啟 / 導航</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={onRedraw}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-[#F3ECE1] border border-[#E2D9CC] text-[#1F1D1A] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-4 h-4 text-[#E85535]" />
                      <span>不滿意，再抽一次</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
