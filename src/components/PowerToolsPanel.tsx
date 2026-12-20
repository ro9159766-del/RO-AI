import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  AppWindow,
  CalendarCheck2,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Headphones,
  ImagePlus,
  Loader2,
  MessageSquare,
  Monitor,
  Play,
  ScanSearch,
  Smartphone,
  Square,
  Trash2,
} from 'lucide-react';
import type { ChatImageAttachment, DomainModeId, UiLanguageCode } from '../types/roai';
import { prepareImageAttachment } from '../utils/imageCompress';
import { getApiHeaders } from '../utils/storage';

type WowFeatureId = 'app_builder' | 'vision_scanner' | 'roadmap_30d' | 'podcast_script';

interface AppBuilderResult {
  title: string;
  summary: string;
  features: string[];
  htmlCode: string;
}

interface VisionScannerResult {
  documentType: string;
  summary: string;
  extractedFacts: Array<{ label: string; value: string }>;
  warnings: string[];
  nextActions: string[];
  transcript: string;
}

interface RoadmapResult {
  goal: string;
  overview: string;
  weeks: Array<{
    week: number;
    theme: string;
    milestone: string;
    tasks: Array<{
      id: string;
      dayLabel: string;
      title: string;
      detail: string;
    }>;
  }>;
}

interface PodcastResult {
  episodeTitle: string;
  intro: string;
  hosts: string[];
  segments: Array<{ speaker: string; text: string }>;
  takeaways: string[];
}

interface PowerToolsPanelProps {
  uiLanguage: UiLanguageCode;
  defaultLanguageCode?: string;
  initialFeature?: WowFeatureId;
  onContinueInChat: (mode: DomainModeId, prompt: string) => void;
}

const ROADMAP_STORAGE_KEY = 'ro_ai_roadmap_30d_v1';

const WOW_FEATURES: Array<{
  id: WowFeatureId;
  index: string;
  title: string;
  subtitle: string;
  placeholder: string;
  sample: string;
  actionLabel: string;
  icon: 'app' | 'scan' | 'roadmap' | 'podcast';
}> = [
  {
    id: 'app_builder',
    index: '07',
    title: 'Créateur d’Apps en direct',
    subtitle: 'Une phrase devient une vraie mini-app téléchargeable',
    placeholder: 'Décrivez l’application ou le site web à construire…',
    sample:
      'Une calculatrice moderne de bénéfices pour ma boutique (prix d’achat, transport, quantité, prix de vente, marge nette et bénéfice total en FCFA / EUR / USD).',
    actionLabel: 'Construire l’application',
    icon: 'app',
  },
  {
    id: 'vision_scanner',
    index: '08',
    title: 'Scanner Vision Pro',
    subtitle: 'Lire factures, contrats, devoirs et notes manuscrites',
    placeholder: 'Précisez ce que vous voulez vérifier ou extraire (optionnel)…',
    sample: 'Extrais les montants, dates importantes et vérifie s’il y a une clause à surveiller.',
    actionLabel: 'Analyser la photo',
    icon: 'scan',
  },
  {
    id: 'roadmap_30d',
    index: '09',
    title: 'Plan d’Action 30 Jours',
    subtitle: '16 missions concrètes à cocher avec suivi de progrès',
    placeholder: 'Quel objectif voulez-vous atteindre dans les 30 prochains jours ?',
    sample:
      'Lancer mon service de vente de produits cosmétiques naturels sur WhatsApp Business et obtenir mes 20 premiers clients payants.',
    actionLabel: 'Générer mon plan 30 jours',
    icon: 'roadmap',
  },
  {
    id: 'podcast_script',
    index: '10',
    title: 'Studio Podcast à 2 Voix',
    subtitle: 'Épisode vivant entre deux animateurs à écouter ici',
    placeholder: 'Quel sujet voulez-vous transformer en émission audio ?',
    sample:
      'Comment les jeunes entrepreneurs africains et du monde utilisent l’IA pour créer des revenus concrets sans gros capital.',
    actionLabel: 'Produire l’épisode',
    icon: 'podcast',
  },
];

function uiLangLabel(code: UiLanguageCode): string {
  switch (code) {
    case 'en':
      return 'English';
    case 'es':
      return 'Español';
    case 'pt':
      return 'Português';
    case 'ar':
      return 'العربية (Arabe)';
    default:
      return 'Français';
  }
}

