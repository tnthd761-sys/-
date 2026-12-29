import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { CapturedPhoto } from '../types/photobooth';

interface PhotoTrayProps {
  photos: CapturedPhoto[];
  selectedPhotoIds: string[];
  targetShotCount: number;
  slotAspectRatio: number;
  onToggleSelect: (photoId: string) => void;
  onRemovePhoto: (photoId: string) => void;
  onRetakeAt: (index: number) => void;
  isShooting: boolean;
}

export const PhotoTray: React.FC<PhotoTrayProps> = ({
  photos,
  selectedPhotoIds,
  targetShotCount,
  slotAspectRatio,
  onToggleSelect,
  onRemovePhoto,
  onRetakeAt,
  isShooting,
}) => {
  const placeholderCount = Math.max(targetShotCount, photos.length);

  return (
    <section className="space-y-2.5 border-t border-[#e4ecd9] pt-4" aria-label="찍은 사진 고르기">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[19px] text-[#2c3527]">
          찍은 사진 고르기
        </h2>
        <p className="text-[13.5px] text-[#5e6a55] tabular-nums">
          사진을 눌러 1~4번 순서대로 골라요 ({selectedPhotoIds.length}/4장 선택)
        </p>
      </div>

      <div
        className={`grid gap-2.5 ${
          placeholderCount >= 6
            ? 'grid-cols-3 sm:grid-cols-6'
            : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        {Array.from({ length: placeholderCount }).map((_, idx) => {
          const photo = photos[idx];
          if (!photo) {
            return (
              <div
                key={`empty-${idx}`}
                style={{ aspectRatio: `${slotAspectRatio}` }}
                className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#cfdcb9] bg-[#f8fbf3] text-[#8d9a81]"
              >
                <span className="font-display text-[20px] leading-none tabular-nums">
                  {idx + 1}
                </span>
              </div>
            );
          }

          const orderIdx = selectedPhotoIds.indexOf(photo.id);
          const isSelected = orderIdx !== -1;

          return (
            <div
              key={photo.id}
              className="group relative"
              style={{ aspectRatio: `${slotAspectRatio}` }}
            >
              <button
                type="button"
                onClick={() => onToggleSelect(photo.id)}
                className={`relative h-full w-full overflow-hidden rounded-2xl border-[3px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5ba34f] ${
                  isSelected
                    ? 'border-[#5ba34f] shadow-[0_4px_12px_rgba(91,163,79,0.28)]'
                    : 'border-transparent bg-[#edf2e4] opacity-80 hover:opacity-100 hover:border-[#bdd1a7]'
                }`}
                aria-pressed={isSelected}
                aria-label={
                  isSelected
                    ? `${orderIdx + 1}번으로 선택됨, 누르면 해제`
                    : `${idx + 1}번째 사진 선택하기`
                }
              >
                <img
                  src={photo.dataUrl}
                  alt={`촬영 사진 ${idx + 1}`}
                  className="h-full w-full object-cover"
                />

                {isSelected && (
                  <span className="absolute top-1.5 left-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#5ba34f] font-display text-[15px] leading-none text-white shadow-sm tabular-nums">
                    {orderIdx + 1}
                  </span>
                )}
              </button>

              {!isShooting && (
                <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() => onRetakeAt(idx)}
                    title="이 사진만 다시 찍기"
                    aria-label={`${idx + 1}번째 사진 다시 찍기`}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-[#5ba34f]"
                  >
                    <RefreshCw className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemovePhoto(photo.id)}
                    title="사진 삭제"
                    aria-label={`${idx + 1}번째 사진 삭제`}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-[#cc4b4b]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
