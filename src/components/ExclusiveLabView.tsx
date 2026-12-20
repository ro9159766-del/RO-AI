import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Compass,
  Copy,
  Download,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Users,
  Volume2,
} from 'lucide-react';
import type { DomainModeId, UiLanguageCode } from '../types/roai';
import { getApiHeaders } from '../utils/storage';
import { PowerToolsPanel } from './PowerToolsPanel';

type ExclusiveFeatureId =
  | 'council'
  | 'futures'
  | 'mindmap'
  | 'scam_check'
  | 'roleplay'
  | 'three_levels';

interface CouncilResult {
  topicSummary: string;
  experts: Array<{
    role: string;
    stance: string;
    argument: string;
    objection: string;
  }>;
  verdict: string;
  nextStep24h: string;
}

interface FuturesResult {
  decision: string;
  scenarios: Array<{
    kind: 'optimiste' | 'realiste' | 'critique';
    title: string;
    summary: string;
    week1: string;
    month3: string;
    year1: string;
    keyAdvice: string;
  }>;
  earlySignals: string[];
}

interface MindMapBranch {
  title: string;
  summary: string;
  items: string[];
}

interface MindMapResult {
  centerTitle: string;
  centerNote: string;
  branches: MindMapBranch[];
}

interface ScamCheckResult {
  riskLevel: 'faible' | 'vigilance' | 'eleve';
  headline: string;
  explanation: string;
  redFlags: string[];
  tactics: string[];
  verifications: string[];
  suggestedReply: string;
}

interface RoleplayTurn {
  role: 'user' | 'interlocutor';
  characterRole?: string;
  text: string;
  coachFeedback?: string;
  strongerLine?: string;
}

interface ThreeLevelsResult {
  concept: string;
  child: { title: string; explanation: string; analogy: string };
  student: { title: string; explanation: string; example: string };
  expert: { title: string; explanation: string; pitfall: string };
  deepQuestion: string;
}

interface ExclusiveLabViewProps {
  uiLanguage: UiLanguageCode;
  defaultLanguageCode?: string;
  initialSuiteTab?: 'puissance' | 'reflexion';
  initialFeature?: ExclusiveFeatureId;
  initialWowFeature?: 'app_builder' | 'vision_scanner' | 'roadmap_30d' | 'podcast_script';
  onContinueInChat: (mode: DomainModeId, prompt: string) => void;
}

const FEATURES: Array<{
  id: ExclusiveFeatureId;
  index: string;
  title: string;
  subtitle: string;
  placeholder: string;
  sample: string;
  actionLabel: string;
  icon: 'users' | 'futures' | 'map' | 'shield' | 'roleplay' | 'layers';
}> = [
  {
    id: 'council',
    index: '01',
    title: 'Conseil des 3 Experts',
    subtitle: 'Trois avis opposés qui débattent pour vous',
    placeholder: 'Exposez une décision ou un dilemme important…',
    sample:
      "J'ai 500 000 FCFA d'économies. Vaut-il mieux lancer une petite boutique physique de produits locaux ou commencer 100 % en ligne sur WhatsApp et TikTok ?",
    actionLabel: 'Réunir le conseil',
    icon: 'users',
  },
  {
    id: 'futures',
    index: '02',
    title: 'Simulateur 3 Futurs',
    subtitle: 'Projeter votre choix à 1 semaine, 3 mois et 1 an',
    placeholder: 'Décrivez la décision ou le projet que vous hésitez à lancer…',
    sample:
      'Quitter mon emploi stable pour créer ma propre agence de services digitaux avec 2 clients initiaux.',
    actionLabel: 'Simuler les 3 futurs',
    icon: 'futures',
  },
  {
    id: 'mindmap',
    index: '03',
    title: 'Carte Mentale Visuelle',
    subtitle: 'Transformer tout sujet en schéma exportable',
    placeholder: 'Sujet, cours, livre ou projet à cartographier…',
    sample: "Réussir le lancement d'une coopérative agricole rentable en Afrique de l'Ouest",
    actionLabel: 'Créer la carte',
    icon: 'map',
  },
  {
    id: 'scam_check',
    index: '04',
    title: 'Bouclier Anti-Arnaque',
    subtitle: 'Détecter pièges SMS, WhatsApp et offres douteuses',
    placeholder: 'Collez ici le message suspect, l’annonce ou la proposition reçue…',
    sample:
      'Félicitations ! Vous avez gagné 1 500 000 FCFA à notre tombola nationale. Envoyez rapidement 25 000 FCFA de frais de dossier par transfert mobile avant 18h sinon votre lot sera annulé.',
    actionLabel: 'Analyser le risque',
    icon: 'shield',
  },
  {
    id: 'roleplay',
    index: '05',
    title: 'Coach de Négociation',
    subtitle: 'S’entraîner face à un interlocuteur réaliste',
    placeholder: 'Écrivez votre première phrase pour démarrer l’échange…',
    sample:
      'Bonjour, merci de me recevoir. Cela fait deux ans que je gère la clientèle et je souhaiterais discuter d’une revalorisation de mon salaire.',
    actionLabel: 'Envoyer ma réplique',
    icon: 'roleplay',
  },
  {
    id: 'three_levels',
    index: '06',
    title: 'Comprendre en 3 Niveaux',
    subtitle: 'Enfant de 10 ans, Étudiant et Expert en même temps',
    placeholder: 'Quel concept voulez-vous comprendre sous 3 angles ?',
    sample: "L'inflation monétaire et son impact sur le prix du panier quotidien",
    actionLabel: 'Expliquer en 3 niveaux',
    icon: 'layers',
  },
];

