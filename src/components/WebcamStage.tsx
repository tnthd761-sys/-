import React from 'react';
import { Camera, Eye, EyeOff, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import type { ProcessedFrame } from '../types/photobooth';

interface WebcamStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  isCameraActive: boolean;
  isStartingCamera: boolean;
  cameraError: string | null;
  devices: MediaDeviceInfo[];
  selectedDeviceId: string;
  onStartCamera: (deviceId?: string) => void;
  onSelectDevice: (deviceId: string) => void;
  processedFrame: ProcessedFrame | null;
  isProcessingFrame: boolean;
  /** 0..3 index of the slot currently being guided on the webcam */
  activeSlotIndex: number;
  showGuide: boolean;
  onToggleGuide: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  countdown: number | null;
  isFlashing: boolean;
  retakeTargetIndex: number | null;
  /** Freshly captured photo briefly shown right after the shutter clicks */
  lastCapturedShot: {
    dataUrl: string;
    slotIndex: number;
    label: string;
  } | null;
}

export const WebcamStage: React.FC<WebcamStageProps> = ({
  videoRef,
  isCameraActive,
  isStartingCamera,
  cameraError,
  devices,
  selectedDeviceId,
  onStartCamera,
  onSelectDevice,
  processedFrame,
  isProcessingFrame,
  activeSlotIndex,
  showGuide,
  onToggleGuide,
  soundEnabled,
  onToggleSound,
  countdown,
  isFlashing,
  retakeTargetIndex,
  lastCapturedShot,
}) => {
  const safeSlotIndex = Math.max(0, Math.min(3, activeSlotIndex));
  const currentSlot = processedFrame?.slots[safeSlotIndex] ?? null;
  const capturedSlot =
    lastCapturedShot && processedFrame
      ? processedFrame.slots[Math.max(0, Math.min(3, lastCapturedShot.slotIndex))] ?? null
      : null;
  const aspectRatio = processedFrame?.slotAspectRatio ?? 1.29;
  const poseOnLeft = currentSlot ? currentSlot.charSide === 'right' : true;

  return (
    <div className="space-y-3">
      {/* Live Camera Viewport matching the exact frame slot aspect ratio */}
      <div
        className="relative w-full overflow-hidden rounded-[26px] border-2 border-[#d9e6ca] bg-[#1f261c] shadow-[0_12px_30px_-14px_rgba(44,53,39,0.22)]"
        style={{ aspectRatio: `${aspectRatio}` }}
      >
        {/* z-0: Mirrored Live Webcam Video (explicit absolute inset-0 prevents blank GPU layer in iframes) */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 z-0 block h-full w-full -scale-x-100 object-cover ${
            isCameraActive ? 'visible' : 'invisible'
          }`}
        />

        {/* z-10: Translucent Character Guide Overlay matching the active photo slot */}
        {isCameraActive && showGuide && currentSlot?.guideDataUrl && (
          <img
            src={currentSlot.guideDataUrl}
            alt={`${safeSlotIndex + 1}번 칸 캐릭터 가이드`}
            className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none object-fill opacity-75"
          />
        )}

        {/* z-20: Gentle face-position cue on the opposite side of the character */}
        {isCameraActive && showGuide && currentSlot && countdown === null && (
          <div
            className={`pointer-events-none absolute top-[18%] z-20 flex flex-col items-center ${
              poseOnLeft ? 'left-[8%] w-[44%]' : 'right-[8%] w-[44%]'
            }`}
          >
            <div className="h-[118px] w-[96px] rounded-[50%] border-2 border-dashed border-white/70 shadow-[0_0_0_1px_rgba(0,0,0,0.2)] sm:h-[146px] sm:w-[116px]" />
            <span className="mt-2 rounded-full bg-black/55 px-2.5 py-0.5 font-display text-[13px] tracking-wide text-white whitespace-nowrap">
              {retakeTargetIndex !== null
                ? `${safeSlotIndex + 1}번 다시 찍기`
                : `${safeSlotIndex + 1}번 칸 · 여기로 쏙!`}
            </span>
          </div>
        )}

        {/* z-20: Processing frame hint */}
        {isCameraActive && isProcessingFrame && (
          <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-xl bg-black/60 px-3 py-1 text-[13px] text-white">
            프레임 준비 중...
          </div>
        )}

        {/* z-30: Big Cute Countdown Overlay */}
        {countdown !== null && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/15">
            <div
              key={countdown}
              className="animate-countdown-pop flex h-32 w-32 items-center justify-center rounded-full border-4 border-white bg-[#5ba34f]/92 shadow-[0_12px_32px_rgba(0,0,0,0.35)] sm:h-40 sm:w-40"
            >
              <span className="font-display text-[80px] leading-none text-white tabular-nums sm:text-[98px]">
                {countdown}
              </span>
            </div>
            <span className="mt-3 rounded-full bg-black/60 px-3.5 py-1 font-display text-[15px] text-white">
              {safeSlotIndex + 1}번 칸 찍는 중 · 웃어보세요!
            </span>
          </div>
        )}

        {/* z-40: Freshly captured photo pops up as a crisp corner card so the live camera never disappears! */}
        {lastCapturedShot && (
          <div
            key={lastCapturedShot.label + lastCapturedShot.dataUrl.slice(-16)}
            className={`animate-shot-pop pointer-events-none absolute top-3.5 z-40 w-[30%] min-w-[140px] max-w-[220px] overflow-hidden rounded-2xl border-[3px] border-white bg-white shadow-[0_10px_28px_rgba(0,0,0,0.38)] ${
              poseOnLeft ? 'left-3.5' : 'right-3.5'
            }`}
          >
            <div className="relative w-full" style={{ aspectRatio: `${aspectRatio}` }}>
              <img
                src={lastCapturedShot.dataUrl}
                alt={lastCapturedShot.label}
                className="block h-full w-full object-cover"
              />
              {capturedSlot?.guideDataUrl && (
                <img
                  src={capturedSlot.guideDataUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill"
                />
              )}
            </div>
            <div className="bg-white px-2 py-1 text-center font-display text-[13px] leading-tight text-[#3d6c34]">
              {lastCapturedShot.label}
            </div>
          </div>
        )}

        {/* z-50: Brief soft shutter border & faint glow (auto-cleared in 220ms, never turns screen solid white) */}
        {isFlashing && (
          <div className="animate-shutter-flash pointer-events-none absolute inset-0 z-50 rounded-[24px] bg-white/40 ring-[8px] ring-inset ring-white" />
        )}

        {/* z-30: Camera Off / Auto-play Blocked / Permission Error Overlay (hidden while displaying uploaded/captured photo moment) */}
        {!isCameraActive && !lastCapturedShot && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#eef4e5] px-6 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-white text-[#5ba34f] shadow-[0_6px_16px_rgba(91,163,79,0.14)]">
              <Camera className="h-8 w-8" />
            </div>

            <button
              type="button"
              onClick={() => onStartCamera(selectedDeviceId || undefined)}
              disabled={isStartingCamera}
              className="flex min-h-[52px] items-center gap-2 rounded-2xl bg-[#5ba34f] px-6 py-3 font-display text-[20px] text-white shadow-[0_4px_0_#437b39] transition-all duration-150 hover:bg-[#4e9143] active:translate-y-[2px] active:shadow-[0_2px_0_#437b39] disabled:cursor-wait disabled:opacity-75 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c3527]"
            >
              <span>{isStartingCamera ? '카메라 켜는 중...' : '📷 클릭해서 카메라 켜기'}</span>
            </button>

            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[#5c6853]">
              {cameraError
                ? cameraError
                : '브라우저가 카메라 권한을 물어보면 ‘허용’을 눌러주세요. 화면은 거울 모드로 보여요.'}
            </p>
          </div>
        )}
      </div>

      {/* Compact Utility Row below Camera Viewport */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <label htmlFor="camera-device-select" className="sr-only">
            카메라 기기 선택
          </label>
          <select
            id="camera-device-select"
            value={selectedDeviceId}
            onChange={(e) => onSelectDevice(e.target.value)}
            className="h-[40px] min-w-[160px] max-w-[280px] flex-1 truncate rounded-xl border border-[#d9e5cb] bg-white px-3 text-[13.5px] text-[#35402f] outline-none transition-colors focus:border-[#5ba34f]"
          >
            {devices.length === 0 ? (
              <option value="">기본 웹캠 (카메라 켜면 목록 표시)</option>
            ) : (
              devices.map((device, idx) => (
                <option key={device.deviceId || idx} value={device.deviceId}>
                  {device.label || `카메라 ${idx + 1}`}
                </option>
              ))
            )}
          </select>

          {isCameraActive && (
            <button
              type="button"
              onClick={() => onStartCamera(selectedDeviceId || undefined)}
              title="카메라 다시 연결"
              aria-label="카메라 다시 연결"
              className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-[#d9e5cb] bg-white text-[#52604a] transition-colors hover:bg-[#eff6e8]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden text-[13px] text-[#6e7965] sm:inline">거울 모드</span>
          <span aria-hidden="true" className="hidden text-[#c8d4bc] sm:inline">
            ·
          </span>

          <button
            type="button"
            onClick={onToggleGuide}
            className={`flex h-[40px] items-center gap-1.5 rounded-xl border px-3 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              showGuide
                ? 'border-[#b7d6a5] bg-[#eef7e8] text-[#3a6830]'
                : 'border-[#d9e5cb] bg-white text-[#64705b] hover:bg-[#f7faf2]'
            }`}
          >
            {showGuide ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            <span>가이드 {showGuide ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '촬영 소리 끄기' : '촬영 소리 켜기'}
            className={`flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
              soundEnabled
                ? 'border-[#b7d6a5] bg-[#eef7e8] text-[#3a6830]'
                : 'border-[#d9e5cb] bg-white text-[#7e8876] hover:bg-[#f7faf2]'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
