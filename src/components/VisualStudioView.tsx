import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Download,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Megaphone,
  Mic,
  Palette,
  Sparkles,
  Trash2,
  Video,
} from 'lucide-react';
import type { ChatImageAttachment, GeneratedVisualItem } from '../types/roai';
import { prepareImageAttachment } from '../utils/imageCompress';
import { getApiHeaders } from '../utils/storage';
import type { TalkingSceneInput } from '../utils/videoRenderer';
import { TalkingVideoPlayer } from './TalkingVideoPlayer';

interface VisualStudioViewProps {
  initialPrompt?: string;
  initialMediaTab?: 'image' | 'video';
  onDiscussVisual: (prompt: string) => void;
}

type StudioMediaTab = 'image' | 'video';
type TalkingLengthId = 'short' | 'medium' | 'long' | 'extra';
type TalkingVoiceId = 'female' | 'male' | 'dynamic' | 'duo';
type OmniDurationId = '10s' | '15s' | '25s' | '30s';

interface GeneratedTalkingVideoResult {
  id: string;
  engine: 'talking';
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  width: number;
  height: number;
  durationSeconds: number;
  scenes: TalkingSceneInput[];
}

interface GeneratedOmniVideoResult {
  id: string;
  engine: 'omni';
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  segments: string[];
  durationSeconds: number;
}

type GeneratedVideoResult = GeneratedTalkingVideoResult | GeneratedOmniVideoResult;

const STUDIO_HISTORY_KEY = 'ro_ai_visual_studio_v1';

interface VisualCategoryPreset {
  id: string;
  title: string;
  subtitle: string;
  styleValue: string;
  defaultRatio: '1:1' | '4:3' | '16:9' | '9:16';
  samplePrompt: string;
  icon: 'palette' | 'megaphone' | 'layers' | 'book';
}

const VISUAL_CATEGORIES: VisualCategoryPreset[] = [
  {
    id: 'illustration',
    title: 'Illustration africaine',
    subtitle: 'Scènes culturelles, paysages, art contemporain',
    styleValue: 'Illustration culturelle africaine contemporaine, riche et chaleureuse',
    defaultRatio: '1:1',
    samplePrompt:
      'Illustration artistique d’un baobab majestueux au coucher du soleil doré sur la savane avec motifs géométriques africains.',
    icon: 'palette',
  },
  {
    id: 'affiche',
    title: 'Affiche publicitaire',
    subtitle: 'Promotions boutique, événements, réseaux sociaux',
    styleValue: 'Affiche publicitaire professionnelle, typographie moderne et lisible',
    defaultRatio: '9:16',
    samplePrompt:
      'Affiche publicitaire élégante pour « Karité d’Or » : beurre de karité naturel du Burkina Faso, -20 % cette semaine, visuel moderne et lisible.',
    icon: 'megaphone',
  },
  {
    id: 'logo',
    title: 'Logo & Identité',
    subtitle: 'Marques, coopératives, startups et associations',
    styleValue: 'Logo vectoriel moderne africain, épuré et géométrique',
    defaultRatio: '1:1',
    samplePrompt:
      'Logo professionnel pour une coopérative agricole appelée « Terres d’Or », associant un épi de mil et un soleil levant stylisé.',
    icon: 'layers',
  },
  {
    id: 'educatif',
    title: 'Visuel éducatif',
    subtitle: 'Schémas scolaires, infographies et cours',
    styleValue: 'Schéma éducatif clair et pédagogique avec légendes lisibles en français',
    defaultRatio: '4:3',
    samplePrompt:
      'Schéma pédagogique clair illustrant les 4 étapes du cycle de l’eau (évaporation, condensation, précipitation, ruissellement) en français.',
    icon: 'book',
  },
];

const VIDEO_PRESETS = [
  {
    id: 'pub',
    title: 'Spot publicitaire',
    prompt:
      'Vidéo promotionnelle dynamique en 3 scènes pour une boutique africaine de jus naturels (bissap, gingembre, bouye) : fraîcheur, qualité artisanale et commande WhatsApp.',
  },
  {
    id: 'education',
    title: 'Capsule éducative',
    prompt:
      'Courte vidéo pédagogique expliquant 3 gestes clés pour réussir un compost agricole naturel en Afrique de l’Ouest.',
  },
  {
    id: 'culture',
    title: 'Récit & Culture',
    prompt:
      'Animation culturelle présentant le rayonnement historique de Tombouctou et de ses manuscrits anciens.',
  },
];

