import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  drawTalkingFrame,
  loadImage,
  renderTalkingVideoFile,
  type RenderedVideoResult,
  type TalkingSceneInput,
} from '../utils/videoRenderer';

interface TalkingVideoPlayerProps {
  scenes: TalkingSceneInput[];
  width: number;
  height: number;
  aspectRatio: '16:9' | '9:16';
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function TalkingVideoPlayer({
  scenes,
  width,
  height,
  aspectRatio,
}: TalkingVideoPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const rafRef = useRef<number | null>(null);
  const abortExportRef = useRef<AbortController | null>(null);

  const [imagesReady, setImagesReady] = useState(false);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [sceneProgress, setSceneProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{
    elapsed: number;
    total: number;
    sceneIdx: number;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportedFile, setExportedFile] = useState<RenderedVideoResult | null>(
    null
  );

  const totalDurationSeconds = useMemo(
    () =>
      Number(
        scenes.reduce((acc, s) => acc + Math.max(2.5, s.durationSeconds), 0).toFixed(1)
      ),
    [scenes]
  );

  const sceneOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    for (const sc of scenes) {
      offsets.push(acc);
      acc += Math.max(2.5, sc.durationSeconds);
    }
    return offsets;
  }, [scenes]);

  // Reset player & load images whenever scenes change
  useEffect(() => {
    let cancelled = false;
    setImagesReady(false);
    setIsPlaying(false);
    setActiveSceneIdx(0);
    setSceneProgress(0);
    setExportError(null);
    setExportedFile((prev) => {
      if (prev?.blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(prev.blobUrl);
      }
      return null;
    });

    Promise.all(scenes.map((s) => loadImage(s.dataUrl)))
      .then((imgs) => {
        if (!cancelled) {
          imagesRef.current = imgs;
          setImagesReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setImagesReady(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [scenes]);

  useEffect(() => {
    return () => {
      abortExportRef.current?.abort();
      if (exportedFile?.blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(exportedFile.blobUrl);
      }
    };
  }, [exportedFile]);

  // Draw current frame whenever idle/playing state updates
  useEffect(() => {
    if (!imagesReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = imagesRef.current[activeSceneIdx];
    const scene = scenes[activeSceneIdx];
    if (!img || !scene) return;

    ctx.fillStyle = '#0B1611';
    ctx.fillRect(0, 0, width, height);

    const simulatedVoiceLevel = isPlaying
      ? 0.45 + 0.45 * Math.abs(Math.sin(sceneProgress * Math.PI * 18))
      : 0.14;

    drawTalkingFrame({
      ctx,
      img,
      width,
      height,
      progress: sceneProgress,
      title: scene.title,
      subtitle: scene.spokenText,
      alpha: 1,
      voiceLevel: simulatedVoiceLevel,
      sceneIndex: activeSceneIdx,
      totalScenes: scenes.length,
      isRealPhoto: scene.isRealPhoto,
    });
  }, [imagesReady, activeSceneIdx, sceneProgress, isPlaying, scenes, width, height]);

  // Playback loop synced with <audio> or timer fallback
  useEffect(() => {
    if (!isPlaying || !imagesReady) return;

    const currentScene = scenes[activeSceneIdx];
    if (!currentScene) {
      setIsPlaying(false);
      return;
    }

    const audio = audioRef.current;
    const fallbackDurationMs = Math.max(2500, currentScene.durationSeconds * 1000);
    let sceneStartedAt = performance.now() - sceneProgress * fallbackDurationMs;
    let advanced = false;

    const advanceToNext = () => {
      if (advanced) return;
      advanced = true;
      if (activeSceneIdx + 1 < scenes.length) {
        setActiveSceneIdx((idx) => idx + 1);
        setSceneProgress(0);
      } else {
        setIsPlaying(false);
        setActiveSceneIdx(0);
        setSceneProgress(0);
      }
    };

    if (audio && currentScene.audioDataUrl) {
      if (audio.src !== currentScene.audioDataUrl) {
        audio.src = currentScene.audioDataUrl;
      }
      audio.muted = muted;
      const targetTime = sceneProgress * Math.max(1, currentScene.durationSeconds);
      if (Math.abs(audio.currentTime - targetTime) > 0.35) {
        audio.currentTime = Math.min(targetTime, Math.max(0, currentScene.durationSeconds - 0.1));
      }
      audio.onended = () => advanceToNext();
      void audio.play().catch(() => {
        // Autoplay or audio decode fallback still keeps visual timeline moving
      });
    } else if (audio) {
      audio.pause();
    }

    const tick = () => {
      if (audio && currentScene.audioDataUrl && !audio.paused && audio.duration > 0) {
        const ratio = Math.min(1, audio.currentTime / audio.duration);
        setSceneProgress(ratio);
      } else {
        const elapsed = performance.now() - sceneStartedAt;
        const ratio = Math.min(1, elapsed / fallbackDurationMs);
        setSceneProgress(ratio);
        if (elapsed >= fallbackDurationMs) {
          advanceToNext();
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      if (audio) {
        audio.onended = null;
        audio.pause();
      }
    };
  }, [isPlaying, activeSceneIdx, imagesReady, scenes, muted]);

  const togglePlay = () => {
    if (!imagesReady) return;
    setIsPlaying((prev) => !prev);
  };

  const handleRestart = () => {
    setActiveSceneIdx(0);
    setSceneProgress(0);
    setIsPlaying(true);
  };

  const handleJumpScene = (idx: number) => {
    setActiveSceneIdx(idx);
    setSceneProgress(0);
    setIsPlaying(true);
  };

  const handleExportVideo = async () => {
    if (exporting) return;
    if (exportedFile) {
      const a = document.createElement('a');
      a.href = exportedFile.blobUrl;
      a.download = `ro-ai-video-parlante.${exportedFile.extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    setIsPlaying(false);
    setExportError(null);
    setExporting(true);
    const controller = new AbortController();
    abortExportRef.current = controller;

    try {
      const result = await renderTalkingVideoFile({
        scenes,
        width,
        height,
        signal: controller.signal,
        onProgress: (elapsed, total, sceneIdx) => {
          setExportProgress({ elapsed, total, sceneIdx });
        },
      });
      setExportedFile(result);
      const a = document.createElement('a');
      a.href = result.blobUrl;
      a.download = `ro-ai-video-parlante.${result.extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur lors de l'export vidéo.";
      if (!msg.includes('annulé')) {
        setExportError(msg);
      }
    } finally {
      setExporting(false);
      setExportProgress(null);
      abortExportRef.current = null;
    }
  };

  const currentElapsedSec =
    (sceneOffsets[activeSceneIdx] ?? 0) +
    sceneProgress * (scenes[activeSceneIdx]?.durationSeconds ?? 0);

  return (
    <div className="space-y-4">
      <audio ref={audioRef} preload="auto" className="hidden" />

      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[#43564B] dark:text-[#A5B7AC]">
          Durée totale :{' '}
          <strong className="text-[#0B1611] dark:text-white">
            {formatClock(totalDurationSeconds)}
          </strong>{' '}
          ({scenes.length} séquences parlées)
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportVideo()}
            disabled={!imagesReady || exporting}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            {exporting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E6BC5A]" />
                <span>Encodage vidéo + son…</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>
                  {exportedFile
                    ? `Télécharger (.${exportedFile.extension})`
                    : 'Exporter la vidéo avec son'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {exporting && exportProgress && (
        <div className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#F4F8F5] dark:bg-[#0D1511] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#0E6B43] dark:text-[#D4A534]">
            <span>
              Enregistrement audio + vidéo en cours (séquence {exportProgress.sceneIdx + 1}/
              {scenes.length}) · {formatClock(exportProgress.elapsed)} /{' '}
              {formatClock(exportProgress.total)}
            </span>
            <button
              type="button"
              onClick={() => abortExportRef.current?.abort()}
              className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              <span>Annuler</span>
            </button>
          </div>
          <div className="h-2 w-full rounded-full bg-[#DCE4DD] dark:bg-[#1B2B23] overflow-hidden">
            <div
              className="h-full bg-[#0E6B43] transition-all"
              style={{
                width: `${Math.min(100, Math.round((exportProgress.elapsed / Math.max(1, exportProgress.total)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {exportError && (
        <div className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-3.5 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
          {exportError}
        </div>
      )}

      {/* Video canvas viewport */}
      <div className="rounded-xl border border-[#E4EBE5] dark:border-[#1E2D25] bg-[#0B1611] overflow-hidden">
        <div className="flex items-center justify-center p-2 sm:p-3">
          <canvas
            ref={canvasRef}
            width={width}
            height={height}
            onClick={togglePlay}
            className={`cursor-pointer rounded-lg bg-[#0B1611] ${
              aspectRatio === '9:16'
                ? 'max-h-[460px] w-auto'
                : 'w-full max-w-3xl h-auto'
            }`}
          />
        </div>

        {/* Controls Bar */}
        <div className="bg-[#0F1F18] border-t border-[#1D3127] px-3.5 py-2.5 flex flex-wrap items-center gap-3 text-white">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!imagesReady}
            aria-label={isPlaying ? 'Pause' : 'Lire la vidéo'}
            className="min-h-[36px] px-3 rounded-lg bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>Lire</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            disabled={!imagesReady}
            aria-label="Recommencer"
            className="min-h-[36px] px-2.5 rounded-lg bg-[#162B21] hover:bg-[#1E392C] text-xs inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex-1 min-w-[140px] flex items-center gap-2 text-[11px] font-mono text-[#B7C7BE]">
            <span>{formatClock(currentElapsedSec)}</span>
            <div className="flex-1 h-1.5 rounded-full bg-[#1C3328] overflow-hidden">
              <div
                className="h-full bg-[#D4A534]"
                style={{
                  width: `${Math.min(100, (currentElapsedSec / Math.max(0.5, totalDurationSeconds)) * 100)}%`,
                }}
              />
            </div>
            <span>{formatClock(totalDurationSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className="min-h-[36px] px-2.5 rounded-lg bg-[#162B21] hover:bg-[#1E392C] text-xs inline-flex items-center gap-1"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#FCA5A5]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#4CD094]" />
            )}
          </button>
        </div>
      </div>

      {/* Scene Sequence Pills & Storyboard */}
      <div className="space-y-2">
        <div className="text-xs font-medium text-[#596D62] dark:text-[#96A99E]">
          Séquences de la vidéo parlée (cliquez pour accéder directement)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {scenes.map((sc, idx) => {
            const active = idx === activeSceneIdx;
            return (
              <button
                key={`talk_sc_${idx}`}
                type="button"
                onClick={() => handleJumpScene(idx)}
                className={`text-left rounded-xl border p-2.5 transition-colors flex items-start gap-2.5 ${
                  active
                    ? 'border-[#C9972C] bg-[#0B1611] text-white'
                    : 'border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] hover:border-[#0E6B43]'
                }`}
              >
                <img
                  src={sc.dataUrl}
                  alt={sc.title}
                  className="w-16 h-12 object-cover rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs font-semibold truncate ${
                        active ? 'text-[#E6BC5A]' : 'text-[#0B1611] dark:text-white'
                      }`}
                    >
                      {idx + 1}. {sc.title}
                    </span>
                    <span
                      className={`text-[10px] shrink-0 ${
                        active ? 'text-[#4CD094]' : 'text-[#6A7E73]'
                      }`}
                    >
                      {Math.round(sc.durationSeconds)}s
                    </span>
                  </div>
                  <p
                    className={`text-[11px] line-clamp-2 ${
                      active
                        ? 'text-[#D0DDD5]'
                        : 'text-[#596D62] dark:text-[#96A99E]'
                    }`}
                  >
                    {sc.spokenText}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