const COUNCIL_PRESETS = [
  { label: 'Stratégie & Terrain', roles: ['Le Stratège', 'Le Pragmatique de terrain', "L'Avocat du Diable"] },
  { label: 'Argent & Risque', roles: ['Investisseur', 'Conseiller financier prudent', 'Client exigeant'] },
  { label: 'Éducation & Carrière', roles: ['Mentor ambitieux', 'Recruteur réaliste', 'Économiste'] },
];

const ROLEPLAY_SCENARIOS = [
  'Négocier son salaire lors d’un entretien',
  'Convaincre un client hésitant d’acheter un produit',
  'Présenter son projet à un investisseur exigeant',
  'Demander un délai de paiement à un fournisseur',
  'Répondre à un client mécontent avec calme',
  'Passer un entretien d’embauche difficile',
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

function wrapTextLines(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (`${current} ${w}`.length <= maxChars) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = w;
        break;
      }
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function MindMapCanvas({
  map,
  selectedIdx,
  onSelectBranch,
  svgRef,
}: {
  map: MindMapResult;
  selectedIdx: number;
  onSelectBranch: (idx: number) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
}) {
  const branches = map.branches.slice(0, 6);
  const W = 920;
  const H = 560;
  const cx = W / 2;
  const cy = H / 2;
  const rx = 310;
  const ry = 188;

  const nodes = branches.map((branch, idx) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / Math.max(branches.length, 1);
    const x = cx + rx * Math.cos(angle);
    const y = cy + ry * Math.sin(angle);
    return { branch, idx, x, y, angle };
  });

  const centerLines = wrapTextLines(map.centerTitle, 18, 2);

  return (
    <div className="w-full overflow-x-auto bg-[#F8FAF8] dark:bg-[#0B1510] border border-[#DFE6E0] dark:border-[#1E2E26] rounded-xl p-2 sm:p-4">
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${W} ${H}`}
        className="w-full min-w-[640px] h-auto select-none"
        role="img"
        aria-label={`Carte mentale : ${map.centerTitle}`}
      >
        <rect x="0" y="0" width={W} height={H} rx="18" fill="#0B1611" />
        {/* Subtle decorative rings */}
        <ellipse cx={cx} cy={cy} rx="210" ry="130" fill="none" stroke="#1D3328" strokeWidth="1" strokeDasharray="4 6" />
        <ellipse cx={cx} cy={cy} rx="310" ry="188" fill="none" stroke="#182A21" strokeWidth="1" />

        {/* Curved connector paths */}
        {nodes.map(({ idx, x, y }) => {
          const isSelected = idx === selectedIdx;
          const mx = (cx + x) / 2;
          const my = (cy + y) / 2 - (y > cy ? -26 : 26);
          return (
            <path
              key={`edge_${idx}`}
              d={`M ${cx} ${cy} Q ${mx} ${my} ${x} ${y}`}
              fill="none"
              stroke={isSelected ? '#D4A534' : '#2C6E52'}
              strokeWidth={isSelected ? '3' : '2'}
              strokeLinecap="round"
            />
          );
        })}

        {/* Branch nodes */}
        {nodes.map(({ branch, idx, x, y }) => {
          const isSelected = idx === selectedIdx;
          const lines = wrapTextLines(branch.title, 20, 2);
          const boxW = 188;
          const boxH = lines.length > 1 ? 66 : 54;
          return (
            <g
              key={`node_${idx}`}
              transform={`translate(${x - boxW / 2}, ${y - boxH / 2})`}
              onClick={() => onSelectBranch(idx)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                width={boxW}
                height={boxH}
                rx="14"
                fill={isSelected ? '#0E6B43' : '#13241C'}
                stroke={isSelected ? '#E6BC5A' : '#2B4B3C'}
                strokeWidth={isSelected ? '2.2' : '1.3'}
              />
              <text
                x="14"
                y="18"
                fill="#D4A534"
                fontSize="10"
                fontWeight="700"
                fontFamily="system-ui, -apple-system, sans-serif"
              >
                0{idx + 1}
              </text>
              {lines.map((line, li) => (
                <text
                  key={li}
                  x={boxW / 2}
                  y={(lines.length > 1 ? 35 : 37) + li * 16}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="13"
                  fontWeight="600"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}

        {/* Center node */}
        <g transform={`translate(${cx}, ${cy})`}>
          <ellipse cx="0" cy="0" rx="108" ry="52" fill="#0E6B43" stroke="#E6BC5A" strokeWidth="2.5" />
          {centerLines.map((line, li) => (
            <text
              key={li}
              x="0"
              y={(centerLines.length > 1 ? -6 : 5) + li * 20}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="15"
              fontWeight="700"
              fontFamily="system-ui, -apple-system, sans-serif"
            >
              {line}
            </text>
          ))}
        </g>

        <text
          x={W - 24}
          y={H - 18}
          textAnchor="end"
          fill="#6C8577"
          fontSize="11"
          fontFamily="system-ui, -apple-system, sans-serif"
        >
          Carte mentale générée par RO AI
        </text>
      </svg>
    </div>
  );
}

export function ExclusiveLabView({
  uiLanguage,
  defaultLanguageCode = 'fr',
  initialSuiteTab = 'puissance',
  initialFeature = 'council',
  initialWowFeature = 'app_builder',
  onContinueInChat,
}: ExclusiveLabViewProps) {
  const [suiteTab, setSuiteTab] = useState<'puissance' | 'reflexion'>(initialSuiteTab);
  const [activeFeature, setActiveFeature] = useState<ExclusiveFeatureId>(initialFeature);
  useEffect(() => {
    setSuiteTab(initialSuiteTab);
  }, [initialSuiteTab]);
  useEffect(() => {
    setActiveFeature(initialFeature);
  }, [initialFeature]);
  const [prompt, setPrompt] = useState('');
  const [councilRoles, setCouncilRoles] = useState<[string, string, string]>([
    COUNCIL_PRESETS[0].roles[0],
    COUNCIL_PRESETS[0].roles[1],
    COUNCIL_PRESETS[0].roles[2],
  ]);
  const [roleplayScenario, setRoleplayScenario] = useState(ROLEPLAY_SCENARIOS[0]);
  const [roleplayTurns, setRoleplayTurns] = useState<RoleplayTurn[]>([]);
  const [selectedBranchIdx, setSelectedBranchIdx] = useState(0);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState(false);

  const [councilData, setCouncilData] = useState<CouncilResult | null>(null);
  const [futuresData, setFuturesData] = useState<FuturesResult | null>(null);
  const [mindMapData, setMindMapData] = useState<MindMapResult | null>(null);
  const [scamData, setScamData] = useState<ScamCheckResult | null>(null);
  const [levelsData, setLevelsData] = useState<ThreeLevelsResult | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const currentMeta = FEATURES.find((f) => f.id === activeFeature) ?? FEATURES[0];

  const renderIcon = (icon: (typeof FEATURES)[number]['icon'], isActive: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${
      isActive ? 'text-[#E6BC5A]' : 'text-[#0E6B43] dark:text-[#D4A534]'
    }`;
    switch (icon) {
      case 'users':
        return <Users className={cls} />;
      case 'futures':
        return <Compass className={cls} />;
      case 'map':
        return <GitBranch className={cls} />;
      case 'shield':
        return <ShieldAlert className={cls} />;
      case 'roleplay':
        return <Swords className={cls} />;
      case 'layers':
        return <Layers className={cls} />;
    }
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSpeak = async (text: string) => {
    if (!text.trim()) return;
    if (speakingText) {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      setSpeakingText(false);
      return;
    }
    setSpeakingText(true);
    try {
      const resp = await fetch('/api/voice/tts', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          text: text.slice(0, 1400),
          languageHint: defaultLanguageCode,
        }),
      });
      if (resp.ok) {
        const json = await resp.json();
        if (typeof json.audioDataUrl === 'string') {
          const audio = new Audio(json.audioDataUrl);
          audioRef.current = audio;
          audio.onended = () => setSpeakingText(false);
          audio.onerror = () => setSpeakingText(false);
          await audio.play();
          return;
        }
      }
    } catch {
      // Fallback below
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 1400));
      utter.lang = defaultLanguageCode === 'en' ? 'en-US' : 'fr-FR';
      utter.onend = () => setSpeakingText(false);
      utter.onerror = () => setSpeakingText(false);
      window.speechSynthesis.speak(utter);
    } else {
      setSpeakingText(false);
    }
  };

  const handleDownloadMindMapSvg = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ro-ai-carte-mentale.svg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadMindMapPng = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1840;
      canvas.height = 1120;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = 'ro-ai-carte-mentale.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    img.src = encoded;
  };

  const handleRun = async () => {
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3 || loading) {
      setErrorMsg('Saisissez quelques mots pour lancer cette expérience.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const payload: Record<string, unknown> = {
      feature: activeFeature,
      prompt: cleanPrompt,
      language: uiLangLabel(uiLanguage),
    };

    if (activeFeature === 'council') {
      payload.roles = councilRoles;
    } else if (activeFeature === 'roleplay') {
      payload.scenario = roleplayScenario;
      payload.history = roleplayTurns.map((t) => ({ role: t.role, text: t.text }));
    }

    try {
      const resp = await fetch('/api/ai/exclusive', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify(payload),
      });
      const json = await resp.json();
      if (!resp.ok) {
        setErrorMsg(json?.error?.message ?? 'Impossible de générer cette réponse.');
        return;
      }

      const d = json?.data ?? {};
      if (activeFeature === 'council') {
        setCouncilData(d as CouncilResult);
      } else if (activeFeature === 'futures') {
        setFuturesData(d as FuturesResult);
      } else if (activeFeature === 'mindmap') {
        setSelectedBranchIdx(0);
        setMindMapData(d as MindMapResult);
      } else if (activeFeature === 'scam_check') {
        setScamData(d as ScamCheckResult);
      } else if (activeFeature === 'three_levels') {
        setLevelsData(d as ThreeLevelsResult);
      } else if (activeFeature === 'roleplay') {
        const replyTurn: RoleplayTurn = {
          role: 'interlocutor',
          characterRole: typeof d.characterRole === 'string' ? d.characterRole : 'Interlocuteur',
          text: typeof d.reply === 'string' ? d.reply : '',
          coachFeedback: typeof d.coachFeedback === 'string' ? d.coachFeedback : undefined,
          strongerLine: typeof d.strongerLine === 'string' ? d.strongerLine : undefined,
        };
        setRoleplayTurns((prev) => [
          ...prev,
          { role: 'user', text: cleanPrompt },
          replyTurn,
        ]);
        setPrompt('');
      }
    } catch {
      setErrorMsg('Erreur réseau. Vérifiez votre connexion et réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const selectedBranch = mindMapData?.branches?.[selectedBranchIdx] ?? mindMapData?.branches?.[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
            Signature RO AI · 10 expériences exclusives
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold tracking-tight text-[#0B1611] dark:text-white text-balance">
            Ce que les autres IA ne font pas encore
          </h2>
          <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] leading-relaxed">
            Créez des mini-apps interactives hors-ligne, scannez vos photos et contrats, suivez un plan d’action 30 jours, écoutez des podcasts à 2 voix — ou réunissez un conseil d’experts, simulez 3 futurs et exportez de vraies cartes mentales.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#F1F5F2] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] self-start shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setSuiteTab('puissance')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              suiteTab === 'puissance'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            Création & Puissance
          </button>
          <button
            type="button"
            onClick={() => setSuiteTab('reflexion')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              suiteTab === 'reflexion'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            Décision & Esprit
          </button>
        </div>
      </header>

      {suiteTab === 'puissance' ? (
        <PowerToolsPanel
          uiLanguage={uiLanguage}
          defaultLanguageCode={defaultLanguageCode}
          initialFeature={initialWowFeature}
          onContinueInChat={onContinueInChat}
        />
      ) : (
        <>
          {/* Selector Navigation — clean button grid, zero pill metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {FEATURES.map((f) => {
              const isActive = f.id === activeFeature;
              return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setActiveFeature(f.id);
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

      {/* Prompt Composer */}
      <section className="space-y-4 border-t border-b border-[#E2E8E3] dark:border-[#1E2D25] py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-display font-semibold text-[#0B1611] dark:text-white">
            {currentMeta.index}. {currentMeta.title}
          </h3>
          <button
            type="button"
            onClick={() => setPrompt(currentMeta.sample)}
            className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534] hover:underline min-h-[36px]"
          >
            Essayer un exemple
          </button>
        </div>

        {/* Council Custom Roles */}
        {activeFeature === 'council' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#55695E] dark:text-[#96A99E]">Trios rapides :</span>
              {COUNCIL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setCouncilRoles([preset.roles[0], preset.roles[1], preset.roles[2]])
                  }
                  className="min-h-[34px] px-3 rounded-lg bg-[#F1F5F2] dark:bg-[#13201A] hover:bg-[#E4ECE6] dark:hover:bg-[#1A2D24] text-[#0B1611] dark:text-[#E5ECE8] font-medium transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[0, 1, 2].map((idx) => (
                <label key={idx} className="space-y-1 text-xs">
                  <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                    Expert {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={councilRoles[idx]}
                    onChange={(e) => {
                      const next: [string, string, string] = [...councilRoles] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      setCouncilRoles(next);
                    }}
                    className="w-full min-h-[40px] rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] px-3 text-sm text-[#0B1611] dark:text-white focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Roleplay Scenario Picker */}
        {activeFeature === 'roleplay' && (
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <label className="flex-1 space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Situation d’entraînement
              </span>
              <select
                value={roleplayScenario}
                onChange={(e) => {
                  setRoleplayScenario(e.target.value);
                  setRoleplayTurns([]);
                }}
                className="w-full min-h-[42px] rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] px-3 text-sm text-[#0B1611] dark:text-white"
              >
                {ROLEPLAY_SCENARIOS.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>
            </label>
            {roleplayTurns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRoleplayTurns([]);
                  setPrompt('');
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Recommencer</span>
              </button>
            )}
          </div>
        )}

        <textarea
          rows={activeFeature === 'roleplay' ? 2 : 3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={currentMeta.placeholder}
          className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] px-4 py-3 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
        />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleRun()}
            className="min-h-[44px] px-6 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#E6BC5A]" />
                <span>Analyse en cours…</span>
              </>
            ) : activeFeature === 'roleplay' ? (
              <>
                <Send className="w-4 h-4 text-[#E6BC5A]" />
                <span>{currentMeta.actionLabel}</span>
              </>
            ) : (
              <span>{currentMeta.actionLabel}</span>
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

      {/* 01. COUNCIL OF 3 EXPERTS RESULT */}
      {activeFeature === 'council' && councilData && (
        <section className="space-y-6">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
              Synthèse du débat
            </div>
            <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
              {councilData.topicSummary}
            </h4>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {councilData.experts.map((exp, idx) => (
              <article
                key={`${exp.role}_${idx}`}
                className="border-t-2 border-[#0E6B43] dark:border-[#D4A534] pt-4 space-y-3"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-[#5C7065] dark:text-[#8FA398] tabular-nums">
                    Voix 0{idx + 1}
                  </div>
                  <h5 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                    {exp.role}
                  </h5>
                </div>
                <p className="text-sm font-medium text-[#0E6B43] dark:text-[#4CD094] leading-snug">
                  « {exp.stance} »
                </p>
                <p className="text-sm text-[#2E3F35] dark:text-[#D2DDD6] leading-relaxed">
                  {exp.argument}
                </p>
                <div className="pt-2 border-t border-[#E6ECE8] dark:border-[#1D2B23] text-xs text-[#55695E] dark:text-[#9AB0A3] leading-relaxed">
                  <strong className="text-[#0B1611] dark:text-white">Objection : </strong>
                  {exp.objection}
                </div>
              </article>
            ))}
          </div>

          <div className="rounded-xl bg-[#0B1611] text-white p-5 sm:p-6 space-y-3 border border-[#C9972C]/40">
            <div className="text-xs font-medium text-[#E6BC5A]">Verdict final du conseil</div>
            <p className="text-sm sm:text-base leading-relaxed text-[#F2F5F3]">
              {councilData.verdict}
            </p>
            <div className="pt-3 border-t border-[#1E3328] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#A9C2B4]">
                <strong className="text-white">Action dans les prochaines 24 h : </strong>
                {councilData.nextStep24h}
              </div>
              <button
                type="button"
                onClick={() =>
                  onContinueInChat(
                    'general',
                    `Suite au verdict de mon Conseil des 3 Experts (« ${councilData.verdict} »), aide-moi à exécuter l'étape : ${councilData.nextStep24h}`
                  )
                }
                className="min-h-[38px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>Passer à l’action en chat</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 02. THREE FUTURES SIMULATOR RESULT */}
      {activeFeature === 'futures' && futuresData && (
        <section className="space-y-6">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
              Projection temporelle
            </div>
            <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
              {futuresData.decision}
            </h4>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {futuresData.scenarios.map((sc, idx) => {
              const borderClass =
                sc.kind === 'optimiste'
                  ? 'border-[#0E6B43]'
                  : sc.kind === 'critique'
                    ? 'border-[#B91C1C]'
                    : 'border-[#C9972C]';
              const labelClass =
                sc.kind === 'optimiste'
                  ? 'text-[#0E6B43] dark:text-[#4CD094]'
                  : sc.kind === 'critique'
                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                    : 'text-[#9A6F14] dark:text-[#E6BC5A]';
              const kindName =
                sc.kind === 'optimiste'
                  ? 'Scénario optimiste'
                  : sc.kind === 'critique'
                    ? 'Scénario critique'
                    : 'Scénario réaliste';

              return (
                <article
                  key={`${sc.kind}_${idx}`}
                  className={`border-t-2 ${borderClass} pt-4 space-y-4`}
                >
                  <div className="space-y-1">
                    <div className={`text-xs font-semibold ${labelClass}`}>{kindName}</div>
                    <h5 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                      {sc.title}
                    </h5>
                    <p className="text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF] leading-relaxed">
                      {sc.summary}
                    </p>
                  </div>

                  <ol className="space-y-3 border-l border-[#DCE4DD] dark:border-[#24362D] pl-4 text-xs sm:text-sm">
                    <li>
                      <span className="block text-[11px] font-semibold text-[#5C7065] dark:text-[#8FA398]">
                        Semaine 1
                      </span>
                      <span className="text-[#18261E] dark:text-[#E1E9E4]">{sc.week1}</span>
                    </li>
                    <li>
                      <span className="block text-[11px] font-semibold text-[#5C7065] dark:text-[#8FA398]">
                        Mois 3
                      </span>
                      <span className="text-[#18261E] dark:text-[#E1E9E4]">{sc.month3}</span>
                    </li>
                    <li>
                      <span className="block text-[11px] font-semibold text-[#5C7065] dark:text-[#8FA398]">
                        An 1
                      </span>
                      <span className="text-[#18261E] dark:text-[#E1E9E4]">{sc.year1}</span>
                    </li>
                  </ol>

                  <div className="pt-2 border-t border-[#E6ECE8] dark:border-[#1D2B23] text-xs text-[#2E3F35] dark:text-[#CBD8D0]">
                    <strong className="text-[#0B1611] dark:text-white">
                      {sc.kind === 'critique' ? 'Plan de secours : ' : 'Conseil clé : '}
                    </strong>
                    {sc.keyAdvice}
                  </div>
                </article>
              );
            })}
          </div>

          {futuresData.earlySignals?.length > 0 && (
            <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-5 space-y-2.5">
              <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
                Signaux précoces à surveiller dès maintenant
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm text-[#394C41] dark:text-[#C5D3CB]">
                {futuresData.earlySignals.map((sig, i) => (
                  <li key={i} className="leading-relaxed">
                    <span className="font-semibold text-[#0E6B43] dark:text-[#D4A534] mr-1.5">
                      0{i + 1}.
                    </span>
                    {sig}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 03. INTERACTIVE EXPORTABLE MIND MAP RESULT */}
      {activeFeature === 'mindmap' && mindMapData && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
                Cliquez sur une branche pour l’explorer
              </div>
              <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
                {mindMapData.centerTitle}
              </h4>
              <p className="text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF]">
                {mindMapData.centerNote}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadMindMapPng}
                className="min-h-[38px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>Télécharger PNG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMindMapSvg}
                className="min-h-[38px] px-4 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Télécharger SVG</span>
              </button>
            </div>
          </div>

          <MindMapCanvas
            map={mindMapData}
            selectedIdx={selectedBranchIdx}
            onSelectBranch={setSelectedBranchIdx}
            svgRef={svgRef}
          />

          {selectedBranch && (
            <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
                  Branche 0{selectedBranchIdx + 1} · {selectedBranch.title}
                </div>
                <p className="text-sm text-[#1F3027] dark:text-[#DDE7E1] leading-relaxed">
                  {selectedBranch.summary}
                </p>
                <ul className="space-y-1 text-xs sm:text-sm text-[#4A5D52] dark:text-[#A9B8AF]">
                  {selectedBranch.items.map((it, i) => (
                    <li key={i}>• {it}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() =>
                  onContinueInChat(
                    'etudes',
                    `Approfondis la branche « ${selectedBranch.title} » de ma carte mentale sur « ${mindMapData.centerTitle} » (${selectedBranch.items.join(', ')}). Donne-moi un plan concret.`
                  )
                }
                className="min-h-[38px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#152820] text-white text-xs font-medium inline-flex items-center gap-1.5 border border-[#C9972C]/40 whitespace-nowrap shrink-0"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#D4A534]" />
                <span>Approfondir en chat</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* 04. ANTI-SCAM SHIELD RESULT */}
      {activeFeature === 'scam_check' && scamData && (
        <section className="space-y-6">
          <div
            className={`rounded-xl p-5 border flex items-start gap-3 ${
              scamData.riskLevel === 'eleve'
                ? 'bg-[#FEF2F2] dark:bg-[#2A1215] border-[#DC2626]/40 text-[#991B1B] dark:text-[#FCA5A5]'
                : scamData.riskLevel === 'vigilance'
                  ? 'bg-[#FFFBEB] dark:bg-[#29200E] border-[#C9972C]/50 text-[#7C4A03] dark:text-[#FCD34D]'
                  : 'bg-[#F0FAF4] dark:bg-[#10261B] border-[#0E6B43]/40 text-[#0E5234] dark:text-[#6EE7B7]'
            }`}
          >
            {scamData.riskLevel === 'faible' ? (
              <ShieldCheck className="w-6 h-6 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="text-xs font-semibold">
                {scamData.riskLevel === 'eleve'
                  ? 'Signaux d’arnaque élevés'
                  : scamData.riskLevel === 'vigilance'
                    ? 'Vigilance recommandée'
                    : 'Peu de signaux suspects détectés'}
              </div>
              <h4 className="text-lg font-display font-bold">{scamData.headline}</h4>
              <p className="text-sm leading-relaxed opacity-90">{scamData.explanation}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-2 border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4">
              <h5 className="text-sm font-display font-bold text-[#0B1611] dark:text-white">
                Drapeaux rouges repérés
              </h5>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#394C41] dark:text-[#CBD8D0]">
                {scamData.redFlags.map((flag, i) => (
                  <li key={i}>• {flag}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4">
              <h5 className="text-sm font-display font-bold text-[#0B1611] dark:text-white">
                Techniques de manipulation
              </h5>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#394C41] dark:text-[#CBD8D0]">
                {scamData.tactics.map((t, i) => (
                  <li key={i}>• {t}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4">
              <h5 className="text-sm font-display font-bold text-[#0B1611] dark:text-white">
                Vérifications immédiates
              </h5>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#394C41] dark:text-[#CBD8D0]">
                {scamData.verifications.map((v, i) => (
                  <li key={i}>• {v}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                Réponse prête à copier-coller
              </span>
              <button
                type="button"
                onClick={() => void handleCopyText(scamData.suggestedReply, 'scam')}
                className="min-h-[34px] px-3 rounded-lg border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5"
              >
                {copiedKey === 'scam' ? <Check className="w-3.5 h-3.5 text-[#0E6B43]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'scam' ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            <p className="text-sm text-[#0B1611] dark:text-[#EDF2EF] leading-relaxed italic">
              « {scamData.suggestedReply} »
            </p>
          </div>
        </section>
      )}

      {/* 05. LIVE NEGOTIATION & ROLEPLAY HISTORY */}
      {activeFeature === 'roleplay' && roleplayTurns.length > 0 && (
        <section className="space-y-5">
          {roleplayTurns.map((turn, idx) => (
            <div
              key={idx}
              className={`space-y-2 ${
                turn.role === 'user'
                  ? 'pl-8 sm:pl-20 text-right'
                  : 'pr-2 sm:pr-10 border-l-2 border-[#0E6B43] dark:border-[#D4A534] pl-4'
              }`}
            >
              <div className="text-[11px] font-medium text-[#5C7065] dark:text-[#8FA398]">
                {turn.role === 'user' ? 'Vous' : turn.characterRole || 'Interlocuteur'}
              </div>
              <p
                className={`inline-block text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white px-4 py-2.5 rounded-xl text-left'
                    : 'text-[#0B1611] dark:text-[#F0F4F1]'
                }`}
              >
                {turn.text}
              </p>

              {turn.role === 'interlocutor' && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleSpeak(turn.text)}
                    className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534] hover:underline inline-flex items-center gap-1"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{speakingText ? 'Arrêter' : 'Écouter la réplique'}</span>
                  </button>
                </div>
              )}

              {turn.coachFeedback && (
                <div className="mt-2 pt-2 border-t border-[#E6ECE8] dark:border-[#1D2B23] text-xs space-y-1.5 text-[#3B4F43] dark:text-[#BACAC0]">
                  <p>
                    <strong className="text-[#0B1611] dark:text-white">Conseil du coach : </strong>
                    {turn.coachFeedback}
                  </p>
                  {turn.strongerLine && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="italic">
                        Suggestion : « {turn.strongerLine} »
                      </span>
                      <button
                        type="button"
                        onClick={() => setPrompt(turn.strongerLine ?? '')}
                        className="text-[#0E6B43] dark:text-[#D4A534] font-medium hover:underline"
                      >
                        Utiliser cette phrase
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* 06. THREE LEVELS EXPLANATION RESULT */}
      {activeFeature === 'three_levels' && levelsData && (
        <section className="space-y-6">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
              Trois profondeurs de compréhension
            </div>
            <h4 className="text-xl font-display font-bold text-[#0B1611] dark:text-white">
              {levelsData.concept}
            </h4>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <article className="border-t-2 border-[#4CD094] pt-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#0E6B43] dark:text-[#4CD094]">
                Niveau 1 · Comme à 10 ans
              </div>
              <h5 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                {levelsData.child.title}
              </h5>
              <p className="text-sm text-[#2E3F35] dark:text-[#D2DDD6] leading-relaxed">
                {levelsData.child.explanation}
              </p>
              <p className="text-xs text-[#55695E] dark:text-[#9AB0A3] pt-2 border-t border-[#E6ECE8] dark:border-[#1D2B23]">
                <strong className="text-[#0B1611] dark:text-white">Image mentale : </strong>
                {levelsData.child.analogy}
              </p>
            </article>

            <article className="border-t-2 border-[#C9972C] pt-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#9A6F14] dark:text-[#E6BC5A]">
                Niveau 2 · Étudiant & pratique
              </div>
              <h5 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                {levelsData.student.title}
              </h5>
              <p className="text-sm text-[#2E3F35] dark:text-[#D2DDD6] leading-relaxed">
                {levelsData.student.explanation}
              </p>
              <p className="text-xs text-[#55695E] dark:text-[#9AB0A3] pt-2 border-t border-[#E6ECE8] dark:border-[#1D2B23]">
                <strong className="text-[#0B1611] dark:text-white">Exemple concret : </strong>
                {levelsData.student.example}
              </p>
            </article>

            <article className="border-t-2 border-[#0B1611] dark:border-[#F2F5F3] pt-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
                Niveau 3 · Expert & terrain
              </div>
              <h5 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                {levelsData.expert.title}
              </h5>
              <p className="text-sm text-[#2E3F35] dark:text-[#D2DDD6] leading-relaxed">
                {levelsData.expert.explanation}
              </p>
              <p className="text-xs text-[#55695E] dark:text-[#9AB0A3] pt-2 border-t border-[#E6ECE8] dark:border-[#1D2B23]">
                <strong className="text-[#0B1611] dark:text-white">Piège à éviter : </strong>
                {levelsData.expert.pitfall}
              </p>
            </article>
          </div>

          <div className="border-t border-[#E2E8E3] dark:border-[#1E2D25] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#0B1611] dark:text-[#EDF2EF]">
              <strong className="text-[#0E6B43] dark:text-[#D4A534]">Pour aller plus loin : </strong>
              {levelsData.deepQuestion}
            </p>
            <button
              type="button"
              onClick={() =>
                onContinueInChat('etudes', levelsData.deepQuestion)
              }
              className="min-h-[38px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#E6BC5A]" />
              <span>Explorer cette question</span>
            </button>
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
