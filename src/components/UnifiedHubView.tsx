import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Compass,
  Globe,
  Mic,
  Search,
  Settings,
  Sparkles,
  Video,
  Wrench,
} from 'lucide-react';
import type {
  Conversation,
  CurrencyCode,
  DomainModeId,
  PublicAppConfig,
  RoUserSettings,
  UiLanguageCode,
} from '../types/roai';
import { AfricanNewsView } from './AfricanNewsView';
import { AgricultureStudio } from './AgricultureStudio';
import { AiToolsLabView, type AiToolIdExport } from './AiToolsLabView';
import { CommerceToolbox } from './CommerceToolbox';
import { ConcoursQuizStudio } from './ConcoursQuizStudio';
import { DomainsDirectory } from './DomainsDirectory';
import { ExclusiveLabView } from './ExclusiveLabView';
import { LanguagesHub } from './LanguagesHub';
import { RedactionStudio } from './RedactionStudio';
import { SettingsView } from './SettingsView';
import { VisualStudioView } from './VisualStudioView';

type HubTarget =
  | { kind: 'overview' }
  | {
      kind: 'exclusive';
      suiteTab: 'puissance' | 'reflexion';
      feature?: 'council' | 'futures' | 'mindmap' | 'scam_check' | 'roleplay' | 'three_levels';
      wowFeature?: 'app_builder' | 'vision_scanner' | 'roadmap_30d' | 'podcast_script';
      label: string;
    }
  | { kind: 'ai_tool'; tool: AiToolIdExport; label: string }
  | { kind: 'studio'; mediaTab: 'image' | 'video'; label: string }
  | { kind: 'domaines'; label: string }
  | { kind: 'actualites'; label: string }
  | { kind: 'langues'; label: string }
  | { kind: 'settings'; label: string }
  | { kind: 'mini_redaction'; label: string }
  | { kind: 'mini_commerce'; label: string }
  | { kind: 'mini_agro'; label: string }
  | { kind: 'mini_quiz'; mode: DomainModeId; label: string }
  | { kind: 'voice' }
  | { kind: 'chat' };

interface HubEntry {
  id: string;
  title: string;
  desc: string;
  target: HubTarget;
  enabled?: boolean;
}

interface HubCategory {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  icon: 'sparkles' | 'compass' | 'wrench' | 'video' | 'briefcase' | 'globe' | 'settings';
  items: HubEntry[];
}

interface UnifiedHubViewProps {
  uiLanguage: UiLanguageCode;
  activeMode: DomainModeId;
  activeLanguageCode: string;
  studioDraftPrompt: string;
  theme: 'light' | 'dark';
  settings: RoUserSettings;
  appConfig: PublicAppConfig;
  conversations: Conversation[];
  onToggleTheme: () => void;
  onUpdateSettings: (partial: Partial<RoUserSettings>) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onConfigUpdated: (config: PublicAppConfig) => void;
  onClearAllLocalData: () => void;
  onImportConversations?: (next: Conversation[]) => void;
  onLaunchChat: (mode: DomainModeId, prompt?: string) => void;
  onLaunchLanguage: (languageCode: string, prompt?: string) => void;
  onOpenVoiceModal: () => void;
  onOpenChatTab: () => void;
}

