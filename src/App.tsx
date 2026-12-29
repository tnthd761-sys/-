import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Square } from 'lucide-react';
import type {
  CapturedPhoto,
  FramePreset,
  ProcessedFrame,
  ShootMode,
} from './types/photobooth';
import { processFrameImage } from './utils/frameProcessor';
import { WINTER_FRAMES } from './utils/winterFrames';
import { composePhotoStrip } from './utils/stripCompositor';
import { formatKoreanDate } from './utils/dateFormat';
import { playCountdownBeep, playShutterSound } from './utils/soundEffects';
import { FrameSelector } from './components/FrameSelector';
import { WebcamStage } from './components/WebcamStage';
import { PhotoTray } from './components/PhotoTray';
import { StripPreview } from './components/StripPreview';

const BUILT_IN_FRAMES: FramePreset[] = [
  {
    id: 'hachiware',
    label: '가르마',
    emoji: '💙',
    src: '${import.meta.env.BASE_URL}assets/aistudio/1_b4afc76c.png',
    accentHex: '#4b8fb9',
    accentSoftHex: '#eaf4fb',
    accentBorderHex: '#b3d3e8',
    category: 'chiikawa',
    defaultMemo: '가르마랑 신나는 인생네컷',
  },
  {
    id: 'chiikawa',
    label: '치이카와',
    emoji: '🤍',
    src: '${import.meta.env.BASE_URL}assets/aistudio/2_4f7ec79b.png',
    accentHex: '#df7d97',
    accentSoftHex: '#fdf0f3',
    accentBorderHex: '#efc2ce',
    category: 'chiikawa',
    defaultMemo: '치이카와랑 행복한 하루',
  },
  {
    id: 'usagi',
    label: '토끼',
    emoji: '💛',
    src: '${import.meta.env.BASE_URL}assets/aistudio/3_a8c2bb60.png',
    accentHex: '#d89f24',
    accentSoftHex: '#fef7e2',
    accentBorderHex: '#edd38e',
    category: 'chiikawa',
    defaultMemo: '토끼랑 야하! 인생네컷',
  },
  // ...WINTER_FRAMES,
];

const SHOOT_MODE_OPTIONS: Array<{ id: ShootMode; label: string; shots: number }> = [
  { id: 'auto4', label: '4장 연속 촬영 (3초)', shots: 4 },
  { id: 'pick6', label: '6장 찍고 4장 고르기', shots: 6 },
  { id: 'single', label: '1장씩 찍기', shots: 4 },
];

