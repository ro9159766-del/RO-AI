import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Brain,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileAudio,
  FileText,
  Globe,
  Languages,
  Loader2,
  MapPin,
  Megaphone,
  MessageSquare,
  Mic,
  Navigation,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { DomainModeId, UiLanguageCode } from '../types/roai';
import { getApiHeaders } from '../utils/storage';
import { MarkdownMessage } from './MarkdownMessage';

type AiToolId =
  | 'translate'
  | 'transform'
  | 'url_summary'
  | 'maps_search'
  | 'code'
  | 'social_post'
  | 'reasoning'
  | 'audio_transcribe';

interface AiSourceLink {
  url: string;
  title?: string;
}

interface AiPlaceResult {
  name?: string;
  url: string;
  reviewSnippets?: string[];
}

export type AiToolIdExport = AiToolId;

interface AiToolsLabViewProps {
  uiLanguage: UiLanguageCode;
  defaultLanguageCode?: string;
  initialTool?: AiToolId;
  onContinueInChat: (mode: DomainModeId, prompt: string) => void;
}

const TARGET_LANGUAGES = [
  'Français',
  'English',
  'Español',
  'Português',
  'العربية (Arabe)',
  'Swahili',
  'Wolof',
  'Bambara',
  'Haoussa',
  'Yoruba',
  'Lingala',
  'Fon',
  'Peul (Fulfulde)',
  'Mooré',
  'Amharique',
  'Zoulou',
  'Chinois (Mandarin)',
  'Hindi',
  'Allemand',
  'Italien',
];

const TRANSFORM_ACTIONS = [
  { id: 'resume', label: 'Résumé court' },
  { id: 'points_cles', label: 'Points clés' },
  { id: 'corriger', label: 'Corriger & améliorer' },
  { id: 'simplifier', label: 'Simplifier' },
  { id: 'email_pro', label: 'Email professionnel' },
  { id: 'plan_action', label: "Plan d'action" },
  { id: 'reformuler', label: 'Reformuler' },
];

const CODE_ACTIONS = [
  { id: 'generer', label: 'Générer du code' },
  { id: 'expliquer', label: 'Expliquer' },
  { id: 'corriger', label: 'Corriger / Débugger' },
  { id: 'convertir', label: 'Convertir' },
];

const CODE_LANGUAGES = [
  'Python',
  'JavaScript / TypeScript',
  'HTML / CSS',
  'SQL',
  'PHP',
  'Dart / Flutter',
  'Bash',
];

const SOCIAL_PLATFORMS = [
  'WhatsApp Business',
  'TikTok (script vidéo)',
  'Facebook',
  'Instagram',
  'YouTube (description + titre)',
  'LinkedIn',
];

const SOCIAL_TONES = [
  'professionnel et engageant',
  'chaleureux et proche du client',
  'dynamique et vendeur',
  'éducatif et clair',
];

const TRANSLATE_TONES = [
  'naturel et fidèle',
  'formel et respectueux',
  'simple et accessible',
  'commercial et persuasif',
];

