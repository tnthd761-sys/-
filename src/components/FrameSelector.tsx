import React, { useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { FramePreset } from '../types/photobooth';

type FrameFilter = 'all' | 'winter' | 'chiikawa';

interface FrameSelectorProps {
  frames: FramePreset[];
  selectedFrameId: string;
  onSelectFrame: (id: string) => void;
  onAddCustomFrame: (file: File) => void;
  onRemoveCustomFrame: (id: string) => void;
}

export const FrameSelector: React.FC<FrameSelectorProps> = ({
  frames,
  selectedFrameId,
  onSelectFrame,
  onAddCustomFrame,
  onRemoveCustomFrame,
}) => {
  const [filter, setFilter] = useState<FrameFilter>('all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleFrames = useMemo(() => {
    if (filter === 'all') return frames;
    return frames.filter(
      (f) => f.category === filter || (filter === 'winter' && f.isCustom)
    );
  }, [frames, filter]);

  const winterCount = useMemo(
    () => frames.filter((f) => f.category === 'winter').length,
    [frames]
  );
  const chiikawaCount = useMemo(
    () => frames.filter((f) => f.category === 'chiikawa').length,
    [frames]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAddCustomFrame(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex items-center gap-1 rounded-xl bg-[#f1f6ea] p-0.5"
          role="tablist"
          aria-label="프레임 주제 분류"
        >
          {[
            { id: 'all' as const, label: `전체 ${frames.length}` },
            { id: 'winter' as const, label: `겨울방학 ${winterCount}` },
            { id: 'chiikawa' as const, label: `먼작귀 ${chiikawaCount}` },
          ].map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[30px] rounded-lg px-2.5 py-1 text-[12.5px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-white text-[#2c3527] shadow-[0_1px_4px_rgba(44,53,39,0.08)]'
                    : 'text-[#617056] hover:text-[#2c3527]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            aria-label="새 프레임 이미지 추가"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[34px] items-center gap-1 rounded-xl border border-dashed border-[#b6cda0] bg-white/80 px-2.5 py-1 text-[12.5px] font-medium text-[#4d6e40] transition-colors hover:border-[#5ba34f] hover:bg-[#eff6e8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5ba34f]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>프레임 추가</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="프레임 선택">
        {visibleFrames.map((frame) => {
          const isSelected = frame.id === selectedFrameId;
          return (
            <div key={frame.id} className="relative flex items-center">
              <button
                type="button"
                onClick={() => onSelectFrame(frame.id)}
                style={
                  isSelected
                    ? {
                        backgroundColor: frame.accentSoftHex,
                        borderColor: frame.accentHex,
                        color: '#263022',
                      }
                    : undefined
                }
                className={`flex min-h-[40px] items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 font-display text-[15.5px] leading-none transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5ba34f] ${
                  isSelected
                    ? 'shadow-[0_3px_0_rgba(44,53,39,0.08)]'
                    : 'border-[#e1ebd4] bg-white text-[#4c5744] hover:border-[#c3d6ae] hover:bg-[#fbfdf7]'
                } ${frame.isCustom ? 'pr-7' : ''}`}
              >
                <span aria-hidden="true" className="text-[15px]">
                  {frame.emoji}
                </span>
                <span>{frame.label}</span>
              </button>
              {frame.isCustom && (
                <button
                  type="button"
                  onClick={() => onRemoveCustomFrame(frame.id)}
                  title="추가한 프레임 삭제"
                  aria-label={`${frame.label} 프레임 삭제`}
                  className="absolute right-1 flex h-5 w-5 items-center justify-center rounded-full text-[#7a8472] transition-colors hover:bg-black/10 hover:text-[#b43c3c]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