export default function App() {
  const [frames, setFrames] = useState<FramePreset[]>(BUILT_IN_FRAMES);
  const [selectedFrameId, setSelectedFrameId] = useState<string>(BUILT_IN_FRAMES[0].id);
  const [processedFrame, setProcessedFrame] = useState<ProcessedFrame | null>(null);
  const [isProcessingFrame, setIsProcessingFrame] = useState<boolean>(false);
  const [frameError, setFrameError] = useState<string | null>(null);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  // Shooting preferences & state
  const [shootMode, setShootMode] = useState<ShootMode>('auto4');
  const [showGuide, setShowGuide] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isShooting, setIsShooting] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [retakeTargetIndex, setRetakeTargetIndex] = useState<number | null>(null);
  const [shootProgressLabel, setShootProgressLabel] = useState<string>('');
  const [lastCapturedShot, setLastCapturedShot] = useState<{
    dataUrl: string;
    slotIndex: number;
    label: string;
  } | null>(null);

  // Captured photos & 1~4 ordered selection
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);

  // Footer memo, date & download state
  const [memoText, setMemoText] = useState<string>(
    BUILT_IN_FRAMES[0].defaultMemo ?? '신나는 겨울방학 추억'
  );
  const [hasEditedMemo, setHasEditedMemo] = useState(false);
  const [dateText, setDateText] = useState<string>(() => formatKoreanDate());
  const [isDownloading, setIsDownloading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Cancellation token & refs to avoid stale closures inside async shoot loop
  const shootCancelRef = useRef<boolean>(false);
  const flashTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const photosLengthRef = useRef<number>(0);
  const uploadPhotosInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    photosLengthRef.current = photos.length;
  }, [photos.length]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const activeFrame = useMemo(
    () => frames.find((f) => f.id === selectedFrameId) ?? frames[0],
    [frames, selectedFrameId]
  );

  // Process the selected frame via Auto-crop + Flood-fill
  useEffect(() => {
    if (!activeFrame) return;
    let cancelled = false;
    setIsProcessingFrame(true);
    setFrameError(null);

    processFrameImage(activeFrame.id, activeFrame.src)
      .then((result) => {
        if (!cancelled) {
          setProcessedFrame(result);
          setIsProcessingFrame(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFrameError(
            err instanceof Error
              ? err.message
              : '프레임을 처리하는 중 문제가 생겼어요.'
          );
          setIsProcessingFrame(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeFrame]);

  // Enumerate connected video devices
  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = list.filter((d) => d.kind === 'videoinput');
      setDevices(videoInputs);
      setSelectedDeviceId((prev) => {
        if (prev && videoInputs.some((d) => d.deviceId === prev)) return prev;
        return videoInputs[0]?.deviceId ?? '';
      });
    } catch {
      // Ignore enumeration errors
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (deviceId?: string) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('이 브라우저는 웹캠 기능을 지원하지 않아요.');
        return;
      }

      setIsStartingCamera(true);
      setCameraError(null);

      // Cleanly stop previous stream before switching devices
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      try {
        let stream: MediaStream;
        try {
          const constraints: MediaStreamConstraints = deviceId
            ? {
                video: {
                  deviceId: { exact: deviceId },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
                audio: false,
              }
            : {
                video: {
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                  facingMode: 'user',
                },
                audio: false,
              };
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (constraintErr) {
          const errName = constraintErr instanceof DOMException ? constraintErr.name : '';
          // Fallback to simplest constraint if device rejects ideal resolution/facingMode
          if (errName === 'OverconstrainedError' || errName === 'ConstraintNotSatisfiedError') {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw constraintErr;
          }
        }

        streamRef.current = stream;

        const activeTrack = stream.getVideoTracks()[0];
        if (activeTrack) {
          activeTrack.onended = () => {
            setIsCameraActive(false);
            setCameraError('카메라 연결이 끊어졌어요. 다시 켜기 버튼을 눌러주세요.');
          };
          const settingsDeviceId = activeTrack.getSettings?.().deviceId;
          if (settingsDeviceId) {
            setSelectedDeviceId(settingsDeviceId);
          }
        }

        const videoEl = videoRef.current;
        if (videoEl) {
          // Set DOM properties directly so sandboxed iframes/Safari never block autoplay
          videoEl.muted = true;
          videoEl.defaultMuted = true;
          videoEl.playsInline = true;
          videoEl.setAttribute('muted', '');
          videoEl.setAttribute('playsinline', '');
          videoEl.srcObject = stream;

          await new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (!settled) {
                settled = true;
                resolve();
              }
            };
            if (videoEl.readyState >= 1) {
              finish();
              return;
            }
            videoEl.addEventListener('loadedmetadata', finish, { once: true });
            window.setTimeout(finish, 900);
          });

          await videoEl.play().catch(() => {
            // Auto-play may require another tap on strict browsers
          });
        }

        setIsCameraActive(true);
        await refreshDevices();
      } catch (err: unknown) {
        setIsCameraActive(false);
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            '카메라 사용 권한이 꺼져 있어요. 주소창 옆 카메라 아이콘에서 허용한 뒤 버튼을 다시 눌러주세요.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(
            '연결된 웹캠을 찾지 못했어요. 웹캠을 연결하거나 아래 ‘사진 불러오기’로 사진을 넣어보세요.'
          );
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError(
            '다른 프로그램이 웹캠을 사용 중이에요. 닫고 다시 시도해주세요.'
          );
        } else {
          setCameraError(
            '카메라를 켜지 못했어요. ‘클릭해서 카메라 켜기’ 버튼을 눌러 다시 시도해주세요.'
          );
        }
      } finally {
        setIsStartingCamera(false);
      }
    },
    [refreshDevices]
  );

  // Guarantee active stream stays bound to video element
  useEffect(() => {
    if (!isCameraActive || !streamRef.current || !videoRef.current) return;
    const videoEl = videoRef.current;
    if (videoEl.srcObject !== streamRef.current) {
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.srcObject = streamRef.current;
      videoEl.play().catch(() => {});
    } else if (videoEl.paused) {
      videoEl.play().catch(() => {});
    }
  }, [isCameraActive]);

  // Attempt automatic camera start on mount & cleanup on unmount
  useEffect(() => {
    refreshDevices();
    startCamera();
    return () => {
      shootCancelRef.current = true;
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectDevice = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    if (deviceId) {
      startCamera(deviceId);
    }
  };

  // Capture a single mirrored high-resolution frame from the webcam
  const captureFrameFromVideo = useCallback(async (): Promise<string | null> => {
    const video = videoRef.current;
    if (!video) return null;

    if (video.paused) {
      await video.play().catch(() => {});
    }

    // Wait briefly if the video frame isn't decoded yet
    if (video.readyState < 2 || video.videoWidth === 0) {
      const start = Date.now();
      while ((video.readyState < 2 || video.videoWidth === 0) && Date.now() - start < 700) {
        await new Promise<void>((r) => window.setTimeout(r, 60));
      }
    }

    if (video.readyState < 2 || video.videoWidth === 0) {
      showToast('카메라 화면을 불러오는 중이에요. 잠시 후 다시 눌러주세요!');
      return null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Mirror horizontally to match the preview mirror mode
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Brief flash ring + auto-clear so screen never stays white
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    setIsFlashing(true);
    flashTimerRef.current = window.setTimeout(() => {
      setIsFlashing(false);
      flashTimerRef.current = null;
    }, 220);

    if (soundEnabledRef.current) {
      playShutterSound();
    }

    return canvas.toDataURL('image/jpeg', 0.92);
  }, [showToast]);

  const delay = (ms: number) =>
    new Promise<void>((resolve) => window.setTimeout(resolve, ms));

  const runCountdown = async (seconds: number): Promise<boolean> => {
    for (let s = seconds; s >= 1; s--) {
      if (shootCancelRef.current) {
        setCountdown(null);
        return false;
      }
      setCountdown(s);
      if (soundEnabledRef.current) {
        playCountdownBeep(s === 1);
      }
      await delay(920);
    }
    setCountdown(null);
    return !shootCancelRef.current;
  };

  const appendOrReplacePhoto = useCallback(
    (dataUrl: string, replaceIndex: number | null) => {
      const newPhoto: CapturedPhoto = {
        id: `shot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        dataUrl,
        createdAt: Date.now(),
      };

      if (replaceIndex !== null) {
        setPhotos((prev) => {
          const oldPhoto = prev[replaceIndex];
          const next = [...prev];
          next[replaceIndex] = newPhoto;
          if (oldPhoto) {
            setSelectedPhotoIds((selPrev) =>
              selPrev.map((id) => (id === oldPhoto.id ? newPhoto.id : id))
            );
          }
          return next;
        });
      } else {
        setPhotos((prev) => [...prev, newPhoto]);
        setSelectedPhotoIds((prev) => {
          if (prev.length >= 4) return prev;
          return [...prev, newPhoto.id];
        });
      }
    },
    []
  );

  const handleStartShooting = async (specificRetakeIndex?: number) => {
    if (isShooting) return;
    if (!isCameraActive) {
      await startCamera(selectedDeviceId || undefined);
      return;
    }

    shootCancelRef.current = false;
    setIsShooting(true);

    try {
      // Individual single-slot retake
      if (typeof specificRetakeIndex === 'number') {
        setRetakeTargetIndex(specificRetakeIndex);
        setShootProgressLabel(`${specificRetakeIndex + 1}번째 사진 다시 찍는 중...`);
        const ok = await runCountdown(3);
        if (ok) {
          const dataUrl = await captureFrameFromVideo();
          if (dataUrl) {
            appendOrReplacePhoto(dataUrl, specificRetakeIndex);
            setLastCapturedShot({
              dataUrl,
              slotIndex: specificRetakeIndex % 4,
              label: `${specificRetakeIndex + 1}번 찰칵!`,
            });
            await delay(1600);
            setLastCapturedShot(null);
            showToast(`${specificRetakeIndex + 1}번째 사진을 새로 찍었어요!`);
          }
        }
        return;
      }

      if (shootMode === 'single') {
        const nextNum = photosLengthRef.current + 1;
        setShootProgressLabel(`${nextNum}번째 사진 찍는 중...`);
        const ok = await runCountdown(3);
        if (ok) {
          const dataUrl = await captureFrameFromVideo();
          if (dataUrl) {
            appendOrReplacePhoto(dataUrl, null);
            setLastCapturedShot({
              dataUrl,
              slotIndex: (nextNum - 1) % 4,
              label: `${nextNum}번 찰칵!`,
            });
            await delay(1600);
            setLastCapturedShot(null);
          }
        }
        return;
      }

      // Multi-shot automatic mode (4-cut continuous or 6-cut pick 4)
      const totalShots = shootMode === 'pick6' ? 6 : 4;
      setPhotos([]);
      setSelectedPhotoIds([]);
      setLastCapturedShot(null);

      for (let i = 0; i < totalShots; i++) {
        if (shootCancelRef.current) break;
        setShootProgressLabel(`${i + 1} / ${totalShots}장 촬영 중`);
        const ok = await runCountdown(3);
        if (!ok) break;

        const dataUrl = await captureFrameFromVideo();
        if (dataUrl) {
          appendOrReplacePhoto(dataUrl, null);
          setLastCapturedShot({
            dataUrl,
            slotIndex: i % 4,
            label: `${i + 1}번 찰칵!`,
          });
        }

        if (!shootCancelRef.current) {
          await delay(i < totalShots - 1 ? 1500 : 1600);
          setLastCapturedShot(null);
        }
      }

      if (!shootCancelRef.current) {
        showToast(
          shootMode === 'pick6'
            ? '6장 촬영 완료! 마음에 드는 4장을 골라보세요.'
            : '4장 촬영 완료! 저장 버튼을 눌러 간직하세요.'
        );
      }
    } finally {
      setIsShooting(false);
      setCountdown(null);
      setRetakeTargetIndex(null);
      setShootProgressLabel('');
      setLastCapturedShot(null);
    }
  };

  const handleStopShooting = () => {
    shootCancelRef.current = true;
    setCountdown(null);
    setIsShooting(false);
    setRetakeTargetIndex(null);
    setShootProgressLabel('');
    setLastCapturedShot(null);
  };

  const handleResetAll = () => {
    shootCancelRef.current = true;
    setCountdown(null);
    setIsShooting(false);
    setRetakeTargetIndex(null);
    setShootProgressLabel('');
    setLastCapturedShot(null);
    setPhotos([]);
    setSelectedPhotoIds([]);
  };

  const handleToggleSelectPhoto = (photoId: string) => {
    setSelectedPhotoIds((prev) => {
      if (prev.includes(photoId)) {
        return prev.filter((id) => id !== photoId);
      }
      if (prev.length >= 4) {
        showToast('최대 4장까지만 고를 수 있어요. 하나를 해제하고 눌러주세요!');
        return prev;
      }
      return [...prev, photoId];
    });
  };

  const handleRemovePhoto = (photoId: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setSelectedPhotoIds((prev) => prev.filter((id) => id !== photoId));
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 6);
    e.target.value = '';
    if (!files.length) return;

    const readAsDataUrl = (file: File) =>
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('파일 읽기 실패'));
        reader.readAsDataURL(file);
      });

    try {
      const urls = await Promise.all(files.map(readAsDataUrl));
      const newPhotos: CapturedPhoto[] = urls.map((dataUrl, i) => ({
        id: `upload-${Date.now()}-${i}`,
        dataUrl,
        createdAt: Date.now() + i,
      }));
      setPhotos((prev) => [...prev, ...newPhotos]);
      setSelectedPhotoIds((prev) => {
        const combined = [...prev];
        for (const p of newPhotos) {
          if (combined.length < 4) combined.push(p.id);
        }
        return combined;
      });
      showToast(`사진 ${newPhotos.length}장을 불러왔어요!`);
    } catch {
      showToast('사진을 불러오지 못했어요.');
    }
  };

  const handleAddCustomFrame = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      const baseName = file.name.replace(/\.[^/.]+$/, '').slice(0, 12) || '내 프레임';
      const newFrame: FramePreset = {
        id: `custom-${Date.now()}`,
        label: baseName,
        emoji: '🌿',
        src,
        accentHex: '#5ba34f',
        accentSoftHex: '#edf6e7',
        accentBorderHex: '#b9d6ab',
        isCustom: true,
      };
      setFrames((prev) => [...prev, newFrame]);
      setSelectedFrameId(newFrame.id);
      showToast(`‘${baseName}’ 프레임을 추가했어요!`);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomFrame = (id: string) => {
    setFrames((prev) => {
      const next = prev.filter((f) => f.id !== id);
      if (selectedFrameId === id && next[0]) {
        setSelectedFrameId(next[0].id);
      }
      return next;
    });
  };

  // Ordered array of 4 selected photo URLs for the compositor
  const selectedPhotoUrls = useMemo(() => {
    const map = new Map(photos.map((p) => [p.id, p.dataUrl]));
    return [0, 1, 2, 3].map((i) => {
      const id = selectedPhotoIds[i];
      return id ? map.get(id) ?? null : null;
    });
  }, [photos, selectedPhotoIds]);

  // Which frame slot (0..3) character guide should appear over the webcam right now
  const activeGuideSlotIndex = useMemo(() => {
    if (retakeTargetIndex !== null) {
      return Math.min(3, retakeTargetIndex);
    }
    if (isShooting && (shootMode === 'auto4' || shootMode === 'pick6')) {
      return photos.length % 4;
    }
    if (selectedPhotoIds.length < 4) {
      return selectedPhotoIds.length;
    }
    return photos.length % 4;
  }, [retakeTargetIndex, isShooting, shootMode, photos.length, selectedPhotoIds.length]);

  const targetShotCount = useMemo(() => {
    if (shootMode === 'pick6') return 6;
    return 4;
  }, [shootMode]);

  const handleDownloadPng = async () => {
    if (!processedFrame) return;
    setIsDownloading(true);
    try {
      const highResCanvas = await composePhotoStrip({
        frame: processedFrame,
        photos: selectedPhotoUrls,
        memoText,
        dateText,
        includeFooterText: true,
        outputWidth: 1000,
      });

      const dataUrl = highResCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      const safeLabel = activeFrame.label.replace(/\s+/g, '_');
      const today = new Date();
      const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(today.getDate()).padStart(2, '0')}`;
      link.download = `먼작귀_인생네컷_${safeLabel}_${stamp}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('고화질 PNG로 저장했어요!');
    } catch {
      showToast('이미지 저장에 실패했어요. 다시 눌러주세요.');
    } finally {
      setIsDownloading(false);
    }
  };

  const primaryActionLabel = useMemo(() => {
    if (!isCameraActive) return '카메라 켜기';
    if (shootMode === 'auto4') return '4장 연속 촬영 시작';
    if (shootMode === 'pick6') return '6장 촬영 시작';
    return `1장 찍기 (${photos.length + 1}번째)`;
  }, [isCameraActive, shootMode, photos.length]);

  return (
    <div className="meadow-paper min-h-screen text-[#2c3527]">
      {/* Clean Single-Row Header */}
      <header className="border-b border-[#e1ebd4] bg-white/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-5 py-3.5 sm:px-7">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="font-display text-[26px] leading-none tracking-tight text-[#2c3527]">
              먼작귀 인생네컷
            </span>
          </div>

          <p className="hidden text-[14px] text-[#64705b] md:block">
            좋아하는 친구 프레임을 고르고 나란히 서서 네 컷을 찍어보세요
          </p>

          <button
            type="button"
            onClick={handleResetAll}
            disabled={photos.length === 0 && !isShooting}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#d6e4c6] bg-white px-3.5 py-1.5 text-[13.5px] font-medium text-[#4a5741] transition-colors hover:bg-[#f2f7ec] disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>다시 찍기</span>
          </button>
        </div>
      </header>

      {/* Main 2-Column Photo Booth Workspace */}
      <main className="mx-auto max-w-[1320px] px-4 py-5 sm:px-7 sm:py-6">
        {frameError && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border border-[#efc4c4] bg-[#fdf2f2] px-4 py-3 text-[14px] text-[#8d3838]"
          >
            {frameError}
          </div>
        )}

        <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.62fr)_minmax(320px,1fr)]">
          {/* Left Column: Frame Picker, Live Camera Stage, Shoot Controls & Photo Tray */}
          <section className="flex flex-col justify-between gap-4 rounded-[28px] border border-[#e1ebd4] bg-white p-5 shadow-[0_10px_28px_-16px_rgba(44,53,39,0.16)] sm:p-6">
            <FrameSelector
              frames={frames}
              selectedFrameId={selectedFrameId}
              onSelectFrame={(id) => {
                setSelectedFrameId(id);
                setFrameError(null);
                const nextFrame = frames.find((f) => f.id === id);
                if (nextFrame?.defaultMemo && !hasEditedMemo) {
                  setMemoText(nextFrame.defaultMemo);
                }
              }}
              onAddCustomFrame={handleAddCustomFrame}
              onRemoveCustomFrame={handleRemoveCustomFrame}
            />

            <WebcamStage
              videoRef={videoRef}
              isCameraActive={isCameraActive}
              isStartingCamera={isStartingCamera}
              cameraError={cameraError}
              devices={devices}
              selectedDeviceId={selectedDeviceId}
              onStartCamera={startCamera}
              onSelectDevice={handleSelectDevice}
              processedFrame={processedFrame}
              isProcessingFrame={isProcessingFrame}
              activeSlotIndex={activeGuideSlotIndex}
              showGuide={showGuide}
              onToggleGuide={() => setShowGuide((prev) => !prev)}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              countdown={countdown}
              isFlashing={isFlashing}
              retakeTargetIndex={retakeTargetIndex}
              lastCapturedShot={lastCapturedShot}
            />

            {/* Shooting Mode Tabs & Shutter Actions */}
            <div className="space-y-3 border-t border-[#e4ecd9] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="flex flex-wrap items-center gap-1 rounded-2xl bg-[#f1f6ea] p-1"
                  role="tablist"
                  aria-label="촬영 모드"
                >
                  {SHOOT_MODE_OPTIONS.map((mode) => {
                    const active = shootMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        disabled={isShooting}
                        onClick={() => setShootMode(mode.id)}
                        className={`min-h-[38px] rounded-xl px-3.5 py-1.5 text-[13.5px] font-medium transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-60 ${
                          active
                            ? 'bg-white text-[#2c3527] shadow-[0_2px_6px_rgba(44,53,39,0.08)]'
                            : 'text-[#5b6851] hover:text-[#2c3527]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                {shootProgressLabel && (
                  <span className="font-display text-[16px] text-[#498b3e] tabular-nums">
                    {shootProgressLabel}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {isShooting ? (
                  <button
                    type="button"
                    onClick={handleStopShooting}
                    className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#d15c5c] px-6 py-3 font-display text-[20px] text-white shadow-[0_4px_0_#a64242] transition-all hover:bg-[#c34f4f] active:translate-y-[2px] whitespace-nowrap"
                  >
                    <Square className="h-4.5 w-4.5 fill-current" />
                    <span>촬영 멈추기</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartShooting()}
                    className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#5ba34f] px-6 py-3 font-display text-[20px] text-white shadow-[0_4px_0_#437b39] transition-all duration-150 hover:bg-[#4e9143] active:translate-y-[2px] active:shadow-[0_2px_0_#437b39] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c3527]"
                  >
                    <Camera className="h-5 w-5" />
                    <span>{primaryActionLabel}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleResetAll}
                  disabled={isShooting && photos.length === 0}
                  className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-[#d6e4c6] bg-[#f8fbf3] px-4 py-3 font-display text-[17px] text-[#4c5a43] transition-colors hover:bg-[#edf5e3] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>다시 찍기</span>
                </button>

                <input
                  ref={uploadPhotosInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleUploadPhotos}
                  className="hidden"
                  aria-label="컴퓨터에서 사진 불러오기"
                />
                <button
                  type="button"
                  onClick={() => uploadPhotosInputRef.current?.click()}
                  disabled={isShooting}
                  className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-[#d6e4c6] bg-white px-4 py-3 text-[14px] font-medium text-[#526049] transition-colors hover:bg-[#f4f8ee] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>사진 불러오기</span>
                </button>
              </div>
            </div>

            <PhotoTray
              photos={photos}
              selectedPhotoIds={selectedPhotoIds}
              targetShotCount={targetShotCount}
              slotAspectRatio={processedFrame?.slotAspectRatio ?? 1.29}
              onToggleSelect={handleToggleSelectPhoto}
              onRemovePhoto={handleRemovePhoto}
              onRetakeAt={(idx) => handleStartShooting(idx)}
              isShooting={isShooting}
            />
          </section>

          {/* Right Column: Live 4-Cut Photo Strip Preview & Save */}
          <StripPreview
            processedFrame={processedFrame}
            selectedPhotoUrls={selectedPhotoUrls}
            memoText={memoText}
            onMemoTextChange={(val) => {
              setHasEditedMemo(true);
              setMemoText(val);
            }}
            dateText={dateText}
            onDateTextChange={setDateText}
            onResetDate={() => setDateText(formatKoreanDate())}
            onDownloadPng={handleDownloadPng}
            isDownloading={isDownloading}
            frameLabel={activeFrame.label}
          />
        </div>
      </main>

      {/* Subtle Bottom Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-[#2c3527] px-5 py-2.5 font-display text-[16px] text-white shadow-[0_10px_28px_rgba(0,0,0,0.22)] whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