const TOOLS_META: Array<{
  id: AiToolId;
  title: string;
  subtitle: string;
  placeholder: string;
  sample: string;
  icon: 'languages' | 'text' | 'globe' | 'map' | 'code' | 'social' | 'brain' | 'audio';
}> = [
  {
    id: 'translate',
    title: 'Traducteur IA',
    subtitle: '20+ langues mondiales & africaines',
    placeholder: 'Collez le texte à traduire…',
    sample: 'Bonjour, nous livrons partout en ville dès aujourd’hui. Contactez-nous pour commander.',
    icon: 'languages',
  },
  {
    id: 'transform',
    title: 'Résumeur & Correcteur',
    subtitle: 'Résumer, corriger, email pro, plan',
    placeholder: 'Collez un texte long, un brouillon ou des notes…',
    sample:
      'Bonjour monsieur je vous ecris pour demander un rendez vous la semaine prochaine afin de discuter du partenariat pour notre cooperative agricole et presenter nos produits bio.',
    icon: 'text',
  },
  {
    id: 'url_summary',
    title: 'Analyse de lien web',
    subtitle: 'Lire & résumer une page URL',
    placeholder: 'Ajoutez une consigne (optionnel) : ex. extrais les chiffres clés…',
    sample: 'Résume cette page et liste les informations essentielles.',
    icon: 'globe',
  },
  {
    id: 'maps_search',
    title: 'Lieux & Google Maps',
    subtitle: 'Trouver services & adresses réels',
    placeholder: 'Ex. pharmacies ouvertes à Dakar, universités à Abidjan, banques à Douala…',
    sample: 'Quelles sont les bibliothèques et centres culturels connus à Dakar ?',
    icon: 'map',
  },
  {
    id: 'code',
    title: 'Assistant Code',
    subtitle: 'Générer, expliquer, corriger, convertir',
    placeholder: 'Décrivez la fonction à créer ou collez votre code…',
    sample: 'Crée une fonction qui calcule le prix total TTC avec remise et livraison gratuite dès 25 000.',
    icon: 'code',
  },
  {
    id: 'social_post',
    title: 'Posts & Pubs IA',
    subtitle: 'WhatsApp, TikTok, Facebook, YouTube',
    placeholder: 'Décrivez votre produit, service, événement ou message…',
    sample: 'Lancement de notre boutique de jus naturels bissap et gingembre frais sans conservateurs, promo -15 % ce week-end.',
    icon: 'social',
  },
  {
    id: 'reasoning',
    title: 'Raisonnement avancé',
    subtitle: 'Analyse étape par étape & décisions',
    placeholder: 'Posez un problème complexe (budget, stratégie, technique, projet)…',
    sample:
      'Comment organiser un petit budget de 300 000 FCFA pour lancer un service de livraison locale rentable en 30 jours ?',
    icon: 'brain',
  },
  {
    id: 'audio_transcribe',
    title: 'Transcription Audio',
    subtitle: 'Micro ou fichier audio en texte',
    placeholder: '',
    sample: '',
    icon: 'audio',
  },
];

function uiLangToName(code: UiLanguageCode): string {
  switch (code) {
    case 'en':
      return 'English';
    case 'es':
      return 'Español';
    case 'pt':
      return 'Português';
    case 'ar':
      return 'العربية (Arabe)';
    case 'fr':
    default:
      return 'Français';
  }
}

