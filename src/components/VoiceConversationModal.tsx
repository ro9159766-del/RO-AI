import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  AudioLines,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { getApiHeaders } from '../utils/storage';
import {
  blobToBase64,
  isAudioRecordingSupported,
  pickSupportedAudioMimeType,
  playAudioDataUrl,
  speakText,
  stopSpeaking,
} from '../utils/voice';
import { getSpeechLocale } from '../data/domains';
import { getUiStrings } from '../data/i18n';
import type { UiLanguageCode } from '../types/roai';
import { RoLogo } from './RoLogo';

type VoicePhase =
  | 'idle'
  | 'listening'
  | 'transcribing'
  | 'thinking'
  | 'speaking';

type VoicePersona = 'female' | 'male' | 'dynamic';

interface VoiceConversationModalProps {
  isOpen: boolean;
  domainTitle: string;
  languageName: string;
  languageHint: string;
  uiLanguage: UiLanguageCode;
  speechRate: number;
  onClose: () => void;
  onSendVoiceTurn: (spokenText: string) => Promise<string | null>;
}

export function VoiceConversationModal({
  isOpen,
  domainTitle,
  languageName,
  languageHint,
  uiLanguage,
  speechRate,
  onClose,
  onSendVoiceTurn,
}: VoiceConversationModalProps) {
  const s = getUiStrings(uiLanguage).voiceModal;
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [voicePersona, setVoicePersona] = useState<VoicePersona>('female');
  const [handsFree, setHandsFree] = useState(true);
  const [micLevel, setMicLevel] = useState(0);
  const [lastUserText, setLastUserText] = useState('');
  const [lastAssistantText, setLastAssistantText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const sessionTokenRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const cancelRecordingRef = useRef(false);

  const handsFreeRef = useRef(handsFree);
  handsFreeRef.current = handsFree;
  const voicePersonaRef = useRef(voicePersona);
  voicePersonaRef.current = voicePersona;
  const speechRateRef = useRef(speechRate);
  speechRateRef.current = speechRate;

  const cleanupCapture = useCallback(() => {
    if (meterFrameRef.current !== null) {
      cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setMicLevel(0);
    setElapsedSec(0);
  }, []);

  const stopAllAndReset = useCallback(() => {
    sessionTokenRef.current += 1;
    cancelRecordingRef.current = true;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    cleanupCapture();
    stopSpeaking();
    setPhase('idle');
  }, [cleanupCapture]);

  useEffect(() => {
    if (!isOpen) {
      stopAllAndReset();
      setErrorMsg(null);
    }
    return () => {
      stopAllAndReset();
    };
  }, [isOpen, stopAllAndReset]);

  const startListeningRef = useRef<() => Promise<void>>(async () => {});

  const speakAssistantReply = useCallback(
    async (replyText: string, token: number) => {
      if (token !== sessionTokenRef.current) return;
      setPhase('speaking');

      const finishSpeech = () => {
        if (token !== sessionTokenRef.current) return;
        setPhase('idle');
        if (handsFreeRef.current) {
          setTimeout(() => {
            if (token === sessionTokenRef.current) {
              void startListeningRef.current();
            }
          }, 350);
        }
      };

      try {
        const ttsResp = await fetch('/api/voice/tts', {
          method: 'POST',
          headers: getApiHeaders(true),
          body: JSON.stringify({
            text: replyText,
            voiceStyle: voicePersonaRef.current,
            languageHint,
          }),
        });
        if (token !== sessionTokenRef.current) return;

        if (ttsResp.ok) {
          const data = (await ttsResp.json()) as { audioDataUrl?: string };
          if (data.audioDataUrl) {
            const started = playAudioDataUrl(
              data.audioDataUrl,
              speechRateRef.current,
              finishSpeech
            );
            if (started) return;
          }
        }
      } catch {
        // Fall through to browser speech synthesis
      }

      if (token !== sessionTokenRef.current) return;
      const fallbackStarted = speakText(
        replyText,
        finishSpeech,
        getSpeechLocale(languageHint),
        speechRateRef.current
      );
      if (!fallbackStarted) {
        finishSpeech();
      }
    },
    [languageHint]
  );

  const processRecordedBlob = useCallback(
    async (blob: Blob, mimeType: string, token: number) => {
      if (token !== sessionTokenRef.current) return;
      if (blob.size < 800) {
        setErrorMsg("Aucun son détecté. Approchez-vous du micro et réessayez.");
        setPhase('idle');
        return;
      }

      setPhase('transcribing');
      setErrorMsg(null);

      try {
        const base64Audio = await blobToBase64(blob);
        if (token !== sessionTokenRef.current) return;

        const trResp = await fetch('/api/voice/transcribe', {
          method: 'POST',
          headers: getApiHeaders(true),
          body: JSON.stringify({
            audio: { mimeType, data: base64Audio },
            languageHint,
          }),
        });
        const trData = (await trResp.json()) as {
          text?: string;
          error?: { message?: string };
        };
        if (token !== sessionTokenRef.current) return;

        if (!trResp.ok) {
          setErrorMsg(
            trData?.error?.message ?? "Impossible de comprendre l'enregistrement vocal."
          );
          setPhase('idle');
          return;
        }

        const transcript = (trData.text ?? '').trim();
        if (!transcript) {
          setErrorMsg("Je n'ai pas entendu de paroles distinctes. Réessayez en parlant clairement.");
          setPhase('idle');
          return;
        }

        setLastUserText(transcript);
        setPhase('thinking');

        const reply = await onSendVoiceTurn(transcript);
        if (token !== sessionTokenRef.current) return;

        if (!reply || !reply.trim()) {
          setErrorMsg("RO AI n'a pas pu formuler de réponse. Réessayez.");
          setPhase('idle');
          return;
        }

        setLastAssistantText(reply);
        await speakAssistantReply(reply, token);
      } catch (err) {
        if (token !== sessionTokenRef.current) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Erreur de connexion pendant la discussion vocale.'
        );
        setPhase('idle');
      }
    },
    [languageHint, onSendVoiceTurn, speakAssistantReply]
  );

  const startListening = useCallback(async () => {
    if (!isAudioRecordingSupported()) {
      setErrorMsg(
        "L'enregistrement vocal n'est pas pris en charge sur ce navigateur."
      );
      return;
    }

    stopSpeaking();
    cleanupCapture();
    setErrorMsg(null);
    cancelRecordingRef.current = false;
    const token = ++sessionTokenRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (token !== sessionTokenRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      mediaStreamRef.current = stream;
      const mimeType = pickSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const recordedBlob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        cleanupCapture();
        if (cancelRecordingRef.current || token !== sessionTokenRef.current) {
          return;
        }
        void processRecordedBlob(recordedBlob, finalMime, token);
      };

      recorder.start(250);
      setPhase('listening');
      setElapsedSec(0);
      timerRef.current = window.setInterval(() => {
        setElapsedSec((s) => {
          const next = s + 1;
          // Hard safety cap at 60s per voice turn
          if (next >= 60 && mediaRecorderRef.current?.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
          return next;
        });
      }, 1000);

      // Volume meter + gentle automatic silence detection after speech
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let speechDetectedAt = 0;
        let lastVoiceAt = performance.now();

        const tick = () => {
          if (
            token !== sessionTokenRef.current ||
            mediaRecorderRef.current?.state !== 'recording'
          ) {
            return;
          }
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const scaled = Math.min(1, rms * 4.5);
          setMicLevel(scaled);

          const now = performance.now();
          if (rms > 0.032) {
            if (!speechDetectedAt) speechDetectedAt = now;
            lastVoiceAt = now;
          } else if (
            handsFreeRef.current &&
            speechDetectedAt > 0 &&
            now - speechDetectedAt > 500 &&
            now - lastVoiceAt > 1900
          ) {
            // User finished speaking -> auto-send turn
            if (mediaRecorderRef.current?.state === 'recording') {
              mediaRecorderRef.current.stop();
              return;
            }
          }

          meterFrameRef.current = requestAnimationFrame(tick);
        };

        meterFrameRef.current = requestAnimationFrame(tick);
      }
    } catch (err) {
      cleanupCapture();
      setPhase('idle');
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          "Accès au microphone refusé. Autorisez le microphone dans votre navigateur pour discuter à la voix."
        );
      } else {
        setErrorMsg(
          "Impossible d'accéder au microphone sur cet appareil."
        );
      }
    }
  }, [cleanupCapture, processRecordedBlob]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const handleFinishRecordingAndSend = () => {
    cancelRecordingRef.current = false;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.stop();
    }
  };

  const handleCancelListening = () => {
    cancelRecordingRef.current = true;
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.stop();
    }
    cleanupCapture();
    setPhase('idle');
  };

  const handleInterruptAndTalk = () => {
    void startListening();
  };

  if (!isOpen) return null;

  const ringScale = phase === 'listening' ? 1 + micLevel * 0.35 : 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Discussion vocale avec RO AI"
      className="fixed inset-0 z-50 bg-[#08110D]/95 backdrop-blur-md text-[#F2F5F3] flex flex-col justify-between p-4 sm:p-6 pt-safe pb-safe"
    >
      {/* Top Bar */}
      <div className="max-w-2xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <RoLogo size={34} className="shrink-0" />
          <div className="min-w-0">
            <div className="font-display font-bold text-base text-white truncate">
              {s.title}
            </div>
            <div className="text-xs text-[#9BB0A3] truncate">
              {domainTitle} · {languageName}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            stopAllAndReset();
            onClose();
          }}
          aria-label="Fermer la discussion vocale"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-[#1E3329] bg-[#102019] hover:bg-[#172C22] text-white flex items-center justify-center shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Center Interactive Area */}
      <div className="max-w-2xl w-full mx-auto flex-1 flex flex-col items-center justify-center gap-6 py-4 overflow-y-auto">
        {/* Voice Settings Strip */}
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
          <select
            aria-label="Voix de RO AI"
            value={voicePersona}
            onChange={(e) => setVoicePersona(e.target.value as VoicePersona)}
            disabled={phase === 'speaking'}
            className="min-h-[38px] px-3 rounded-xl border border-[#1F352A] bg-[#0E1C15] text-white text-xs font-medium"
          >
            <option value="female">{s.femaleVoice}</option>
            <option value="male">{s.maleVoice}</option>
            <option value="dynamic">{s.dynamicVoice}</option>
          </select>

          <label className="min-h-[38px] px-3 rounded-xl border border-[#1F352A] bg-[#0E1C15] flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={handsFree}
              onChange={(e) => setHandsFree(e.target.checked)}
              className="accent-[#0E6B43] w-4 h-4"
            />
            <span className="text-[#D2DFD7]">{s.handsFree}</span>
          </label>
        </div>

        {/* Big Animated Voice Orb */}
        <div className="relative flex items-center justify-center my-2">
          <div
            style={{ transform: `scale(${ringScale})` }}
            className={`w-44 h-44 sm:w-48 sm:h-48 rounded-full transition-transform duration-100 flex items-center justify-center ${
              phase === 'listening'
                ? 'bg-[#0E6B43]/25 border-2 border-[#4CD094]'
                : phase === 'speaking'
                  ? 'bg-[#C9972C]/20 border-2 border-[#E6BC5A] animate-pulse'
                  : phase === 'transcribing' || phase === 'thinking'
                    ? 'bg-[#0E6B43]/15 border border-[#C9972C]/50'
                    : 'bg-[#102019] border border-[#23392E]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                if (phase === 'idle') {
                  void startListening();
                } else if (phase === 'listening') {
                  handleFinishRecordingAndSend();
                } else if (phase === 'speaking') {
                  handleInterruptAndTalk();
                }
              }}
              disabled={phase === 'transcribing' || phase === 'thinking'}
              aria-label={
                phase === 'listening'
                  ? s.sendLabel
                  : phase === 'speaking'
                    ? s.stopSpeaking
                    : s.talkLabel
              }
              className={`w-32 h-32 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center gap-2 transition-colors shadow-lg ${
                phase === 'listening'
                  ? 'bg-[#0E6B43] hover:bg-[#138353] text-white'
                  : phase === 'speaking'
                    ? 'bg-[#C9972C] hover:bg-[#D4A534] text-[#0B1611]'
                    : phase === 'transcribing' || phase === 'thinking'
                      ? 'bg-[#152920] text-[#E6BC5A] cursor-wait'
                      : 'bg-[#0E6B43] hover:bg-[#148655] text-white'
              }`}
            >
              {phase === 'listening' ? (
                <>
                  <Send className="w-8 h-8 text-[#E6BC5A]" />
                  <span className="text-xs font-semibold">
                    {s.sendLabel} ({elapsedSec}s)
                  </span>
                </>
              ) : phase === 'transcribing' || phase === 'thinking' ? (
                <>
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <span className="text-xs font-semibold">
                    {phase === 'transcribing' ? s.listeningShort : s.thinkingShort}
                  </span>
                </>
              ) : phase === 'speaking' ? (
                <>
                  <Volume2 className="w-8 h-8" />
                  <span className="text-xs font-bold">{s.talkLabel}</span>
                </>
              ) : (
                <>
                  <Mic className="w-9 h-9 text-[#E6BC5A]" />
                  <span className="text-xs font-semibold">{s.talkLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status Text & Controls */}
        <div className="text-center space-y-2 max-w-md">
          <p className="text-sm font-medium text-white">
            {phase === 'idle' && s.idleHint}
            {phase === 'listening' &&
              (handsFree ? s.listeningAuto : s.listeningManual)}
            {phase === 'transcribing' && s.transcribing}
            {phase === 'thinking' && s.thinking}
            {phase === 'speaking' && s.speakingHint}
          </p>

          {phase === 'listening' && (
            <button
              type="button"
              onClick={handleCancelListening}
              className="min-h-[38px] px-4 rounded-xl border border-[#2A4236] text-xs font-medium text-[#B8C7BE] hover:text-white inline-flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{s.cancelRec}</span>
            </button>
          )}

          {phase === 'speaking' && (
            <button
              type="button"
              onClick={() => {
                sessionTokenRef.current += 1;
                stopSpeaking();
                setPhase('idle');
              }}
              className="min-h-[38px] px-4 rounded-xl border border-[#2A4236] text-xs font-medium text-[#B8C7BE] hover:text-white inline-flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{s.stopSpeaking}</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="w-full max-w-lg rounded-xl border border-[#EF4444]/40 bg-[#2A1215] px-4 py-3 text-xs text-[#FCA5A5] flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Live Transcript Preview */}
        {(lastUserText || lastAssistantText) && (
          <div className="w-full max-w-lg rounded-2xl border border-[#1E3329] bg-[#0D1A14] p-4 space-y-3 text-left max-h-48 overflow-y-auto">
            {lastUserText && (
              <div className="text-xs text-[#A8BCB1]">
                <span className="font-semibold text-[#E6BC5A]">{s.you} </span>
                <span>{lastUserText}</span>
              </div>
            )}
            {lastAssistantText && (
              <div className="text-xs sm:text-[13px] text-white leading-relaxed border-t border-[#1A2D24] pt-2.5">
                <span className="font-semibold text-[#4CD094] inline-flex items-center gap-1 mr-1">
                  <AudioLines className="w-3.5 h-3.5" />
                  <span>RO AI :</span>
                </span>
                <span className="whitespace-pre-line">
                  {lastAssistantText.length > 420
                    ? `${lastAssistantText.slice(0, 420)}…`
                    : lastAssistantText}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Hint */}
      <div className="max-w-2xl w-full mx-auto text-center text-[11px] text-[#7D9286]">
        {s.footerHint}
      </div>
    </div>
  );
}
