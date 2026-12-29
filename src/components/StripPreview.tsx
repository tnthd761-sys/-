import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, RotateCcw } from 'lucide-react';
import type { ProcessedFrame } from '../types/photobooth';
import { composePhotoStrip } from '../utils/stripCompositor';

interface StripPreviewProps {
  processedFrame: ProcessedFrame | null;
  selectedPhotoUrls: Array<string | null>;
  memoText: string;
  onMemoTextChange: (value: string) => void;
  dateText: string;
  onDateTextChange: (value: string) => void;
  onResetDate: () => void;
  onDownloadPng: () => void;
  isDownloading: boolean;
  frameLabel: string;
}

export const StripPreview: React.FC<StripPreviewProps> = ({
  processedFrame,
  selectedPhotoUrls,
  memoText,
  onMemoTextChange,
  dateText,
  onDateTextChange,
  onResetDate,
  onDownloadPng,
  isDownloading,
  frameLabel,
}) => {
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [isComposing, setIsComposing] = useState(false);

  const selectedCount = selectedPhotoUrls.filter(Boolean).length;

  // Footer height percentage matching composePhotoStrip's exact geometry
  const footerHeightPercent = useMemo(() => {
    if (!processedFrame) return 8;
    const frameAspect = processedFrame.height / processedFrame.width;
    const footerRatio = 0.255;
    return (footerRatio / (frameAspect + footerRatio)) * 100;
  }, [processedFrame]);

  useEffect(() => {
    if (!processedFrame) return;
    let cancelled = false;
    setIsComposing(true);

    composePhotoStrip({
      frame: processedFrame,
      photos: selectedPhotoUrls,
      memoText,
      dateText,
      includeFooterText: false,
      outputWidth: 520,
    })
      .then((canvas) => {
        if (!cancelled) {
          setPreviewDataUrl(canvas.toDataURL('image/png'));
          setIsComposing(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsComposing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [processedFrame, selectedPhotoUrls, memoText, dateText]);

  return (
    <aside
      className="flex h-full flex-col justify-between gap-4 rounded-[28px] border border-[#e1ebd4] bg-white p-5 shadow-[0_10px_28px_-16px_rgba(44,53,39,0.16)]"
      aria-label="인생네컷 미리보기 및 저장"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-[20px] text-[#2c3527]">
          완성 미리보기
        </h2>
        <span className="text-[13px] text-[#64705b] tabular-nums">
          {frameLabel} · {selectedCount}/4장
        </span>
      </div>

      {/* Live 4-Cut Photo Strip with Editable Bottom Input directly inside the frame */}
      <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-[#f7faf2] px-4 py-4">
        {previewDataUrl ? (
          <div className="relative inline-block">
            <img
              src={previewDataUrl}
              alt={`${frameLabel} 인생네컷 미리보기`}
              className={`block max-h-[590px] w-auto rounded-[2px] shadow-[0_10px_24px_-8px_rgba(44,53,39,0.28)] transition-opacity duration-150 ${
                isComposing ? 'opacity-85' : 'opacity-100'
              }`}
            />

            {/* Direct Editable Input Fields fused into the Frame's Bottom Bar */}
            <div
              className="absolute inset-x-[4%] bottom-0 flex flex-col items-center justify-center gap-0.5 py-0.5"
              style={{ height: `${footerHeightPercent}%` }}
            >
              <label htmlFor="frame-bottom-memo" className="sr-only">
                프레임 하단 한 줄 문구
              </label>
              <input
                id="frame-bottom-memo"
                type="text"
                value={memoText}
                onChange={(e) => onMemoTextChange(e.target.value)}
                maxLength={24}
                placeholder="여기에 문구 입력!"
                className="w-full rounded-[4px] border border-transparent bg-transparent px-1 text-center font-display text-[12px] leading-tight text-[#2d3528] placeholder:text-[#6b7562]/75 outline-none transition-colors hover:border-[#2d3528]/25 hover:bg-white/40 focus:border-[#5ba34f] focus:bg-white/80 sm:text-[13px]"
              />
              <label htmlFor="frame-bottom-date" className="sr-only">
                프레임 하단 날짜 및 요일
              </label>
              <input
                id="frame-bottom-date"
                type="text"
                value={dateText}
                onChange={(e) => onDateTextChange(e.target.value)}
                maxLength={28}
                placeholder="날짜 입력"
                className="w-full rounded-[4px] border border-transparent bg-transparent px-1 text-center font-body text-[10px] leading-tight text-[#4a5343] placeholder:text-[#6b7562]/70 outline-none transition-colors hover:border-[#2d3528]/20 hover:bg-white/40 focus:border-[#5ba34f] focus:bg-white/80 sm:text-[10.5px]"
              />
            </div>
          </div>
        ) : (
          <div className="flex h-[420px] w-[160px] items-center justify-center rounded-xl border border-dashed border-[#cfdcb9] bg-white/70 text-center text-[13.5px] text-[#7c8871]">
            프레임을
            <br />
            준비하는 중...
          </div>
        )}

        <p className="mt-2.5 flex items-center gap-1 text-[12.5px] text-[#66735d]">
          <Pencil className="h-3 w-3 text-[#5ba34f]" />
          <span>프레임 맨 아래 칸을 눌러 글씨를 바로 고칠 수 있어요</span>
        </p>
      </div>

      {/* Quick Editor Sync + Reset Date & PNG Download */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="text-[#5a6650]">하단 문구와 날짜는 저장 이미지에 그대로 들어가요</span>
          <button
            type="button"
            onClick={onResetDate}
            className="flex items-center gap-1 text-[#4d7540] transition-colors hover:text-[#2e5222] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3 w-3" />
            <span>오늘 날짜로</span>
          </button>
        </div>

        {/* High-res PNG Download CTA */}
        <button
          type="button"
          onClick={onDownloadPng}
          disabled={!processedFrame || isDownloading}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#5ba34f] px-5 py-3 font-display text-[20px] text-white shadow-[0_4px_0_#437b39] transition-all duration-150 hover:bg-[#4e9143] active:translate-y-[2px] active:shadow-[0_2px_0_#437b39] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c3527]"
        >
          <Download className="h-5 w-5" />
          <span>
            {isDownloading ? '저장하는 중...' : '💾 인생네컷 PNG 저장하기'}
          </span>
        </button>
      </div>
    </aside>
  );
};