export function AiToolsLabView({
  uiLanguage,
  defaultLanguageCode = 'fr',
  initialTool = 'translate',
  onContinueInChat,
}: AiToolsLabViewProps) {
  const [activeTool, setActiveTool] = useState<AiToolId>(initialTool);
  useEffect(() => {
    setActiveTool(initialTool);
  }, [initialTool]);
  const [inputText, setInputText] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [targetLang, setTargetLang] = useState<string>(() =>
    uiLanguage === 'en' ? 'Français' : uiLangToName(uiLanguage) === 'Français' ? 'English' : uiLangToName(uiLanguage)
  );
  const [translateTone, setTranslateTone] = useState(TRANSLATE_TONES[0]);
  const [transformAction, setTransformAction] = useState(TRANSFORM_ACTIONS[0].id);
  const [codeAction, setCodeAction] = useState(CODE_ACTIONS[0].id);
  const [codeLang, setCodeLang] = useState(CODE_LANGUAGES[0]);
  const [socialPlatform, setSocialPlatform] = useState(SOCIAL_PLATFORMS[0]);
  const [socialTone, setSocialTone] = useState(SOCIAL_TONES[0]);
  const [thinkingLevel, setThinkingLevel] = useState<'low' | 'medium' | 'high'>('high');

  // Optional geolocation for Maps grounding
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);

  // Result state
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultText, setResultText] = useState('');
  const [sources, setSources] = useState<AiSourceLink[]>([]);
  const [places, setPlaces] = useState<AiPlaceResult[]>([]);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Audio recording / upload state
  const [isRecording, setIsRecording] = useState(false);
  const [audioStatus, setAudioStatus] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      window.speechSynthesis?.cancel();
    };
  }, []);

  const meta = TOOLS_META.find((t) => t.id === activeTool) ?? TOOLS_META[0];

  const renderIcon = (icon: (typeof TOOLS_META)[number]['icon'], active: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${active ? 'text-[#E6BC5A]' : 'text-[#0E6B43] dark:text-[#D4A534]'}`;
    switch (icon) {
      case 'languages':
        return <Languages className={cls} />;
      case 'text':
        return <FileText className={cls} />;
      case 'globe':
        return <Globe className={cls} />;
      case 'map':
        return <MapPin className={cls} />;
      case 'code':
        return <Code2 className={cls} />;
      case 'social':
        return <Megaphone className={cls} />;
      case 'brain':
        return <Brain className={cls} />;
      case 'audio':
        return <FileAudio className={cls} />;
    }
  };

  const handleSelectTool = (id: AiToolId) => {
    setActiveTool(id);
    setErrorMsg(null);
    setSources([]);
    setPlaces([]);
    setCopied(false);
    setAudioStatus(null);
    if (id === 'translate') {
      setTargetLang(uiLanguage === 'en' ? 'Français' : 'English');
    } else {
      setTargetLang(uiLangToName(uiLanguage));
    }
  };

  const handleRequestLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg("La géolocalisation n'est pas disponible sur ce navigateur.");
      return;
    }
    setLocLoading(true);
    setErrorMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocLoading(false);
      },
      () => {
        setErrorMsg("Autorisation de position refusée ou indisponible. Précisez la ville dans votre recherche.");
        setLocLoading(false);
      },
      { timeout: 10_000 }
    );
  };

  const handleRunTool = async () => {
    if (activeTool === 'audio_transcribe' || loading) return;

    const cleanInput = inputText.trim();
    const cleanUrl = targetUrl.trim();
    if (activeTool === 'url_summary') {
      if (!cleanUrl) {
        setErrorMsg('Veuillez coller une adresse web commençant par https://');
        return;
      }
    } else if (cleanInput.length < 2) {
      setErrorMsg('Veuillez saisir votre texte ou votre demande.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setResultText('');
    setSources([]);
    setPlaces([]);
    setCopied(false);

    const payload: Record<string, unknown> = {
      tool: activeTool,
      input: activeTool === 'url_summary' ? (cleanInput || cleanUrl) : cleanInput,
      targetLang,
    };

    if (activeTool === 'url_summary') {
      payload.url = cleanUrl;
    } else if (activeTool === 'maps_search' && coords) {
      payload.latitude = coords.lat;
      payload.longitude = coords.lng;
    } else if (activeTool === 'translate') {
      payload.option = translateTone;
    } else if (activeTool === 'transform') {
      payload.option = transformAction;
    } else if (activeTool === 'code') {
      payload.option = codeAction;
      payload.secondary = codeLang;
    } else if (activeTool === 'social_post') {
      payload.option = socialTone;
      payload.secondary = socialPlatform;
    } else if (activeTool === 'reasoning') {
      payload.thinkingLevel = thinkingLevel;
    }

    try {
      const resp = await fetch('/api/ai/tool', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data?.error?.message ?? 'Impossible de traiter votre demande.');
        return;
      }
      setResultText(typeof data.text === 'string' ? data.text : '');
      setSources(Array.isArray(data.sources) ? (data.sources as AiSourceLink[]) : []);
      setPlaces(Array.isArray(data.places) ? (data.places as AiPlaceResult[]) : []);
    } catch {
      setErrorMsg('Erreur réseau. Vérifiez votre connexion et réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const transcribeAudioBlob = async (blob: Blob, mimeOverride?: string) => {
    setLoading(true);
    setErrorMsg(null);
    setAudioStatus('Transcription audio en cours…');
    setResultText('');
    setSources([]);
    setPlaces([]);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = typeof reader.result === 'string' ? reader.result : '';
          const idx = res.indexOf(',');
          resolve(idx >= 0 ? res.slice(idx + 1) : res);
        };
        reader.onerror = () => reject(new Error('Lecture du fichier audio impossible.'));
        reader.readAsDataURL(blob);
      });

      const mimeType = (mimeOverride || blob.type || 'audio/webm').split(';')[0].trim().toLowerCase();
      const resp = await fetch('/api/voice/transcribe', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          audio: { mimeType, data: base64 },
          languageHint: defaultLanguageCode,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data?.error?.message ?? 'Impossible de transcrire cet audio.');
        setAudioStatus(null);
        return;
      }
      const text = typeof data.text === 'string' ? data.text.trim() : '';
      setResultText(text);
      setInputText(text);
      setAudioStatus(text ? 'Transcription terminée ! Vous pouvez la résumer ou la traduire.' : 'Aucun texte détecté.');
    } catch {
      setErrorMsg('Erreur lors de la lecture ou de la transcription audio.');
      setAudioStatus(null);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg("L'enregistrement micro n'est pas disponible sur ce navigateur.");
      return;
    }
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          void transcribeAudioBlob(blob, recorder.mimeType || 'audio/webm');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setAudioStatus('Enregistrement en cours… Cliquez sur Arrêter quand vous avez fini.');
    } catch {
      setErrorMsg("Autorisation microphone refusée. Vous pouvez aussi importer un fichier audio.");
    }
  };

  const handleAudioFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void transcribeAudioBlob(file, file.type);
  };

  const handleCopy = async () => {
    if (!resultText) return;
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const handleSpeakResult = async () => {
    if (!resultText) return;
    if (speaking) {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      return;
    }

    setSpeaking(true);
    try {
      const resp = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          text: resultText.slice(0, 1400),
          languageHint: defaultLanguageCode,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (typeof data.audioDataUrl === 'string') {
          const audio = new Audio(data.audioDataUrl);
          audioRef.current = audio;
          audio.onended = () => setSpeaking(false);
          audio.onerror = () => setSpeaking(false);
          await audio.play();
          return;
        }
      }
    } catch {
      // Fallback to browser TTS below
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(resultText.slice(0, 1400));
      utter.lang = defaultLanguageCode === 'en' ? 'en-US' : 'fr-FR';
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeaking(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="space-y-1.5 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-5">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
          <Sparkles className="w-4 h-4" />
          <span>Suite IA tout-en-un · 8 outils intégrés</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0B1611] dark:text-white text-balance">
          Outils IA RO AI
        </h2>
        <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
          Traduction multilingue, résumé & correction, analyse de pages web, recherche Google Maps, assistant code, posts réseaux, raisonnement avancé et transcription audio.
        </p>
      </div>

      {/* Tool Selector Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {TOOLS_META.map((tool) => {
          const active = tool.id === activeTool;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleSelectTool(tool.id)}
              className={`p-3 rounded-2xl border text-left transition-colors space-y-1 ${
                active
                  ? 'bg-[#0B1611] text-white border-[#C9972C]'
                  : 'bg-white dark:bg-[#111915] border-[#DFE6E0] dark:border-[#1F2D25] hover:border-[#0E6B43]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {renderIcon(tool.icon, active)}
                {active && (
                  <span className="text-[11px] font-medium text-[#4CD094]">Actif</span>
                )}
              </div>
              <div
                className={`text-sm font-display font-semibold truncate ${
                  active ? 'text-white' : 'text-[#0B1611] dark:text-white'
                }`}
              >
                {tool.title}
              </div>
              <p
                className={`text-[11px] leading-snug line-clamp-1 ${
                  active ? 'text-[#C2D0C8]' : 'text-[#596D62] dark:text-[#96A99E]'
                }`}
              >
                {tool.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Tool Workspace */}
      <div className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-display font-semibold text-[#0B1611] dark:text-white">
            {meta.title}
          </div>
          {meta.sample && (
            <button
              type="button"
              onClick={() => {
                setInputText(meta.sample);
                if (activeTool === 'url_summary' && !targetUrl) {
                  setTargetUrl('https://fr.wikipedia.org/wiki/Intelligence_artificielle');
                }
              }}
              className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534] hover:underline"
            >
              Remplir un exemple
            </button>
          )}
        </div>

        {/* Specific Controls */}
        {activeTool === 'translate' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Traduire vers
              </span>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {TARGET_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Ton de traduction
              </span>
              <select
                value={translateTone}
                onChange={(e) => setTranslateTone(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {TRANSLATE_TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {activeTool === 'transform' && (
          <div className="flex flex-wrap gap-2">
            {TRANSFORM_ACTIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setTransformAction(a.id)}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                  transformAction === a.id
                    ? 'bg-[#0E6B43] text-white border-[#0E6B43]'
                    : 'bg-[#FAFBF9] dark:bg-[#0D1511] border-[#DCE4DD] dark:border-[#223229] text-[#15241C] dark:text-[#DCE6DF]'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}

        {activeTool === 'url_summary' && (
          <label className="block space-y-1 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              Lien web à lire (URL https://)
            </span>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://exemple.com/article"
              className="w-full min-h-[42px] rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
            />
          </label>
        )}

        {activeTool === 'maps_search' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2EAE3] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 py-2.5 text-xs">
            <span className="text-[#43564B] dark:text-[#A5B7AC]">
              {coords
                ? `Position active (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}) pour des résultats proches.`
                : 'Précisez une ville dans la recherche ou activez votre position GPS.'}
            </span>
            <button
              type="button"
              disabled={locLoading}
              onClick={handleRequestLocation}
              className="min-h-[34px] px-3 rounded-lg bg-[#0B1611] dark:bg-[#0E6B43] text-white font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Navigation className="w-3.5 h-3.5 text-[#E6BC5A]" />
              <span>{locLoading ? 'Localisation…' : coords ? 'Mettre à jour' : 'Ma position'}</span>
            </button>
          </div>
        )}

        {activeTool === 'code' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">Action</span>
              <select
                value={codeAction}
                onChange={(e) => setCodeAction(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {CODE_ACTIONS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Langage
              </span>
              <select
                value={codeLang}
                onChange={(e) => setCodeLang(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {CODE_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {activeTool === 'social_post' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Plateforme
              </span>
              <select
                value={socialPlatform}
                onChange={(e) => setSocialPlatform(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">Ton</span>
              <select
                value={socialTone}
                onChange={(e) => setSocialTone(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {SOCIAL_TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {activeTool === 'reasoning' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-[#43564B] dark:text-[#A5B7AC] mr-1">
              Profondeur de réflexion :
            </span>
            {(
              [
                { id: 'low', label: 'Rapide' },
                { id: 'medium', label: 'Équilibrée' },
                { id: 'high', label: 'Approfondie' },
              ] as const
            ).map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => setThinkingLevel(lvl.id)}
                className={`min-h-[34px] px-3 rounded-xl font-medium border transition-colors ${
                  thinkingLevel === lvl.id
                    ? 'bg-[#0E6B43] text-white border-[#0E6B43]'
                    : 'bg-[#FAFBF9] dark:bg-[#0D1511] border-[#DCE4DD] dark:border-[#223229] text-[#15241C] dark:text-[#DCE6DF]'
                }`}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        )}

        {activeTool === 'audio_transcribe' ? (
          <div className="rounded-xl border border-dashed border-[#C7D5CA] dark:border-[#273B30] bg-[#FAFBF9] dark:bg-[#0D1511] p-5 text-center space-y-3">
            <p className="text-xs sm:text-sm text-[#43564B] dark:text-[#A5B7AC]">
              Enregistrez un mémo vocal directement ou importez un fichier audio (MP3, WAV, M4A, OGG, WebM · max ~4,5 Mo).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleToggleRecording()}
                className={`min-h-[42px] px-5 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                  isRecording
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                    : 'bg-[#0E6B43] hover:bg-[#128051] text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Arrêter et transcrire</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-[#E6BC5A]" />
                    <span>Enregistrer au micro</span>
                  </>
                )}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={loading || isRecording}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-white dark:bg-[#111915] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-2"
              >
                <FileAudio className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534]" />
                <span>Importer un fichier audio</span>
              </button>
            </div>
            {audioStatus && (
              <p className="text-xs font-medium text-[#0E6B43] dark:text-[#4CD094]">
                {audioStatus}
              </p>
            )}
          </div>
        ) : (
          <>
            <textarea
              rows={activeTool === 'url_summary' ? 2 : 4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={meta.placeholder}
              className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 py-2.5 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
            />

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRunTool()}
                className="min-h-[42px] px-5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#E6BC5A]" />
                    <span>Traitement IA en cours…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#E6BC5A]" />
                    <span>Lancer {meta.title}</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-4 py-3 text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5] space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <p>{errorMsg}</p>
            </div>
            {activeTool === 'maps_search' && inputText.trim().length >= 2 && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(inputText.trim())}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] text-white text-xs font-medium"
              >
                <MapPin className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>Ouvrir la recherche sur Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Result Area */}
      {resultText && (
        <div className="rounded-2xl border border-[#DFE6E0] dark:border-[#1E2C24] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3">
            <span className="text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]">
              Résultat · {meta.title}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[36px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#0E6B43]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSpeakResult()}
                className="min-h-[36px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#0E6B43] dark:text-[#D4A534]" />
                <span>{speaking ? 'Arrêter' : 'Écouter'}</span>
              </button>
              {activeTool === 'audio_transcribe' && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTool('transform');
                    setTransformAction('resume');
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-[#0E6B43] text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-[#E6BC5A]" />
                  <span>Résumer</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onContinueInChat(
                    activeTool === 'social_post' ? 'commerce' : activeTool === 'translate' ? 'langues' : 'general',
                    `Suite à ce résultat (${meta.title}) :\n\n${resultText.slice(0, 1500)}\n\nAide-moi à l'approfondir.`
                  )
                }
                className="min-h-[36px] px-3 rounded-xl bg-[#0B1611] dark:bg-[#152820] text-white text-xs font-medium inline-flex items-center gap-1.5 border border-[#C9972C]/40"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#D4A534]" />
                <span>Continuer en chat</span>
              </button>
            </div>
          </div>

          <div className="text-sm text-[#0B1611] dark:text-[#EAF0EC] leading-relaxed">
            <MarkdownMessage content={resultText} />
          </div>

          {places.length > 0 && (
            <div className="pt-3 border-t border-[#EBF0EC] dark:border-[#1B2821] space-y-2.5">
              <div className="text-xs font-semibold text-[#0B1611] dark:text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0E6B43] dark:text-[#D4A534]" />
                <span>Lieux trouvés sur Google Maps</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {places.map((p) => (
                  <a
                    key={p.url}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] p-3 hover:border-[#0E6B43] transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0E6B43] dark:text-[#4CD094]">
                      <span className="truncate">{p.name || 'Ouvrir sur Google Maps'}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </div>
                    {p.reviewSnippets && p.reviewSnippets[0] && (
                      <p className="text-[11px] text-[#596D62] dark:text-[#96A99E] line-clamp-2">
                        « {p.reviewSnippets[0]} »
                      </p>
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}

          {sources.length > 0 && activeTool !== 'maps_search' && (
            <div className="pt-3 border-t border-[#EBF0EC] dark:border-[#1B2821] space-y-2">
              <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
                Sources consultées
              </div>
              <div className="flex flex-wrap gap-2">
                {sources.map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-[#0E6B43] dark:text-[#4CD094] hover:underline max-w-full"
                  >
                    <span className="truncate max-w-[260px]">{s.title || s.url}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