export function UnifiedHubView({
  uiLanguage,
  activeMode,
  activeLanguageCode,
  studioDraftPrompt,
  theme,
  settings,
  appConfig,
  conversations,
  onToggleTheme,
  onUpdateSettings,
  onChangeCurrency,
  onConfigUpdated,
  onClearAllLocalData,
  onImportConversations,
  onLaunchChat,
  onLaunchLanguage,
  onOpenVoiceModal,
  onOpenChatTab,
}: UnifiedHubViewProps) {
  const [target, setTarget] = useState<HubTarget>({ kind: 'overview' });
  const [searchQuery, setSearchQuery] = useState('');

  const categories = useMemo<HubCategory[]>(() => {
    const raw: HubCategory[] = [
      {
        id: 'puissance',
        index: '01',
        title: 'Création & Puissance',
        subtitle: 'Outils exclusifs pour bâtir, scanner et agir',
        icon: 'sparkles',
        items: [
          {
            id: 'app_builder',
            title: 'Créateur d’Apps en direct',
            desc: 'Construire une mini-app HTML autonome et la télécharger',
            target: {
              kind: 'exclusive',
              suiteTab: 'puissance',
              wowFeature: 'app_builder',
              label: 'Créateur d’Apps en direct',
            },
          },
          {
            id: 'vision_scanner',
            title: 'Scanner Vision Pro',
            desc: 'Lire factures, contrats, devoirs et notes manuscrites',
            target: {
              kind: 'exclusive',
              suiteTab: 'puissance',
              wowFeature: 'vision_scanner',
              label: 'Scanner Vision Pro',
            },
          },
          {
            id: 'roadmap_30d',
            title: 'Plan d’Action 30 Jours',
            desc: '16 missions concrètes à cocher avec progression sauvegardée',
            target: {
              kind: 'exclusive',
              suiteTab: 'puissance',
              wowFeature: 'roadmap_30d',
              label: 'Plan d’Action 30 Jours',
            },
          },
          {
            id: 'podcast_script',
            title: 'Studio Podcast à 2 Voix',
            desc: 'Créer et écouter un épisode entre deux animateurs',
            target: {
              kind: 'exclusive',
              suiteTab: 'puissance',
              wowFeature: 'podcast_script',
              label: 'Studio Podcast à 2 Voix',
            },
          },
        ],
      },
      {
        id: 'reflexion',
        index: '02',
        title: 'Décision & Esprit',
        subtitle: 'Six expériences uniques pour mieux décider',
        icon: 'compass',
        items: [
          {
            id: 'council',
            title: 'Conseil des 3 Experts',
            desc: 'Débat contradictoire, verdict et action sous 24 h',
            target: {
              kind: 'exclusive',
              suiteTab: 'reflexion',
              feature: 'council',
              label: 'Conseil des 3 Experts',
            },
          },
          {
            id: 'futures',
            title: 'Simulateur 3 Futurs',
            desc: 'Scénarios optimiste, réaliste et critique (S1, M3, An 1)',
            target: {
              kind: 'exclusive',
              suiteTab: 'reflexion',
              feature: 'futures',
              label: 'Simulateur 3 Futurs',
            },
          },
          {
            id: 'mindmap',
            title: 'Carte Mentale Visuelle',
            desc: 'Schéma interactif cliquable exportable en PNG et SVG',
            target: {
              kind: 'exclusive',
              suiteTab: 'reflexion',
              feature: 'mindmap',
              label: 'Carte Mentale Visuelle',
            },
          },
          {
            id: 'scam_check',
            title: 'Bouclier Anti-Arnaque',
            desc: 'Analyser SMS, WhatsApp, offres et liens douteux',
            target: {
              kind: 'exclusive',
              suiteTab: 'reflexion',
              feature: 'scam_check',
              label: 'Bouclier Anti-Arnaque',
            },
          },
          {
            id: 'roleplay',
            title: 'Coach de Négociation',
            desc: 'Jeu de rôle réaliste tour par tour avec retour coach',
            target: {
              kind: 'exclusive',
              suiteTab: 'reflexion',
              feature: 'roleplay',
              label: 'Coach de Négociation',
            },
          },
          {
            id: 'three_levels',
            title: 'Comprendre en 3 Niveaux',
            desc: 'Enfant de 10 ans, Étudiant et Expert côte à côte',
            target: {
              kind: 'exclusive',
              suiteTab: 'reflexion',
              feature: 'three_levels',
              label: 'Comprendre en 3 Niveaux',
            },
          },
        ],
      },
      {
        id: 'outils',
        index: '03',
        title: 'Outils IA Pratiques',
        subtitle: 'Tâches quotidiennes rapides et multilingues',
        icon: 'wrench',
        items: [
          {
            id: 'translate',
            title: 'Traducteur IA',
            desc: '20+ langues mondiales et africaines avec écoute vocale',
            target: { kind: 'ai_tool', tool: 'translate', label: 'Traducteur IA' },
          },
          {
            id: 'transform',
            title: 'Résumeur & Correcteur',
            desc: 'Résumé, points clés, correction, email pro et plan',
            target: { kind: 'ai_tool', tool: 'transform', label: 'Résumeur & Correcteur' },
          },
          {
            id: 'url_summary',
            title: 'Analyse de lien web',
            desc: 'Lire et résumer une page URL avec ses sources',
            target: { kind: 'ai_tool', tool: 'url_summary', label: 'Analyse de lien web' },
          },
          {
            id: 'maps_search',
            title: 'Lieux & Google Maps',
            desc: 'Trouver services, adresses et repères GPS',
            target: { kind: 'ai_tool', tool: 'maps_search', label: 'Lieux & Google Maps' },
          },
          {
            id: 'code',
            title: 'Assistant Code',
            desc: 'Générer, expliquer, corriger et convertir du code',
            target: { kind: 'ai_tool', tool: 'code', label: 'Assistant Code' },
          },
          {
            id: 'social_post',
            title: 'Posts & Pubs IA',
            desc: 'WhatsApp, TikTok, Facebook, Instagram et YouTube',
            target: { kind: 'ai_tool', tool: 'social_post', label: 'Posts & Pubs IA' },
          },
          {
            id: 'reasoning',
            title: 'Raisonnement avancé',
            desc: 'Analyse étape par étape (profondeur réglable)',
            target: { kind: 'ai_tool', tool: 'reasoning', label: 'Raisonnement avancé' },
          },
          {
            id: 'audio_transcribe',
            title: 'Transcription Audio',
            desc: 'Micro ou fichier audio transformé en texte résumable',
            target: { kind: 'ai_tool', tool: 'audio_transcribe', label: 'Transcription Audio' },
          },
        ],
      },
      {
        id: 'studio',
        index: '04',
        title: 'Studio Visuel & Vidéo',
        subtitle: 'Illustrations, affiches, logos et vidéos parlantes',
        icon: 'video',
        items: [
          {
            id: 'img_studio',
            title: 'Images, Affiches & Logos',
            desc: 'Créer des visuels SVG/PNG ou photo IA',
            enabled: appConfig.enabledTabs.studio,
            target: { kind: 'studio', mediaTab: 'image', label: 'Images, Affiches & Logos' },
          },
          {
            id: 'vid_studio',
            title: 'Vidéos parlantes & IA',
            desc: 'Vidéo longue durée (avec vos photos) ou clip IA',
            enabled: appConfig.enabledTabs.studio,
            target: { kind: 'studio', mediaTab: 'video', label: 'Vidéos parlantes & IA' },
          },
        ],
      },
      {
        id: 'metiers',
        index: '05',
        title: 'Studios Métiers & Études',
        subtitle: 'Rédaction, commerce, agriculture et concours',
        icon: 'briefcase',
        items: [
          {
            id: 'mini_redaction',
            title: 'Studio Rédaction & Modèles',
            desc: 'Corriger vos textes et générer lettres, discours, CV',
            target: { kind: 'mini_redaction', label: 'Studio Rédaction & Modèles' },
          },
          {
            id: 'mini_commerce',
            title: 'Commerce & Caisse',
            desc: 'Calcul marge, journal de caisse et messages WhatsApp',
            target: { kind: 'mini_commerce', label: 'Commerce & Caisse' },
          },
          {
            id: 'mini_agro',
            title: 'Agriculture & Élevage',
            desc: 'Fiches cultures et conseils pratiques selon votre climat',
            target: { kind: 'mini_agro', label: 'Agriculture & Élevage' },
          },
          {
            id: 'mini_quiz_concours',
            title: 'Quiz & QCM Concours',
            desc: 'S’entraîner avec questions chronométrées et corrigés',
            target: { kind: 'mini_quiz', mode: 'concours', label: 'Quiz & QCM Concours' },
          },
          {
            id: 'mini_quiz_etudes',
            title: 'Quiz Révisions & Études',
            desc: 'Tester vos connaissances par matière et niveau',
            target: { kind: 'mini_quiz', mode: 'etudes', label: 'Quiz Révisions & Études' },
          },
        ],
      },
      {
        id: 'monde',
        index: '06',
        title: 'Monde, Langues & Domaines',
        subtitle: 'Connaissances locales et internationales',
        icon: 'globe',
        items: [
          {
            id: 'domaines',
            title: '8 Domaines spécialisés',
            desc: 'Études, concours, commerce, culture, droit et plus',
            enabled: appConfig.enabledTabs.domaines,
            target: { kind: 'domaines', label: '8 Domaines spécialisés' },
          },
          {
            id: 'langues',
            title: '17 Langues du monde & d’Afrique',
            desc: 'Wolof, Swahili, Bambara, Haoussa, Arabe, Anglais…',
            enabled: appConfig.enabledTabs.langues,
            target: { kind: 'langues', label: '17 Langues du monde & d’Afrique' },
          },
          {
            id: 'actualites',
            title: 'Actualités Monde & Afrique',
            desc: 'Flux en direct analysables en un clic',
            enabled: appConfig.enabledTabs.actualites,
            target: { kind: 'actualites', label: 'Actualités Monde & Afrique' },
          },
        ],
      },
      {
        id: 'system',
        index: '07',
        title: 'Voix, Réglages & Propriétaire',
        subtitle: 'Discuter librement et contrôler votre IA',
        icon: 'settings',
        items: [
          {
            id: 'open_chat',
            title: 'Discussion principale',
            desc: 'Chat complet avec fichiers PDF, photos et recherche web',
            target: { kind: 'chat' },
          },
          {
            id: 'open_voice',
            title: 'Discussion vocale en direct',
            desc: 'Parler à voix haute avec RO AI sans écrire',
            enabled: appConfig.enableVoiceMode,
            target: { kind: 'voice' },
          },
          {
            id: 'open_settings',
            title: 'Paramètres & Contrôle Propriétaire',
            desc: 'Langue, devise, tarifs et gestion maître protégée',
            target: { kind: 'settings', label: 'Paramètres & Contrôle Propriétaire' },
          },
        ],
      },
    ];

    return raw
      .map((cat) => ({
        ...cat,
        items: cat.items.filter((item) => item.enabled !== false),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [appConfig]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories
      .map((cat) => {
        const catMatch =
          cat.title.toLowerCase().includes(q) || cat.subtitle.toLowerCase().includes(q);
        const matchingItems = catMatch
          ? cat.items
          : cat.items.filter(
              (item) =>
                item.title.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)
            );
        return { ...cat, items: matchingItems };
      })
      .filter((cat) => cat.items.length > 0);
  }, [categories, searchQuery]);

  const totalCount = categories.reduce((acc, c) => acc + c.items.length, 0);

  const renderCategoryIcon = (icon: HubCategory['icon']) => {
    const cls = 'w-4 h-4 text-[#0E6B43] dark:text-[#D4A534] shrink-0';
    switch (icon) {
      case 'sparkles':
        return <Sparkles className={cls} />;
      case 'compass':
        return <Compass className={cls} />;
      case 'wrench':
        return <Wrench className={cls} />;
      case 'video':
        return <Video className={cls} />;
      case 'briefcase':
        return <Briefcase className={cls} />;
      case 'globe':
        return <Globe className={cls} />;
      case 'settings':
        return <Settings className={cls} />;
    }
  };

  const handleOpenTarget = (next: HubTarget) => {
    if (next.kind === 'voice') {
      onOpenVoiceModal();
      return;
    }
    if (next.kind === 'chat') {
      onOpenChatTab();
      return;
    }
    setTarget(next);
  };

  // Active sub-tool view with clean unified back bar
  if (target.kind !== 'overview' && target.kind !== 'voice' && target.kind !== 'chat') {
    return (
      <div className="flex flex-col min-h-full">
        <div className="sticky top-0 z-10 shrink-0 px-4 sm:px-6 lg:px-8 py-2.5 bg-[#FAFBF9]/95 dark:bg-[#0A110E]/95 backdrop-blur-sm border-b border-[#E2E8E3] dark:border-[#1E2D25] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTarget({ kind: 'overview' })}
            className="min-h-[38px] px-3 rounded-lg hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] text-xs sm:text-sm font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534]" />
            <span>Toutes les fonctionnalités</span>
          </button>
          <span className="text-xs font-medium text-[#5C7065] dark:text-[#8FA398] truncate">
            {target.label}
          </span>
        </div>

        <div className="flex-1">
          {target.kind === 'exclusive' && (
            <ExclusiveLabView
              uiLanguage={uiLanguage}
              defaultLanguageCode={activeLanguageCode}
              initialSuiteTab={target.suiteTab}
              initialFeature={target.feature}
              initialWowFeature={target.wowFeature}
              onContinueInChat={onLaunchChat}
            />
          )}

          {target.kind === 'ai_tool' && (
            <AiToolsLabView
              uiLanguage={uiLanguage}
              defaultLanguageCode={activeLanguageCode}
              initialTool={target.tool}
              onContinueInChat={onLaunchChat}
            />
          )}

          {target.kind === 'studio' && (
            <VisualStudioView
              initialPrompt={studioDraftPrompt}
              initialMediaTab={target.mediaTab}
              onDiscussVisual={(prompt) => onLaunchChat('redaction', prompt)}
            />
          )}

          {target.kind === 'domaines' && (
            <DomainsDirectory
              activeMode={activeMode}
              uiLanguage={uiLanguage}
              onSelectModeAndPrompt={onLaunchChat}
            />
          )}

          {target.kind === 'actualites' && (
            <AfricanNewsView
              uiLanguage={uiLanguage}
              onAnalyzeArticle={(prompt) => onLaunchChat('general', prompt)}
            />
          )}

          {target.kind === 'langues' && (
            <LanguagesHub
              activeLanguageCode={activeLanguageCode}
              uiLanguage={uiLanguage}
              onSelectLanguage={onLaunchLanguage}
            />
          )}

          {target.kind === 'settings' && (
            <SettingsView
              theme={theme}
              settings={settings}
              appConfig={appConfig}
              conversations={conversations}
              onToggleTheme={onToggleTheme}
              onUpdateSettings={onUpdateSettings}
              onConfigUpdated={onConfigUpdated}
              onClearAllLocalData={onClearAllLocalData}
              onImportConversations={onImportConversations}
            />
          )}

          {target.kind === 'mini_redaction' && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <RedactionStudio
                onLaunchPrompt={(prompt) => onLaunchChat('redaction', prompt)}
              />
            </div>
          )}

          {target.kind === 'mini_commerce' && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <CommerceToolbox
                currency={settings.currency}
                uiLanguage={uiLanguage}
                onChangeCurrency={onChangeCurrency}
                onLaunchPrompt={(prompt) => onLaunchChat('commerce', prompt)}
              />
            </div>
          )}

          {target.kind === 'mini_agro' && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <AgricultureStudio
                onLaunchPrompt={(prompt) => onLaunchChat('agriculture', prompt)}
              />
            </div>
          )}

          {target.kind === 'mini_quiz' && (
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
              <ConcoursQuizStudio
                mode={target.mode}
                languageHint={activeLanguageCode}
                onLaunchPrompt={(prompt) => onLaunchChat(target.mode, prompt)}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Unified Header + Quick Search */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
            {appConfig.appName} · {categories.length} pôles · {totalCount} fonctionnalités réunies
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold tracking-tight text-[#0B1611] dark:text-white text-balance">
            Toutes vos fonctionnalités et sous-fonctions
          </h2>
          <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] leading-relaxed">
            Tout {appConfig.appName} aligné au même endroit : cliquez sur n’importe quelle fonction ou sous-fonction pour l’ouvrir immédiatement.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B7E73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un outil..."
              aria-label="Rechercher une fonctionnalité"
              className="w-full sm:w-64 min-h-[42px] pl-9 pr-3 rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-white dark:bg-[#0D1511] text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
            />
          </div>
          {appConfig.enableVoiceMode && (
            <button
              type="button"
              onClick={onOpenVoiceModal}
              className="min-h-[42px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] text-white text-xs font-medium inline-flex items-center justify-center gap-2 border border-[#C9972C]/40 whitespace-nowrap"
            >
              <Mic className="w-4 h-4 text-[#E6BC5A]" />
              <span>Parler à la voix</span>
            </button>
          )}
        </div>
      </header>

      {/* Aligned Master Grid — all 7 categories & every sub-function */}
      {filteredCategories.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#5C7065] dark:text-[#8FA398]">
          Aucun outil ne correspond à « {searchQuery} ».
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-10">
          {filteredCategories.map((cat) => (
            <section
              key={cat.id}
              className="border-t-2 border-[#0E6B43] dark:border-[#D4A534] pt-4 flex flex-col"
            >
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E6ECE8] dark:border-[#1D2B23]">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-semibold text-[#5C7065] dark:text-[#8FA398] tabular-nums">
                    {cat.index} · {cat.items.length} outil{cat.items.length > 1 ? 's' : ''}
                  </div>
                  <h3 className="text-base font-display font-bold text-[#0B1611] dark:text-white">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-[#55695E] dark:text-[#96A99E] leading-snug">
                    {cat.subtitle}
                  </p>
                </div>
                {renderCategoryIcon(cat.icon)}
              </div>

              <ul className="divide-y divide-[#EDF1EE] dark:divide-[#18251E]">
                {cat.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleOpenTarget(item.target)}
                      className="w-full py-3 px-1 text-left flex items-center justify-between gap-3 group hover:bg-[#F3F7F4] dark:hover:bg-[#111E17] rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A534]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-medium text-[#0B1611] dark:text-white group-hover:text-[#0E6B43] dark:group-hover:text-[#E6BC5A] transition-colors">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#5C7065] dark:text-[#8FA398] leading-snug">
                          {item.desc}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#8FA398] group-hover:text-[#0E6B43] dark:group-hover:text-[#E6BC5A] group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