export function PowerToolsPanel({
  uiLanguage,
  defaultLanguageCode = 'fr',
  initialFeature = 'app_builder',
  onContinueInChat,
}: PowerToolsPanelProps) {
  const [active, setActive] = useState<WowFeatureId>(initialFeature);
  useEffect(() => {
    setActive(initialFeature);
  }, [initialFeature]);
  const [prompt, setPrompt] = useState('');
  const [appStyle, setAppStyle] = useState('moderne émeraude & or');
  const [appView, setAppView] = useState<'preview' | 'code'>('preview');
  const [appDevice, setAppDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [scanMode, setScanMode] = useState('facture / contrat / document');
  const [scanImage, setScanImage] = useState<ChatImageAttachment | null>(null);
  const [host1, setHost1] = useState('Amina');
  const [host2, setHost2] = useState('Kofi');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [appResult, setAppResult] = useState<AppBuilderResult | null>(null);
  const [scanResult, setScanResult] = useState<VisionScannerResult | null>(null);
  const [roadmapResult, setRoadmapResult] = useState<RoadmapResult | null>(() => {
    try {
      const raw = localStorage.getItem(ROADMAP_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { result?: RoadmapResult };
      return parsed?.result ?? null;
    } catch {
      return null;
    }
  });
  const [checkedTasks, setCheckedTasks] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(ROADMAP_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as { checked?: Record<string, boolean> };
      return parsed?.checked ?? {};
    } catch {
      return {};
    }
  });
  const [podcastResult, setPodcastResult] = useState<PodcastResult | null>(null);
  const [playingSegmentIdx, setPlayingSegmentIdx] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stopPodcastRef = useRef(false);

  useEffect(() => {
    try {
      if (roadmapResult) {
        localStorage.setItem(
          ROADMAP_STORAGE_KEY,
          JSON.stringify({ result: roadmapResult, checked: checkedTasks })
        );
      }
    } catch {
      // Ignore quota errors
    }
  }, [roadmapResult, checkedTasks]);

  useEffect(() => {
    return () => {
      stopPodcastRef.current = true;
      window.speechSynthesis?.cancel();
    };
  }, []);

  const meta = WOW_FEATURES.find((f) => f.id === active) ?? WOW_FEATURES[0];

  const renderIcon = (icon: (typeof WOW_FEATURES)[number]['icon'], isActive: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${
      isActive ? 'text-[#E6BC5A]' : 'text-[#0E6B43] dark:text-[#D4A534]'
    }`;
    switch (icon) {
      case 'app':
        return <AppWindow className={cls} />;
      case 'scan':
        return <ScanSearch className={cls} />;
      case 'roadmap':
        return <CalendarCheck2 className={cls} />;
      case 'podcast':
        return <Headphones className={cls} />;
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleUploadScanPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const prepared = await prepareImageAttachment(file);
      setScanImage(prepared);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Impossible de lire cette image.");
    }
  };

  const handleRun = async () => {
    if (loading) return;
    const cleanPrompt = prompt.trim();

    if (active === 'vision_scanner') {
      if (!scanImage) {
        setErrorMsg('Ajoutez d’abord une photo ou capture d’écran à analyser.');
        return;
      }
    } else if (cleanPrompt.length < 3) {
      setErrorMsg('Décrivez votre demande en quelques mots.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const payload: Record<string, unknown> = {
      feature: active,
      prompt: cleanPrompt,
      language: uiLangLabel(uiLanguage),
    };
    if (active === 'app_builder') {
      payload.style = appStyle;
    } else if (active === 'vision_scanner' && scanImage) {
      payload.mode = scanMode;
      payload.image = { mimeType: scanImage.mimeType, data: scanImage.data };
    } else if (active === 'podcast_script') {
      payload.host1 = host1.trim() || 'Amina';
      payload.host2 = host2.trim() || 'Kofi';
    }

    try {
      const resp = await fetch('/api/ai/wow', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify(payload),
      });
      const json = await resp.json();
      if (!resp.ok) {
        setErrorMsg(json?.error?.message ?? 'Impossible de générer ce résultat.');
        return;
      }
      const d = json?.data ?? {};
      if (active === 'app_builder') {
        setAppResult(d as AppBuilderResult);
        setAppView('preview');
      } else if (active === 'vision_scanner') {
        setScanResult(d as VisionScannerResult);
      } else if (active === 'roadmap_30d') {
        setRoadmapResult(d as RoadmapResult);
        setCheckedTasks({});
      } else if (active === 'podcast_script') {
        stopPodcastRef.current = true;
        window.speechSynthesis?.cancel();
        setPlayingSegmentIdx(null);
        setPodcastResult(d as PodcastResult);
      }
    } catch {
      setErrorMsg('Erreur réseau. Vérifiez votre connexion et réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadAppHtml = () => {
    if (!appResult?.htmlCode) return;
    const blob = new Blob([appResult.htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = appResult.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    link.download = `${slug || 'ro-ai-app'}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadRoadmap = () => {
    if (!roadmapResult) return;
    const lines: string[] = [
      `# ${roadmapResult.goal}`,
      '',
      roadmapResult.overview,
      '',
    ];
    for (const w of roadmapResult.weeks) {
      lines.push(`## Semaine ${w.week} : ${w.theme}`);
      lines.push(`Résultat visé : ${w.milestone}`);
      for (const t of w.tasks) {
        const mark = checkedTasks[t.id] ? 'x' : ' ';
        lines.push(`- [${mark}] ${t.dayLabel} — ${t.title} : ${t.detail}`);
      }
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ro-ai-plan-30-jours.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePlayPodcast = (startIdx = 0) => {
    if (!podcastResult?.segments?.length) return;
    if (!('speechSynthesis' in window)) {
      setErrorMsg("La lecture audio du navigateur n'est pas disponible sur cet appareil.");
      return;
    }

    stopPodcastRef.current = false;
    window.speechSynthesis.cancel();
    const firstHost = (podcastResult.hosts?.[0] || host1).toLowerCase();

    const speakStep = (idx: number) => {
      if (stopPodcastRef.current || idx >= podcastResult.segments.length) {
        setPlayingSegmentIdx(null);
        return;
      }
      const seg = podcastResult.segments[idx];
      setPlayingSegmentIdx(idx);
      const utter = new SpeechSynthesisUtterance(seg.text);
      utter.lang = defaultLanguageCode === 'en' ? 'en-US' : 'fr-FR';
      const isHost1 = seg.speaker.toLowerCase().includes(firstHost) || idx % 2 === 0;
      utter.pitch = isHost1 ? 1.08 : 0.92;
      utter.rate = isHost1 ? 1.02 : 0.98;
      utter.onend = () => speakStep(idx + 1);
      utter.onerror = () => setPlayingSegmentIdx(null);
      window.speechSynthesis.speak(utter);
    };

    speakStep(startIdx);
  };

  const handleStopPodcast = () => {
    stopPodcastRef.current = true;
    window.speechSynthesis?.cancel();
    setPlayingSegmentIdx(null);
  };

  const totalTasks =
    roadmapResult?.weeks?.reduce((acc, w) => acc + (w.tasks?.length ?? 0), 0) ?? 0;
  const doneTasks =
    roadmapResult?.weeks?.reduce(
      (acc, w) => acc + (w.tasks?.filter((t) => checkedTasks[t.id]).length ?? 0),
      0
    ) ?? 0;
  const progressPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {WOW_FEATURES.map((f) => {
          const isActive = f.id === active;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setActive(f.id);
                setErrorMsg(null);
              }}
              className={`min-h-[44px] p-4 rounded-xl border text-left transition-colors space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A534] ${
                isActive
                  ? 'bg-[#0B1611] text-white border-[#C9972C]'
                  : 'bg-white dark:bg-[#111915] border-[#DFE6E0] dark:border-[#1E2E26] hover:border-[#0E6B43]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-medium tabular-nums ${
                    isActive ? 'text-[#E6BC5A]' : 'text-[#5C7065] dark:text-[#8FA398]'
                  }`}
                >
                  {f.index}
                </span>
                {renderIcon(f.icon, isActive)}
              </div>
              <div
                className={`text-sm font-display font-semibold ${
                  isActive ? 'text-white' : 'text-[#0B1611] dark:text-white'
                }`}
              >
                {f.title}
              </div>
              <p
                className={`text-xs leading-snug ${
                  isActive ? 'text-[#C6D4CC]' : 'text-[#55695E] dark:text-[#96A99E]'
                }`}
              >
                {f.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Composer */}
      <section className="space-y-4 border-t border-b border-[#E2E8E3] dark:border-[#1E2D25] py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-display font-semibold text-[#0B1611] dark:text-white">
            {meta.index}. {meta.title}
          </h3>
          <button
            type="button"
            onClick={() => setPrompt(meta.sample)}
            className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534] hover:underline min-h-[36px]"
          >
            Essayer un exemple
          </button>
        </div>

        {active === 'app_builder' && (
          <label className="block max-w-xs space-y-1 text-xs">
            <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
              Ambiance visuelle
            </span>
            <select
              value={appStyle}
              onChange={(e) => setAppStyle(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] text-sm text-[#0B1611] dark:text-white"
            >
              <option value="moderne émeraude & or">Émeraude & Or (RO AI)</option>
              <option value="minimaliste clair et épuré">Minimaliste clair</option>
              <option value="sombre élégant haute lisibilité">Sombre élégant</option>
              <option value="chaleureux terre et soleil">Terre & Soleil</option>
            </select>
          </label>
        )}

        {active === 'vision_scanner' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => void handleUploadScanPhoto(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl border border-[#0E6B43]/50 bg-white dark:bg-[#111915] text-xs font-medium text-[#0E6B43] dark:text-[#4CD094] inline-flex items-center gap-2"
              >
                <ImagePlus className="w-4 h-4" />
                <span>{scanImage ? 'Changer la photo' : 'Choisir ou photographier un document'}</span>
              </button>

              <select
                value={scanMode}
                onChange={(e) => setScanMode(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                <option value="facture / contrat / document">Facture / Contrat</option>
                <option value="devoir scolaire / exercice">Devoir / Exercice</option>
                <option value="notes manuscrites">Notes manuscrites</option>
                <option value="produit / étiquette / affiche">Produit / Affiche</option>
              </select>
            </div>

            {scanImage && (
              <div className="inline-flex items-center gap-3 pt-1">
                <img
                  src={scanImage.previewUrl}
                  alt={scanImage.name}
                  className="w-20 h-20 object-cover rounded-lg border border-[#DCE4DD] dark:border-[#223229]"
                />
                <div className="text-xs space-y-1">
                  <div className="font-medium text-[#0B1611] dark:text-white max-w-[200px] truncate">
                    {scanImage.name}
                  </div>
                  <button
                    type="button"
                    onClick={() => setScanImage(null)}
                    className="text-[#DC2626] hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Retirer</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {active === 'podcast_script' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">Animateur 1</span>
              <input
                type="text"
                value={host1}
                onChange={(e) => setHost1(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] px-3 text-sm text-[#0B1611] dark:text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">Animateur 2</span>
              <input
                type="text"
                value={host2}
                onChange={(e) => setHost2(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] px-3 text-sm text-[#0B1611] dark:text-white"
              />
            </label>
          </div>
        )}

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={meta.placeholder}
          className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] px-4 py-3 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRun()}
            className="min-h-[44px] px-6 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#E6BC5A]" />
                <span>Création en cours…</span>
              </>
            ) : (
              <span>{meta.actionLabel}</span>
            )}
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-4 py-3 text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5] flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <p>{errorMsg}</p>
          </div>
        )}
      </section>

      {/* 07. LIVE SANDBOXED MINI-APP BUILDER RESULT */}
      {active === 'app_builder' && appResult && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
                Application autonome prête (fonctionne hors-ligne)
              </div>
              <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
                {appResult.title}
              </h4>
              <p className="text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF]">
                {appResult.summary}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadAppHtml}
                className="min-h-[38px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>Télécharger (.html)</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(appResult.htmlCode, 'app')}
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5"
              >
                {copiedKey === 'app' ? <Check className="w-3.5 h-3.5 text-[#0E6B43]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'app' ? 'Copié' : 'Copier le code'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-lg bg-[#F1F5F2] dark:bg-[#0D1511] gap-1">
              <button
                type="button"
                onClick={() => setAppView('preview')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${
                  appView === 'preview'
                    ? 'bg-white dark:bg-[#162920] text-[#0B1611] dark:text-white shadow-sm'
                    : 'text-[#52655A] dark:text-[#9AB0A3]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Aperçu en direct</span>
              </button>
              <button
                type="button"
                onClick={() => setAppView('code')}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 ${
                  appView === 'code'
                    ? 'bg-white dark:bg-[#162920] text-[#0B1611] dark:text-white shadow-sm'
                    : 'text-[#52655A] dark:text-[#9AB0A3]'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Code HTML</span>
              </button>
            </div>

            {appView === 'preview' && (
              <div className="inline-flex p-1 rounded-lg bg-[#F1F5F2] dark:bg-[#0D1511] gap-1">
                <button
                  type="button"
                  onClick={() => setAppDevice('desktop')}
                  aria-label="Format ordinateur"
                  className={`min-h-[34px] px-2.5 rounded-md ${
                    appDevice === 'desktop'
                      ? 'bg-white dark:bg-[#162920] text-[#0B1611] dark:text-white shadow-sm'
                      : 'text-[#52655A] dark:text-[#9AB0A3]'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAppDevice('mobile')}
                  aria-label="Format mobile"
                  className={`min-h-[34px] px-2.5 rounded-md ${
                    appDevice === 'mobile'
                      ? 'bg-white dark:bg-[#162920] text-[#0B1611] dark:text-white shadow-sm'
                      : 'text-[#52655A] dark:text-[#9AB0A3]'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {appView === 'preview' ? (
            <div className="flex justify-center bg-[#F4F7F5] dark:bg-[#0B1510] border border-[#DCE4DD] dark:border-[#1E2E26] rounded-xl p-2 sm:p-4">
              <iframe
                title={appResult.title}
                srcDoc={appResult.htmlCode}
                sandbox="allow-scripts"
                className={`bg-white rounded-lg border border-[#DCE4DD] h-[540px] transition-all ${
                  appDevice === 'mobile' ? 'w-[375px] max-w-full' : 'w-full'
                }`}
              />
            </div>
          ) : (
            <pre className="rounded-xl bg-[#0B1611] text-[#E6EFE9] p-4 text-xs overflow-x-auto max-h-[480px] leading-relaxed font-mono">
              <code>{appResult.htmlCode}</code>
            </pre>
          )}
        </section>
      )}

      {/* 08. VISION SCANNER RESULT */}
      {active === 'vision_scanner' && scanResult && (
        <section className="space-y-6">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
              Analyse visuelle · {scanResult.documentType}
            </div>
            <p className="text-sm sm:text-base text-[#0B1611] dark:text-white leading-relaxed">
              {scanResult.summary}
            </p>
          </div>

          {scanResult.extractedFacts?.length > 0 && (
            <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 space-y-2">
              <h5 className="text-sm font-display font-bold text-[#0B1611] dark:text-white">
                Chiffres, dates et éléments extraits
              </h5>
              <dl className="divide-y divide-[#E6ECE8] dark:divide-[#1D2B23] text-sm">
                {scanResult.extractedFacts.map((f, i) => (
                  <div key={i} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <dt className="text-[#55695E] dark:text-[#9AB0A3]">{f.label}</dt>
                    <dd className="font-medium text-[#0B1611] dark:text-white sm:text-right">
                      {f.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {scanResult.warnings?.length > 0 && (
              <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 space-y-2">
                <h5 className="text-sm font-display font-bold text-[#B91C1C] dark:text-[#F87171]">
                  Points de vigilance
                </h5>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#394C41] dark:text-[#CBD8D0]">
                  {scanResult.warnings.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              </div>
            )}

            {scanResult.nextActions?.length > 0 && (
              <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 space-y-2">
                <h5 className="text-sm font-display font-bold text-[#0B1611] dark:text-white">
                  Prochaines actions
                </h5>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#394C41] dark:text-[#CBD8D0]">
                  {scanResult.nextActions.map((a, i) => (
                    <li key={i}>• {a}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {scanResult.transcript && (
            <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                  Texte détecté sur l’image
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy(scanResult.transcript, 'scan')}
                  className="text-xs font-medium text-[#0B1611] dark:text-white hover:underline inline-flex items-center gap-1"
                >
                  {copiedKey === 'scan' ? <Check className="w-3.5 h-3.5 text-[#0E6B43]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'scan' ? 'Copié' : 'Copier'}</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm text-[#394C41] dark:text-[#CBD8D0] whitespace-pre-wrap leading-relaxed">
                {scanResult.transcript}
              </p>
            </div>
          )}
        </section>
      )}

      {/* 09. INTERACTIVE 30-DAY ROADMAP */}
      {active === 'roadmap_30d' && roadmapResult && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
                Progression sauvegardée automatiquement · {doneTasks} / {totalTasks} missions
              </div>
              <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
                {roadmapResult.goal}
              </h4>
              <p className="text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
                {roadmapResult.overview}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadRoadmap}
              className="min-h-[38px] px-4 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exporter la feuille de route</span>
            </button>
          </div>

          <div className="w-full h-2 rounded-full bg-[#E5ECE7] dark:bg-[#1B2B22] overflow-hidden">
            <div
              className="h-full bg-[#0E6B43] dark:bg-[#D4A534] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {roadmapResult.weeks.map((week) => (
              <div
                key={week.week}
                className="border-t-2 border-[#0E6B43] dark:border-[#D4A534] pt-4 space-y-3"
              >
                <div>
                  <div className="text-xs font-medium text-[#5C7065] dark:text-[#8FA398]">
                    Semaine {week.week}
                  </div>
                  <h5 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                    {week.theme}
                  </h5>
                  <p className="text-xs text-[#0E6B43] dark:text-[#4CD094] mt-0.5">
                    Objectif : {week.milestone}
                  </p>
                </div>

                <ul className="divide-y divide-[#E6ECE8] dark:divide-[#1D2B23]">
                  {week.tasks.map((task) => {
                    const checked = Boolean(checkedTasks[task.id]);
                    return (
                      <li key={task.id} className="py-2.5">
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setCheckedTasks((prev) => ({
                                ...prev,
                                [task.id]: e.target.checked,
                              }))
                            }
                            className="mt-1 accent-[#0E6B43] w-4 h-4 shrink-0"
                          />
                          <span className="space-y-0.5">
                            <span
                              className={`block text-sm font-medium ${
                                checked
                                  ? 'line-through text-[#7B8E83]'
                                  : 'text-[#0B1611] dark:text-white'
                              }`}
                            >
                              {task.dayLabel} · {task.title}
                            </span>
                            <span className="block text-xs text-[#55695E] dark:text-[#9AB0A3] leading-relaxed">
                              {task.detail}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 10. DUAL-HOST PODCAST STUDIO */}
      {active === 'podcast_script' && podcastResult && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
                Épisode audio · {(podcastResult.hosts || [host1, host2]).join(' & ')}
              </div>
              <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
                {podcastResult.episodeTitle}
              </h4>
              <p className="text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
                {podcastResult.intro}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              {playingSegmentIdx !== null ? (
                <button
                  type="button"
                  onClick={handleStopPodcast}
                  className="min-h-[38px] px-4 rounded-xl bg-[#DC2626] text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Arrêter l’écoute</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handlePlayPodcast(0)}
                  className="min-h-[38px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 text-[#E6BC5A] fill-current" />
                  <span>Écouter l’épisode</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void handleCopy(
                    podcastResult.segments
                      .map((s) => `${s.speaker} : ${s.text}`)
                      .join('\n\n'),
                    'podcast'
                  )
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5"
              >
                {copiedKey === 'podcast' ? <Check className="w-3.5 h-3.5 text-[#0E6B43]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'podcast' ? 'Copié' : 'Copier le script'}</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#E6ECE8] dark:divide-[#1D2B23]">
            {podcastResult.segments.map((seg, idx) => {
              const isPlaying = idx === playingSegmentIdx;
              return (
                <div
                  key={idx}
                  className={`py-3.5 px-3 rounded-lg transition-colors flex items-start justify-between gap-3 ${
                    isPlaying ? 'bg-[#ECF6F0] dark:bg-[#142A20]' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                      {seg.speaker}
                    </div>
                    <p className="text-sm text-[#18261E] dark:text-[#E8EFEA] leading-relaxed">
                      {seg.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePlayPodcast(idx)}
                    aria-label={`Lire à partir de ${seg.speaker}`}
                    className="min-h-[34px] min-w-[34px] rounded-lg hover:bg-[#E1ECE5] dark:hover:bg-[#1C3227] flex items-center justify-center text-[#0E6B43] dark:text-[#D4A534] shrink-0"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {podcastResult.takeaways?.length > 0 && (
            <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
                  À retenir de l’épisode
                </div>
                <ul className="space-y-1 text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF]">
                  {podcastResult.takeaways.map((t, i) => (
                    <li key={i}>• {t}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() =>
                  onContinueInChat(
                    'culture',
                    `Prolonge le débat du podcast « ${podcastResult.episodeTitle} » en approfondissant : ${podcastResult.takeaways.join(' ; ')}`
                  )
                }
                className="min-h-[38px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#152820] text-white text-xs font-medium inline-flex items-center gap-1.5 border border-[#C9972C]/40 whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#D4A534]" />
                <span>Débattre en chat</span>
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
