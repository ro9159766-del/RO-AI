export interface StoryboardSceneInput {
  title: string;
  caption: string;
  dataUrl: string;
}

export interface TalkingSceneInput {
  title: string;
  caption: string;
  spokenText: string;
  dataUrl: string;
  isRealPhoto?: boolean;
  audioDataUrl: string | null;
  durationSeconds: number;
}

export interface RenderedVideoResult {
  blobUrl: string;
  mimeType: string;
  extension: 'webm' | 'mp4';
  durationSeconds: number;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Impossible de charger le visuel de la scène.'));
    img.src = src;
  });
}

function pickSupportedRecorderMime(withAudio = false): {
  mimeType: string;
  extension: 'webm' | 'mp4';
} | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates: Array<{ mimeType: string; extension: 'webm' | 'mp4' }> = withAudio
    ? [
        { mimeType: 'video/mp4;codecs=avc1,mp4a.40.2', extension: 'mp4' },
        { mimeType: 'video/mp4', extension: 'mp4' },
        { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
        { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
        { mimeType: 'video/webm', extension: 'webm' },
      ]
    : [
        { mimeType: 'video/mp4;codecs=avc1', extension: 'mp4' },
        { mimeType: 'video/mp4', extension: 'mp4' },
        { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
        { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
        { mimeType: 'video/webm', extension: 'webm' },
      ];

  for (const cand of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === 'function' &&
      MediaRecorder.isTypeSupported(cand.mimeType)
    ) {
      return cand;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

function drawImageCoverZoom(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  zoomFactor: number
) {
  const natW = img.naturalWidth || width;
  const natH = img.naturalHeight || height;
  const baseScale = Math.max(width / natW, height / natH);
  const scale = baseScale * zoomFactor;
  const drawW = natW * scale;
  const drawH = natH * scale;
  const offsetX = (width - drawW) / 2;
  const offsetY = (height - drawH) / 2;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = testLine;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function drawTalkingFrame(params: {
  ctx: CanvasRenderingContext2D;
  img: HTMLImageElement;
  width: number;
  height: number;
  progress: number;
  title: string;
  subtitle: string;
  alpha: number;
  voiceLevel: number;
  sceneIndex: number;
  totalScenes: number;
  isRealPhoto?: boolean;
}) {
  const {
    ctx,
    img,
    width,
    height,
    progress,
    title,
    subtitle,
    alpha,
    voiceLevel,
    sceneIndex,
    totalScenes,
  } = params;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Smooth Ken Burns zoom (1.0 -> 1.07)
  drawImageCoverZoom(ctx, img, width, height, 1 + progress * 0.07);

  // Bottom studio gradient & readable wrapped subtitles
  const barH = Math.round(height * 0.34);
  const grad = ctx.createLinearGradient(0, height - barH, 0, height);
  grad.addColorStop(0, 'rgba(11, 22, 17, 0)');
  grad.addColorStop(0.32, 'rgba(11, 22, 17, 0.72)');
  grad.addColorStop(1, 'rgba(11, 22, 17, 0.94)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, height - barH, width, barH);

  const padX = Math.round(width * 0.05);
  const maxTextW = width - padX * 2;
  const subSize = Math.max(15, Math.round(height * 0.032));
  const titleSize = Math.max(18, Math.round(height * 0.036));

  ctx.font = `500 ${subSize}px system-ui, -apple-system, sans-serif`;
  const lines = wrapCanvasText(ctx, subtitle, maxTextW, 3);
  const lineH = Math.round(subSize * 1.32);
  const bottomPad = Math.round(height * 0.04);

  ctx.textBaseline = 'bottom';
  for (let i = 0; i < lines.length; i++) {
    const lineIdxFromBottom = lines.length - 1 - i;
    const y = height - bottomPad - lineIdxFromBottom * lineH;
    ctx.fillStyle = '#FAFBF9';
    ctx.fillText(lines[i], padX, y, maxTextW);
  }

  // Title + Scene badge above subtitles
  const titleY = height - bottomPad - lines.length * lineH - Math.round(height * 0.018);
  if (title) {
    ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#E6BC5A';
    ctx.fillText(
      `${sceneIndex + 1}/${totalScenes} · ${title}`,
      padX,
      titleY,
      maxTextW
    );
  }

  // Top-left live speaking waveform badge
  const badgeH = Math.max(32, Math.round(height * 0.062));
  const badgeW = Math.min(width - padX * 2, Math.round(badgeH * 5.2));
  const badgeX = padX;
  const badgeY = Math.round(height * 0.04);

  ctx.fillStyle = 'rgba(11, 22, 17, 0.78)';
  ctx.strokeStyle = 'rgba(201, 151, 44, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, badgeH / 2);
  ctx.fill();
  ctx.stroke();

  // Animated 5-bar equalizer driven by real voice amplitude
  const barCount = 5;
  const eqBaseX = badgeX + Math.round(badgeH * 0.42);
  const eqCenterY = badgeY + badgeH / 2;
  const level = Math.max(0.12, Math.min(1, voiceLevel));
  for (let b = 0; b < barCount; b++) {
    const waveOffset = Math.sin(progress * Math.PI * 16 + b * 1.1) * 0.3 + 0.7;
    const h = Math.max(4, Math.round(badgeH * 0.54 * level * waveOffset));
    ctx.fillStyle = b % 2 === 0 ? '#4CD094' : '#E6BC5A';
    ctx.fillRect(eqBaseX + b * 6, eqCenterY - h / 2, 3.5, h);
  }

  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.max(12, Math.round(badgeH * 0.38))}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#FAFBF9';
  ctx.fillText('RO AI · Voix active', eqBaseX + barCount * 6 + 10, eqCenterY);

  ctx.restore();
}

function drawSceneFrame(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  progress: number,
  title: string,
  caption: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  drawImageCoverZoom(ctx, img, width, height, 1 + progress * 0.07);

  if (title || caption) {
    const barH = Math.round(height * 0.22);
    const grad = ctx.createLinearGradient(0, height - barH, 0, height);
    grad.addColorStop(0, 'rgba(11, 22, 17, 0)');
    grad.addColorStop(0.45, 'rgba(11, 22, 17, 0.72)');
    grad.addColorStop(1, 'rgba(11, 22, 17, 0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height - barH, width, barH);

    const padX = Math.round(width * 0.05);
    const titleSize = Math.max(20, Math.round(height * 0.042));
    const captionSize = Math.max(15, Math.round(height * 0.03));

    ctx.textBaseline = 'bottom';
    if (caption) {
      ctx.font = `500 ${captionSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#E2EAE5';
      ctx.fillText(caption, padX, height - Math.round(height * 0.04), width - padX * 2);
    }
    if (title) {
      ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#E6BC5A';
      ctx.fillText(
        title,
        padX,
        height - Math.round(height * (caption ? 0.095 : 0.045)),
        width - padX * 2
      );
    }
  }

  ctx.restore();
}

export async function renderStoryboardToVideo(
  scenes: StoryboardSceneInput[],
  width: number,
  height: number,
  secondsPerScene = 3
): Promise<RenderedVideoResult> {
  const mimeChoice = pickSupportedRecorderMime(false);
  if (!mimeChoice || typeof HTMLCanvasElement === 'undefined') {
    throw new Error(
      "Votre navigateur ne supporte pas l'enregistrement vidéo HTML5 (MediaRecorder)."
    );
  }

  const images = await Promise.all(scenes.map((s) => loadImage(s.dataUrl)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    throw new Error('Capture vidéo Canvas indisponible sur cet appareil.');
  }

  const fps = 24;
  const stream = canvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: mimeChoice.mimeType,
    videoBitsPerSecond: 2_000_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const totalDurationMs = scenes.length * secondsPerScene * 1000;
  const sceneMs = secondsPerScene * 1000;
  const fadeMs = 450;

  return new Promise<RenderedVideoResult>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Erreur pendant l’encodage vidéo.'));
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mimeChoice.mimeType });
      const blobUrl = URL.createObjectURL(blob);
      resolve({
        blobUrl,
        mimeType: mimeChoice.mimeType,
        extension: mimeChoice.extension,
        durationSeconds: scenes.length * secondsPerScene,
      });
    };

    recorder.start(200);
    const startTime = performance.now();

    const step = () => {
      const elapsed = performance.now() - startTime;
      if (elapsed >= totalDurationMs) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      const sceneIdx = Math.min(scenes.length - 1, Math.floor(elapsed / sceneMs));
      const sceneElapsed = elapsed - sceneIdx * sceneMs;
      const progress = Math.min(1, sceneElapsed / sceneMs);

      ctx.fillStyle = '#0B1611';
      ctx.fillRect(0, 0, width, height);

      const currentScene = scenes[sceneIdx];
      const currentImg = images[sceneIdx];

      if (sceneIdx > 0 && sceneElapsed < fadeMs) {
        const prevScene = scenes[sceneIdx - 1];
        const prevImg = images[sceneIdx - 1];
        const fadeRatio = sceneElapsed / fadeMs;
        drawSceneFrame(ctx, prevImg, width, height, 1, prevScene.title, prevScene.caption, 1 - fadeRatio);
        drawSceneFrame(ctx, currentImg, width, height, progress, currentScene.title, currentScene.caption, fadeRatio);
      } else {
        drawSceneFrame(ctx, currentImg, width, height, progress, currentScene.title, currentScene.caption, 1);
      }

      requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  });
}

async function decodeDataUrlToAudioBuffer(
  audioCtx: AudioContext,
  dataUrl: string
): Promise<AudioBuffer> {
  const resp = await fetch(dataUrl);
  const arrayBuf = await resp.arrayBuffer();
  return audioCtx.decodeAudioData(arrayBuf);
}

export async function renderTalkingVideoFile(params: {
  scenes: TalkingSceneInput[];
  width: number;
  height: number;
  onProgress?: (elapsedSec: number, totalSec: number, sceneIndex: number) => void;
  signal?: AbortSignal;
}): Promise<RenderedVideoResult> {
  const { scenes, width, height, onProgress, signal } = params;
  const mimeChoice = pickSupportedRecorderMime(true);
  if (!mimeChoice || typeof HTMLCanvasElement === 'undefined') {
    throw new Error(
      "Votre navigateur ne supporte pas l'export vidéo avec audio (MediaRecorder)."
    );
  }

  const images = await Promise.all(scenes.map((s) => loadImage(s.dataUrl)));
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const decodedBuffers: Array<AudioBuffer | null> = await Promise.all(
    scenes.map(async (sc) => {
      if (!sc.audioDataUrl) return null;
      try {
        return await decodeDataUrlToAudioBuffer(audioCtx, sc.audioDataUrl);
      } catch {
        return null;
      }
    })
  );

  // Build exact scene timeline offsets (in ms)
  const timeline: Array<{ startMs: number; endMs: number; durationMs: number }> = [];
  let cursorMs = 0;
  for (let i = 0; i < scenes.length; i++) {
    const audioSec = decodedBuffers[i]?.duration ?? scenes[i].durationSeconds;
    const durationMs = Math.max(2500, Math.round((audioSec + 0.35) * 1000));
    timeline.push({ startMs: cursorMs, endMs: cursorMs + durationMs, durationMs });
    cursorMs += durationMs;
  }
  const totalDurationMs = cursorMs;
  const totalDurationSec = Number((totalDurationMs / 1000).toFixed(1));

  const dest = audioCtx.createMediaStreamDestination();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;
  analyser.connect(dest);

  // Schedule all scene audio buffers cleanly into the MediaStreamDestination
  const audioStartCtxTime = audioCtx.currentTime + 0.08;
  const activeSources: AudioBufferSourceNode[] = [];
  for (let i = 0; i < decodedBuffers.length; i++) {
    const buf = decodedBuffers[i];
    if (!buf) continue;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(analyser);
    src.start(audioStartCtxTime + timeline[i].startMs / 1000);
    activeSources.push(src);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    await audioCtx.close();
    throw new Error('Capture vidéo Canvas indisponible sur cet appareil.');
  }

  const canvasStream = canvas.captureStream(24);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType: mimeChoice.mimeType,
    videoBitsPerSecond: 2_200_000,
    audioBitsPerSecond: 128_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      chunks.push(e.data);
    }
  };

  const freqData = new Uint8Array(analyser.frequencyBinCount);

  return new Promise<RenderedVideoResult>((resolve, reject) => {
    let cancelled = false;
    const cleanup = () => {
      activeSources.forEach((s) => {
        try {
          s.stop();
        } catch {
          // ignore
        }
      });
      combinedStream.getTracks().forEach((t) => t.stop());
      void audioCtx.close();
    };

    const onAbort = () => {
      cancelled = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      cleanup();
      reject(new Error('Export vidéo annulé.'));
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    recorder.onerror = () => {
      cleanup();
      reject(new Error('Erreur pendant l’encodage vidéo avec son.'));
    };

    recorder.onstop = () => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      if (cancelled) return;
      cleanup();
      const blob = new Blob(chunks, { type: mimeChoice.mimeType });
      const blobUrl = URL.createObjectURL(blob);
      resolve({
        blobUrl,
        mimeType: mimeChoice.mimeType,
        extension: mimeChoice.extension,
        durationSeconds: totalDurationSec,
      });
    };

    recorder.start(250);
    const startPerf = performance.now();
    const fadeMs = 450;

    const renderTick = () => {
      if (cancelled) return;
      const elapsed = performance.now() - startPerf;
      if (elapsed >= totalDurationMs) {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      let sceneIdx = timeline.findIndex((t) => elapsed >= t.startMs && elapsed < t.endMs);
      if (sceneIdx === -1) sceneIdx = scenes.length - 1;
      const slot = timeline[sceneIdx];
      const sceneElapsed = elapsed - slot.startMs;
      const progress = Math.min(1, sceneElapsed / slot.durationMs);

      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      for (let k = 0; k < Math.min(24, freqData.length); k++) {
        sum += freqData[k];
      }
      const voiceLevel = Math.min(1, sum / (24 * 110));

      ctx.fillStyle = '#0B1611';
      ctx.fillRect(0, 0, width, height);

      const currentScene = scenes[sceneIdx];
      const currentImg = images[sceneIdx];

      if (sceneIdx > 0 && sceneElapsed < fadeMs) {
        const prevScene = scenes[sceneIdx - 1];
        const prevImg = images[sceneIdx - 1];
        const fadeRatio = sceneElapsed / fadeMs;
        drawTalkingFrame({
          ctx,
          img: prevImg,
          width,
          height,
          progress: 1,
          title: prevScene.title,
          subtitle: prevScene.spokenText,
          alpha: 1 - fadeRatio,
          voiceLevel: voiceLevel * (1 - fadeRatio),
          sceneIndex: sceneIdx - 1,
          totalScenes: scenes.length,
          isRealPhoto: prevScene.isRealPhoto,
        });
        drawTalkingFrame({
          ctx,
          img: currentImg,
          width,
          height,
          progress,
          title: currentScene.title,
          subtitle: currentScene.spokenText,
          alpha: fadeRatio,
          voiceLevel: voiceLevel * fadeRatio,
          sceneIndex: sceneIdx,
          totalScenes: scenes.length,
          isRealPhoto: currentScene.isRealPhoto,
        });
      } else {
        drawTalkingFrame({
          ctx,
          img: currentImg,
          width,
          height,
          progress,
          title: currentScene.title,
          subtitle: currentScene.spokenText,
          alpha: 1,
          voiceLevel,
          sceneIndex: sceneIdx,
          totalScenes: scenes.length,
          isRealPhoto: currentScene.isRealPhoto,
        });
      }

      onProgress?.(
        Math.min(totalDurationSec, Number((elapsed / 1000).toFixed(1))),
        totalDurationSec,
        sceneIdx
      );

      requestAnimationFrame(renderTick);
    };

    requestAnimationFrame(renderTick);
  });
}