function loadVisualHistory(): GeneratedVisualItem[] {
  try {
    const raw = localStorage.getItem(STUDIO_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GeneratedVisualItem[]) : [];
  } catch {
    return [];
  }
}

export function VisualStudioView({
  initialPrompt = '',
  initialMediaTab,
  onDiscussVisual,
}: VisualStudioViewProps) {
  const [mediaTab, setMediaTab] = useState<StudioMediaTab>(() =>
    initialMediaTab
      ? initialMediaTab
      : /\b(vid[ée]o|animation|clip|spot)\b/i.test(initialPrompt)
        ? 'video'
        : 'image'
  );
  useEffect(() => {
    if (initialMediaTab) setMediaTab(initialMediaTab);
  }, [initialMediaTab]);

  // Image state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    VISUAL_CATEGORIES[0].id
  );
  const [prompt, setPrompt] = useState(initialPrompt);
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:3' | '16:9' | '9:16'>('1:1');
  const [usePaidRaster, setUsePaidRaster] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [billingNotice, setBillingNotice] = useState(false);
  const [history, setHistory] = useState<GeneratedVisualItem[]>(() =>
    loadVisualHistory()
  );
  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    () => loadVisualHistory()[0]?.id ?? null
  );

  // Video state
  const [videoPrompt, setVideoPrompt] = useState(() =>
    /\b(vid[ée]o|animation|clip|spot)\b/i.test(initialPrompt) ? initialPrompt : ''
  );
  const [videoRatio, setVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [talkingLength, setTalkingLength] = useState<TalkingLengthId>('medium');
  const [voiceStyle, setVoiceStyle] = useState<TalkingVoiceId>('female');
  const [exactScript, setExactScript] = useState(false);
  const [videoPhotos, setVideoPhotos] = useState<ChatImageAttachment[]>([]);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [omniDuration, setOmniDuration] = useState<OmniDurationId>('15s');
  const [usePaidVideo, setUsePaidVideo] = useState(false);
  const [videoLoadingStage, setVideoLoadingStage] = useState<string | null>(null);
  const [videoErrorMsg, setVideoErrorMsg] = useState<string | null>(null);
  const [videoBillingNotice, setVideoBillingNotice] = useState(false);
  const [generatedVideo, setGeneratedVideo] =
    useState<GeneratedVideoResult | null>(null);
  const [activeOmniSegmentIdx, setActiveOmniSegmentIdx] = useState(0);

  useEffect(() => {
    if (initialPrompt.trim()) {
      const cleaned = initialPrompt.trim();
      if (/\b(vid[ée]o|animation|clip|spot)\b/i.test(cleaned)) {
        setMediaTab('video');
        setVideoPrompt(cleaned);
      } else {
        setMediaTab('image');
        setPrompt(cleaned);
      }
    }
  }, [initialPrompt]);

  useEffect(() => {
    try {
      localStorage.setItem(STUDIO_HISTORY_KEY, JSON.stringify(history.slice(0, 6)));
    } catch {
      // Ignore quota failures silently
    }
  }, [history]);

  const activeCategory =
    VISUAL_CATEGORIES.find((c) => c.id === selectedCategoryId) ??
    VISUAL_CATEGORIES[0];

  const activeItem =
    history.find((item) => item.id === selectedItemId) ?? history[0] ?? null;

  const handleSelectCategory = (cat: VisualCategoryPreset) => {
    setSelectedCategoryId(cat.id);
    setAspectRatio(cat.defaultRatio);
    if (!prompt.trim()) {
      setPrompt(cat.samplePrompt);
    }
  };

  const handleGenerateImage = async (forceFreeVector = false) => {
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 4 || loading) return;

    const chosenEngine = !forceFreeVector && usePaidRaster ? 'raster' : 'svg';
    setLoading(true);
    setErrorMsg(null);
    setBillingNotice(false);

    try {
      const resp = await fetch('/api/images/generate', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          prompt: cleanPrompt,
          style: activeCategory.styleValue,
          aspectRatio,
          engine: chosenEngine,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (data?.error?.code === 'IMAGE_BILLING_REQUIRED') {
          setBillingNotice(true);
        }
        setErrorMsg(
          data?.error?.message ?? 'Impossible de générer ce visuel.'
        );
        return;
      }

      const created: GeneratedVisualItem = {
        id: `vis_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        engine: data.engine === 'raster' ? 'raster' : 'svg',
        prompt: cleanPrompt,
        style: activeCategory.title,
        aspectRatio,
        dataUrl: data.dataUrl,
        svgCode: typeof data.svgCode === 'string' ? data.svgCode : undefined,
        createdAt: Date.now(),
      };

      setHistory((prev) => [created, ...prev].slice(0, 6));
      setSelectedItemId(created.id);
    } catch {
      setErrorMsg('Erreur réseau lors de la création du visuel.');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadVideoPhotos = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setVideoErrorMsg(null);
    const remaining = Math.max(0, 6 - videoPhotos.length);
    const toProcess = files.slice(0, remaining);
    const added: ChatImageAttachment[] = [];

    for (const file of toProcess) {
      try {
        const prepared = await prepareImageAttachment(file);
        added.push(prepared);
      } catch (err) {
        setVideoErrorMsg(
          err instanceof Error ? err.message : "Impossible d'ajouter une photo."
        );
      }
    }

    if (added.length > 0) {
      setVideoPhotos((prev) => [...prev, ...added].slice(0, 6));
    }
  };

  const handleGenerateVideo = async (forceFreeTalking = false) => {
    const cleanPrompt = videoPrompt.trim();
    if (cleanPrompt.length < 4 || videoLoadingStage) return;

    const useOmni = !forceFreeTalking && usePaidVideo;
    setVideoErrorMsg(null);
    setVideoBillingNotice(false);

    if (useOmni) {
      setVideoLoadingStage(
        omniDuration === '25s' || omniDuration === '30s'
          ? `Génération de la vidéo IA parlante (${omniDuration}, extension automatique…)`
          : `Génération de la vidéo IA parlante (${omniDuration})…`
      );
      try {
        const firstPhoto = videoPhotos[0];
        const resp = await fetch('/api/videos/generate', {
          method: 'POST',
          headers: getApiHeaders(true),
          body: JSON.stringify({
            prompt: cleanPrompt,
            aspectRatio: videoRatio,
            duration: omniDuration,
            image: firstPhoto
              ? { mimeType: firstPhoto.mimeType, data: firstPhoto.data }
              : undefined,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          if (data?.error?.code === 'VIDEO_BILLING_REQUIRED') {
            setVideoBillingNotice(true);
          }
          setVideoErrorMsg(
            data?.error?.message ?? 'Impossible de générer la vidéo.'
          );
          return;
        }
        const segments =
          Array.isArray(data.segments) && data.segments.length > 0
            ? (data.segments as string[])
            : [data.dataUrl as string];
        setActiveOmniSegmentIdx(0);
        setGeneratedVideo({
          id: `vid_${Date.now()}`,
          engine: 'omni',
          prompt: cleanPrompt,
          aspectRatio: videoRatio,
          segments,
          durationSeconds:
            Number(data.durationSeconds) || Number.parseInt(omniDuration, 10) || 15,
        });
      } catch {
        setVideoErrorMsg('Erreur réseau lors de la génération vidéo.');
      } finally {
        setVideoLoadingStage(null);
      }
      return;
    }

    // Free Long-Duration Talking Video Mode (Multi-scene script + Gemini 3.8 TTS + real photos)
    setVideoLoadingStage(
      'Rédaction du script et synthèse des voix françaises (quelques secondes)…'
    );
    try {
      const resp = await fetch('/api/videos/talking', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          prompt: cleanPrompt,
          aspectRatio: videoRatio,
          targetLength: talkingLength,
          voiceStyle,
          exactScript,
          images: videoPhotos.map((p) => ({
            mimeType: p.mimeType,
            data: p.data,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setVideoErrorMsg(
          data?.error?.message ?? 'Impossible de générer la vidéo parlante.'
        );
        return;
      }

      const scenes = Array.isArray(data?.scenes)
        ? (data.scenes as TalkingSceneInput[])
        : [];
      if (scenes.length === 0) {
        setVideoErrorMsg('Aucune séquence générée pour cette vidéo.');
        return;
      }

      setGeneratedVideo({
        id: `vid_${Date.now()}`,
        engine: 'talking',
        prompt: cleanPrompt,
        aspectRatio: videoRatio,
        width: Number(data.width) || (videoRatio === '9:16' ? 540 : 960),
        height: Number(data.height) || (videoRatio === '9:16' ? 960 : 540),
        durationSeconds: Number(data.totalDurationSeconds) || 30,
        scenes,
      });
    } catch (err) {
      setVideoErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de la vidéo parlante.'
      );
    } finally {
      setVideoLoadingStage(null);
    }
  };

  const handleDownload = (item: GeneratedVisualItem) => {
    const link = document.createElement('a');
    link.href = item.dataUrl;
    link.download = `ro-ai-visuel.${item.engine === 'svg' ? 'svg' : 'png'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportSvgAsPng = (item: GeneratedVisualItem) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(img.naturalWidth || 1024, 1024);
      canvas.height = Math.max(img.naturalHeight || 1024, 1024);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = 'ro-ai-visuel.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = item.dataUrl;
  };

  const handleDownloadOmniSegment = (url: string, idx: number) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `ro-ai-video-ia-partie-${idx + 1}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderCategoryIcon = (icon: VisualCategoryPreset['icon']) => {
    switch (icon) {
      case 'megaphone':
        return <Megaphone className="w-4 h-4 text-[#D4A534]" />;
      case 'layers':
        return <Layers className="w-4 h-4 text-[#D4A534]" />;
      case 'book':
        return <BookOpen className="w-4 h-4 text-[#D4A534]" />;
      case 'palette':
      default:
        return <Palette className="w-4 h-4 text-[#D4A534]" />;
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
            {mediaTab === 'image' ? (
              <ImageIcon className="w-4 h-4" />
            ) : (
              <Film className="w-4 h-4" />
            )}
            <span>Images PNG / SVG & Vidéos animées</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0B1611] dark:text-white text-balance">
            Studio Visuel & Vidéo RO AI
          </h2>
          <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
            Créez des illustrations africaines, affiches, logos, visuels éducatifs et vidéos animées directement depuis une description textuelle.
          </p>
        </div>

        {/* Media Switcher: Images vs Vidéos */}
        <div className="inline-flex p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] self-start">
          <button
            type="button"
            onClick={() => setMediaTab('image')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              mediaTab === 'image'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Images</span>
          </button>
          <button
            type="button"
            onClick={() => setMediaTab('video')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              mediaTab === 'video'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Vidéos</span>
          </button>
        </div>
      </div>

      {mediaTab === 'image' ? (
        <>
          {/* 4 Visual Category Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {VISUAL_CATEGORIES.map((cat) => {
              const selected = cat.id === selectedCategoryId;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`p-3.5 rounded-2xl border text-left transition-colors space-y-1.5 ${
                    selected
                      ? 'bg-[#0B1611] text-white border-[#C9972C]'
                      : 'bg-white dark:bg-[#111915] border-[#DFE6E0] dark:border-[#1F2D25] hover:border-[#0E6B43]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {renderCategoryIcon(cat.icon)}
                    {selected && (
                      <span className="text-[11px] font-medium text-[#4CD094]">
                        Actif
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-sm font-display font-semibold ${
                      selected ? 'text-white' : 'text-[#0B1611] dark:text-white'
                    }`}
                  >
                    {cat.title}
                  </div>
                  <p
                    className={`text-xs leading-snug ${
                      selected
                        ? 'text-[#C2D0C8]'
                        : 'text-[#596D62] dark:text-[#96A99E]'
                    }`}
                  >
                    {cat.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Image Prompt Form */}
          <div className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Décrivez le visuel à créer ({activeCategory.title})
              </span>
              <button
                type="button"
                onClick={() => setPrompt(activeCategory.samplePrompt)}
                className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534] hover:underline"
              >
                Remplir un exemple
              </button>
            </div>

            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={activeCategory.samplePrompt}
              className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 py-2.5 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
            />

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="space-y-1 text-xs">
                  <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                    Format du visuel
                  </span>
                  <select
                    value={aspectRatio}
                    onChange={(e) =>
                      setAspectRatio(
                        e.target.value as '1:1' | '4:3' | '16:9' | '9:16'
                      )
                    }
                    className="min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                  >
                    <option value="1:1">Carré (1:1 · Logo / Réseaux)</option>
                    <option value="4:3">Classique (4:3 · Schéma)</option>
                    <option value="16:9">Bannière (16:9 · Présentation)</option>
                    <option value="9:16">Affiche mobile / Story (9:16)</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-[#596D62] dark:text-[#96A99E] pt-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usePaidRaster}
                    onChange={(e) => setUsePaidRaster(e.target.checked)}
                    className="accent-[#0E6B43] w-4 h-4"
                  />
                  <span>Mode photo IA (clé Gemini facturée requise)</span>
                </label>
              </div>

              <button
                type="button"
                disabled={prompt.trim().length < 4 || loading}
                onClick={() => void handleGenerateImage(false)}
                className="min-h-[42px] px-5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] disabled:text-[#7C8F84] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#E6BC5A]" />
                    <span>Création du visuel…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#E6BC5A]" />
                    <span>Créer l’image</span>
                  </>
                )}
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-4 py-3 text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5] space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
                {billingNotice && (
                  <button
                    type="button"
                    onClick={() => {
                      setUsePaidRaster(false);
                      void handleGenerateImage(true);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#E6BC5A]" />
                    <span>Créer gratuitement avec le studio graphique RO AI</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Image Preview & History */}
          {activeItem && (
            <div className="rounded-2xl border border-[#DFE6E0] dark:border-[#1E2C24] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                    {activeItem.style} · {activeItem.aspectRatio}
                  </div>
                  <p className="text-xs text-[#43564B] dark:text-[#A5B7AC] truncate">
                    {activeItem.prompt}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeItem.engine === 'svg' && (
                    <button
                      type="button"
                      onClick={() => handleExportSvgAsPng(activeItem)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#E6BC5A]" />
                      <span>Télécharger PNG</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDownload(activeItem)}
                    className="min-h-[38px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      Télécharger {activeItem.engine === 'svg' ? 'SVG' : 'PNG'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onDiscussVisual(
                        `Voici la description d'un visuel que je viens de créer sur RO AI : « ${activeItem.prompt} » (${activeItem.style}). Propose-moi un texte d'accompagnement marketing ou pédagogique percutant pour le publier.`
                      )
                    }
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#152820] text-white text-xs font-medium inline-flex items-center gap-1.5 border border-[#C9972C]/40"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
                    <span>Rédiger la légende</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#E4EBE5] dark:border-[#1E2D25] bg-[#FAFBF9] dark:bg-[#0D1511] p-4 flex items-center justify-center">
                <img
                  src={activeItem.dataUrl}
                  alt={activeItem.prompt}
                  className="max-h-[420px] w-auto object-contain rounded-lg"
                />
              </div>

              {history.length > 1 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#596D62] dark:text-[#96A99E]">
                    Créations récentes ({history.length})
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {history.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItemId(item.id)}
                        className={`rounded-xl border p-1.5 bg-[#FAFBF9] dark:bg-[#0D1511] transition-colors ${
                          item.id === activeItem.id
                            ? 'border-[#C9972C]'
                            : 'border-[#DCE4DD] dark:border-[#223229]'
                        }`}
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.prompt}
                          className="w-full h-16 object-contain rounded-lg"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Long-Duration Talking Video Generator Tab */}
          <div className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {VIDEO_PRESETS.map((vp) => (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setVideoPrompt(vp.prompt)}
                    className="min-h-[34px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] hover:border-[#0E6B43] text-xs font-medium text-[#15241C] dark:text-[#DCE6DF]"
                  >
                    {vp.title}
                  </button>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0E6B43] dark:text-[#4CD094]">
                <Mic className="w-3.5 h-3.5" />
                <span>Vidéo parlante longue durée (jusqu’à ~3 min) · Gratuit</span>
              </span>
            </div>

            <textarea
              rows={4}
              value={videoPrompt}
              onChange={(e) => setVideoPrompt(e.target.value)}
              placeholder="Décrivez votre sujet (ou collez directement votre long discours à faire lire dans la vidéo)..."
              className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 py-2.5 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
            />

            {/* Real Photos Uploader (optional, up to 6 real photos) */}
            <div className="rounded-xl border border-dashed border-[#C7D5CA] dark:border-[#273B30] bg-[#FAFBF9] dark:bg-[#0D1511] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-[#43564B] dark:text-[#A5B7AC]">
                  <strong className="text-[#0B1611] dark:text-white">
                    Photos réelles (optionnel, 1 à 6 photos)
                  </strong>{' '}
                  — Ajoutez vos photos (portrait, boutique, produits, terrain) pour créer une vidéo avec vos vraies images qui défilent pendant que la voix parle.
                </div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => void handleUploadVideoPhotos(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  disabled={videoPhotos.length >= 6}
                  className="min-h-[34px] px-3 rounded-xl border border-[#0E6B43]/40 bg-white dark:bg-[#13211B] text-xs font-medium text-[#0E6B43] dark:text-[#4CD094] inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Ajouter des photos ({videoPhotos.length}/6)</span>
                </button>
              </div>

              {videoPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {videoPhotos.map((ph, idx) => (
                    <div
                      key={`${ph.name}_${idx}`}
                      className="relative group w-16 h-16 rounded-lg overflow-hidden border border-[#DCE4DD] dark:border-[#223229]"
                    >
                      <img
                        src={ph.previewUrl}
                        alt={ph.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVideoPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Retirer la photo"
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#0B1611]/80 text-white flex items-center justify-center hover:bg-[#DC2626]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Format vidéo
                </span>
                <select
                  value={videoRatio}
                  onChange={(e) =>
                    setVideoRatio(e.target.value === '9:16' ? '9:16' : '16:9')
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                >
                  <option value="16:9">Paysage (16:9 · YouTube / TV)</option>
                  <option value="9:16">Vertical (9:16 · WhatsApp / TikTok)</option>
                </select>
              </label>

              {!usePaidVideo ? (
                <>
                  <label className="space-y-1 text-xs">
                    <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                      Durée de la vidéo parlante
                    </span>
                    <select
                      value={talkingLength}
                      onChange={(e) =>
                        setTalkingLength(e.target.value as TalkingLengthId)
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                    >
                      <option value="short">Court (~30 à 45 s · 3 séquences)</option>
                      <option value="medium">Moyen (~1 min · 5 séquences)</option>
                      <option value="long">Long (~1 min 30 · 7 séquences)</option>
                      <option value="extra">Très long (~2 à 3 min · 10 séquences)</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                      Voix & Narration IA
                    </span>
                    <select
                      value={voiceStyle}
                      onChange={(e) =>
                        setVoiceStyle(e.target.value as TalkingVoiceId)
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                    >
                      <option value="female">Présentatrice (Voix féminine)</option>
                      <option value="male">Présentateur (Voix masculine)</option>
                      <option value="dynamic">Voix dynamique</option>
                      <option value="duo">Dialogue Podcast (Amina & Kofi)</option>
                    </select>
                  </label>
                </>
              ) : (
                <label className="space-y-1 text-xs sm:col-span-2">
                  <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                    Durée vidéo IA photoréaliste
                  </span>
                  <select
                    value={omniDuration}
                    onChange={(e) =>
                      setOmniDuration(e.target.value as OmniDurationId)
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                  >
                    <option value="10s">10 secondes</option>
                    <option value="15s">15 secondes (clip unique max)</option>
                    <option value="25s">25 secondes (extension automatique)</option>
                    <option value="30s">30 secondes (extension maximale)</option>
                  </select>
                </label>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                {!usePaidVideo && (
                  <label className="flex items-center gap-2 text-xs text-[#43564B] dark:text-[#A5B7AC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exactScript}
                      onChange={(e) => setExactScript(e.target.checked)}
                      className="accent-[#0E6B43] w-4 h-4"
                    />
                    <span>Lire exactement mon texte mot pour mot</span>
                  </label>
                )}

                <label className="flex items-center gap-2 text-xs text-[#596D62] dark:text-[#96A99E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={usePaidVideo}
                    onChange={(e) => setUsePaidVideo(e.target.checked)}
                    className="accent-[#0E6B43] w-4 h-4"
                  />
                  <span>Mode vidéo IA photoréaliste (clé Gemini facturée requise)</span>
                </label>
              </div>

              <button
                type="button"
                disabled={videoPrompt.trim().length < 4 || Boolean(videoLoadingStage)}
                onClick={() => void handleGenerateVideo(false)}
                className="min-h-[42px] px-5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] disabled:text-[#7C8F84] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                {videoLoadingStage ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#E6BC5A]" />
                    <span>Création en cours…</span>
                  </>
                ) : (
                  <>
                    <Video className="w-4 h-4 text-[#E6BC5A]" />
                    <span>Créer la vidéo parlante</span>
                  </>
                )}
              </button>
            </div>

            {videoLoadingStage && (
              <div className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#F4F8F5] dark:bg-[#0D1511] px-4 py-3 text-xs text-[#0E6B43] dark:text-[#D4A534] flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{videoLoadingStage}</span>
              </div>
            )}

            {videoErrorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-4 py-3 text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5] space-y-2.5"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p className="leading-relaxed">{videoErrorMsg}</p>
                </div>
                {videoBillingNotice && (
                  <button
                    type="button"
                    onClick={() => {
                      setUsePaidVideo(false);
                      void handleGenerateVideo(true);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Film className="w-3.5 h-3.5 text-[#E6BC5A]" />
                    <span>Créer gratuitement en vidéo parlante longue durée</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {generatedVideo && (
            <div className="rounded-2xl border border-[#DFE6E0] dark:border-[#1E2C24] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                    {generatedVideo.engine === 'omni'
                      ? 'Vidéo IA photoréaliste Gemini'
                      : 'Vidéo parlante RO AI'}{' '}
                    · {generatedVideo.aspectRatio} · {generatedVideo.durationSeconds} s
                  </div>
                  <p className="text-xs text-[#43564B] dark:text-[#A5B7AC] truncate">
                    {generatedVideo.prompt}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {generatedVideo.engine === 'omni' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadOmniSegment(
                          generatedVideo.segments[activeOmniSegmentIdx] ??
                            generatedVideo.segments[0],
                          activeOmniSegmentIdx
                        )
                      }
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#E6BC5A]" />
                      <span>Télécharger MP4</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onDiscussVisual(
                        `Je viens de créer une vidéo parlante sur RO AI : « ${generatedVideo.prompt} » (${generatedVideo.durationSeconds} s). Rédige-moi une description et des hashtags adaptés pour la publier sur WhatsApp, Facebook, YouTube ou TikTok.`
                      )
                    }
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#152820] text-white text-xs font-medium inline-flex items-center gap-1.5 border border-[#C9972C]/40"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
                    <span>Rédiger la publication</span>
                  </button>
                </div>
              </div>

              {generatedVideo.engine === 'talking' ? (
                <TalkingVideoPlayer
                  scenes={generatedVideo.scenes}
                  width={generatedVideo.width}
                  height={generatedVideo.height}
                  aspectRatio={generatedVideo.aspectRatio}
                />
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[#E4EBE5] dark:border-[#1E2D25] bg-[#0B1611] p-3 flex items-center justify-center">
                    <video
                      key={`${generatedVideo.id}_${activeOmniSegmentIdx}`}
                      src={
                        generatedVideo.segments[activeOmniSegmentIdx] ??
                        generatedVideo.segments[0]
                      }
                      controls
                      autoPlay
                      playsInline
                      onEnded={() => {
                        if (activeOmniSegmentIdx + 1 < generatedVideo.segments.length) {
                          setActiveOmniSegmentIdx((idx) => idx + 1);
                        }
                      }}
                      className="max-h-[440px] w-auto rounded-lg"
                    />
                  </div>
                  {generatedVideo.segments.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {generatedVideo.segments.map((_, idx) => (
                        <button
                          key={`seg_${idx}`}
                          type="button"
                          onClick={() => setActiveOmniSegmentIdx(idx)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border ${
                            idx === activeOmniSegmentIdx
                              ? 'bg-[#0B1611] text-[#E6BC5A] border-[#C9972C]'
                              : 'bg-[#FAFBF9] dark:bg-[#0D1511] text-[#43564B] dark:text-[#A5B7AC] border-[#DCE4DD] dark:border-[#223229]'
                          }`}
                        >
                          Partie {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
