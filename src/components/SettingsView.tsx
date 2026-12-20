import { useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  CreditCard,
  Download,
  Mail,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AFRICAN_LANGUAGES, DOMAIN_DEFINITIONS } from '../data/domains';
import {
  CURRENCIES,
  getLocalizedDomain,
  getUiSpeechLocale,
  getUiStrings,
  UI_LANGUAGES,
} from '../data/i18n';
import type {
  Conversation,
  CurrencyCode,
  DomainModeId,
  PublicAppConfig,
  RoUserSettings,
  UiLanguageCode,
} from '../types/roai';
import { getSafeActionHref } from '../utils/appConfig';
import {
  exportConversationsJson,
  getSavedVisualCount,
  parseImportedConversationsJson,
} from '../utils/storage';
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../utils/voice';
import { FeedbackProSection } from './FeedbackProSection';
import { OwnerControlPanel } from './OwnerControlPanel';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  settings: RoUserSettings;
  appConfig: PublicAppConfig;
  conversations: Conversation[];
  onToggleTheme: () => void;
  onUpdateSettings: (patch: Partial<RoUserSettings>) => void;
  onConfigUpdated: (nextConfig: PublicAppConfig) => void;
  onClearAllLocalData: () => void;
  onImportConversations?: (next: Conversation[]) => void;
}

export function SettingsView({
  theme,
  settings,
  appConfig,
  conversations,
  onToggleTheme,
  onUpdateSettings,
  onConfigUpdated,
  onClearAllLocalData,
  onImportConversations,
}: SettingsViewProps) {
  const safeCtaHref = getSafeActionHref(appConfig.ctaUrl);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedNotice, setClearedNotice] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [testingVoice, setTestingVoice] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const s = getUiStrings(settings.uiLanguage).settings;
  const voiceSupported = isSpeechSynthesisSupported();
  const visualCount = getSavedVisualCount();

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportConversations) return;
    setImportNotice(null);
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseImportedConversationsJson(String(reader.result ?? ''));
      if (result.error || !result.conversations) {
        setImportError(result.error ?? 'Import impossible.');
        return;
      }
      onImportConversations(result.conversations);
      setImportNotice(
        `${result.conversations.length} conversation(s) importée(s) avec succès.`
      );
      setTimeout(() => setImportNotice(null), 4500);
    };
    reader.readAsText(file);
  };

  const handleTestVoice = () => {
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
      return;
    }
    setTestingVoice(true);
    const started = speakText(
      s.testVoiceSample,
      () => setTestingVoice(false),
      getUiSpeechLocale(settings.uiLanguage),
      settings.speechRate
    );
    if (!started) {
      setTestingVoice(false);
    }
  };

  const handleConfirmClear = () => {
    onClearAllLocalData();
    setConfirmClear(false);
    setClearedNotice(true);
    setTimeout(() => setClearedNotice(false), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Header */}
      <div className="border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-5 space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
          <Settings className="w-4 h-4" />
          <span>{s.badge}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0B1611] dark:text-white text-balance">
          {s.title}
        </h2>
        <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
          {s.subtitle}
        </p>
      </div>

      {/* 1. Langue, Devise & Apparence */}
      <section
        aria-label={s.sec1Title}
        className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-5 space-y-5"
      >
        <div className="space-y-1 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
          <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
            {s.sec1Title}
          </h3>
          <p className="text-xs text-[#596D62] dark:text-[#96A99E]">{s.sec1Desc}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* UI Language */}
          <label className="space-y-1.5 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.uiLangLabel}
            </span>
            <select
              value={settings.uiLanguage}
              onChange={(e) =>
                onUpdateSettings({ uiLanguage: e.target.value as UiLanguageCode })
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
            >
              {UI_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.shortLabel})
                </option>
              ))}
            </select>
          </label>

          {/* Default Currency */}
          <label className="space-y-1.5 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.currencyLabel}
            </span>
            <select
              value={settings.currency}
              onChange={(e) =>
                onUpdateSettings({ currency: e.target.value as CurrencyCode })
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
            >
              {CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.label}
                </option>
              ))}
            </select>
          </label>

          {/* Theme */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.themeLabel}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229]">
              <button
                type="button"
                onClick={() => {
                  if (theme !== 'light') onToggleTheme();
                }}
                className={`flex-1 min-h-[40px] px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  theme === 'light'
                    ? 'bg-white text-[#0B1611] shadow-sm'
                    : 'text-[#596D62] dark:text-[#96A99E] hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-[#C9972C]" />
                <span>{s.light}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (theme !== 'dark') onToggleTheme();
                }}
                className={`flex-1 min-h-[40px] px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                  theme === 'dark'
                    ? 'bg-[#0E6B43] text-white'
                    : 'text-[#596D62] hover:text-[#0B1611]'
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>{s.dark}</span>
              </button>
            </div>
          </div>

          {/* Text Scale */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.textScaleLabel}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229]">
              <button
                type="button"
                onClick={() => onUpdateSettings({ textScale: 'normal' })}
                className={`flex-1 min-h-[40px] px-3 rounded-lg text-xs font-medium transition-colors ${
                  settings.textScale === 'normal'
                    ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                    : 'text-[#596D62] dark:text-[#96A99E] hover:text-[#0B1611] dark:hover:text-white'
                }`}
              >
                {s.standard}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ textScale: 'large' })}
                className={`flex-1 min-h-[40px] px-3 rounded-lg text-xs font-medium transition-colors ${
                  settings.textScale === 'large'
                    ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                    : 'text-[#596D62] dark:text-[#96A99E] hover:text-[#0B1611] dark:hover:text-white'
                }`}
              >
                {s.large}
              </button>
            </div>
          </div>

          {/* Default Mode */}
          <label className="space-y-1.5 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.defaultModeLabel}
            </span>
            <select
              value={settings.defaultMode}
              onChange={(e) =>
                onUpdateSettings({ defaultMode: e.target.value as DomainModeId })
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
            >
              {DOMAIN_DEFINITIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {getLocalizedDomain(d.id, settings.uiLanguage).title}
                </option>
              ))}
            </select>
          </label>

          {/* Default Language */}
          <label className="space-y-1.5 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.defaultLangLabel}
            </span>
            <select
              value={settings.defaultLanguage}
              onChange={(e) =>
                onUpdateSettings({ defaultLanguage: e.target.value })
              }
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
            >
              {AFRICAN_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* 2. Voix & Accessibilité */}
      <section
        aria-label={s.sec2Title}
        className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-5 space-y-5"
      >
        <div className="space-y-1 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
          <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
            {s.sec2Title}
          </h3>
          <p className="text-xs text-[#596D62] dark:text-[#96A99E]">{s.sec2Desc}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#0B1611] dark:text-white">
              {s.autoSpeakLabel}
            </div>
            <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
              {voiceSupported ? s.autoSpeakDesc : s.autoSpeakUnavailable}
            </p>
          </div>
          <button
            type="button"
            disabled={!voiceSupported}
            onClick={() =>
              onUpdateSettings({ autoSpeak: !settings.autoSpeak })
            }
            className={`min-h-[42px] px-4 rounded-xl text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              settings.autoSpeak
                ? 'bg-[#0E6B43] text-white'
                : 'border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-[#0B1611] dark:text-white'
            } disabled:opacity-50`}
          >
            {settings.autoSpeak ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#E6BC5A]" />
                <span>{s.enabled}</span>
              </>
            ) : (
              <span>{s.disabled}</span>
            )}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
          <div className="space-y-1.5 flex-1">
            <span className="block text-xs font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {s.speechRateLabel}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229] max-w-sm">
              {(
                [
                  { value: 0.85, label: s.slow },
                  { value: 1.0, label: s.normal },
                  { value: 1.15, label: s.fast },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateSettings({ speechRate: opt.value })}
                  className={`flex-1 min-h-[38px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    Math.abs(settings.speechRate - opt.value) < 0.05
                      ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                      : 'text-[#596D62] dark:text-[#96A99E] hover:text-[#0B1611] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {voiceSupported && (
            <button
              type="button"
              onClick={handleTestVoice}
              className="min-h-[42px] px-4 rounded-xl border border-[#DCE4DD] dark:border-[#223229] hover:border-[#0E6B43] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {testingVoice ? (
                <>
                  <VolumeX className="w-4 h-4 text-[#DC2626]" />
                  <span>{s.stopVoiceTest}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534]" />
                  <span>{s.testVoice}</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* 3. Confidentialité & Données locales */}
      <section
        aria-label={s.sec3Title}
        className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-5 space-y-5"
      >
        <div className="space-y-1 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
          <div className="flex items-center gap-2 text-[#0E6B43] dark:text-[#D4A534]">
            <ShieldCheck className="w-4 h-4" />
            <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
              {s.sec3Title}
            </h3>
          </div>
          <p className="text-xs text-[#596D62] dark:text-[#96A99E]">{s.sec3Desc}</p>
        </div>

        <div className="text-xs text-[#43564B] dark:text-[#A5B7AC] flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
          <span>
            <strong className="text-[#0B1611] dark:text-white">
              {conversations.length}
            </strong>{' '}
            {s.savedConvs}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-[#0B1611] dark:text-white">
              {visualCount}
            </strong>{' '}
            {s.savedVisuals}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={conversations.length === 0}
            onClick={() => exportConversationsJson(conversations)}
            className="min-h-[42px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4 text-[#D4A534]" />
            <span>{s.exportJson}</span>
          </button>

          {onImportConversations && (
            <>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl border border-[#DCE4DD] dark:border-[#223229] hover:border-[#0E6B43] text-[#0B1611] dark:text-white text-xs font-medium inline-flex items-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534]" />
                <span>Importer une sauvegarde</span>
              </button>
            </>
          )}

          {!confirmClear ? (
            <button
              type="button"
              disabled={conversations.length === 0 && visualCount === 0}
              onClick={() => setConfirmClear(true)}
              className="min-h-[42px] px-4 rounded-xl border border-[#DC2626]/35 text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2A1215] disabled:opacity-40 text-xs font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>{s.clearHistory}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmClear}
                className="min-h-[42px] px-4 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-medium"
              >
                {s.confirmClear}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[42px] px-3.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#43564B] dark:text-[#A5B7AC]"
              >
                {s.cancel}
              </button>
            </div>
          )}
        </div>

        {importNotice && (
          <p className="text-xs font-medium text-[#0E6B43] dark:text-[#4CD094] flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>{importNotice}</span>
          </p>
        )}
        {importError && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
            {importError}
          </p>
        )}
        {clearedNotice && (
          <p className="text-xs font-medium text-[#0E6B43] dark:text-[#4CD094]">
            {s.clearedMsg}
          </p>
        )}
      </section>

      {/* 4. Monétisation mondiale & Offres RO AI */}
      <section
        aria-label={s.sec4Title}
        className="rounded-2xl border border-[#C9972C]/45 bg-white dark:bg-[#111915] p-5 space-y-5"
      >
        <div className="space-y-1 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
          <div className="flex items-center gap-2 text-[#0E6B43] dark:text-[#D4A534]">
            <CreditCard className="w-4 h-4" />
            <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
              {s.sec4Title}
            </h3>
          </div>
          <p className="text-xs text-[#596D62] dark:text-[#96A99E]">{s.sec4Desc}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="rounded-xl border border-[#E2E8E3] dark:border-[#1F2E26] bg-[#FAFBF9] dark:bg-[#0D1511] p-4 space-y-2">
            <div className="text-xs font-medium text-[#596D62] dark:text-[#96A99E]">
              {appConfig.plans[0].label}
            </div>
            <div className="text-lg font-display font-bold text-[#0B1611] dark:text-white">
              {appConfig.plans[0].price}
            </div>
            <ul className="text-xs text-[#43564B] dark:text-[#B3C2B9] space-y-1.5 list-disc pl-4">
              {appConfig.plans[0].items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#C9972C] bg-[#0B1611] text-white p-4 space-y-2">
            <div className="text-xs font-medium text-[#E6BC5A]">
              {appConfig.plans[1].label}
            </div>
            <div className="text-lg font-display font-bold text-white">
              {appConfig.plans[1].price}
            </div>
            <ul className="text-xs text-[#D3E0D8] space-y-1.5 list-disc pl-4">
              {appConfig.plans[1].items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#E2E8E3] dark:border-[#1F2E26] bg-[#FAFBF9] dark:bg-[#0D1511] p-4 space-y-2">
            <div className="text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
              {appConfig.plans[2].label}
            </div>
            <div className="text-lg font-display font-bold text-[#0B1611] dark:text-white">
              {appConfig.plans[2].price}
            </div>
            <ul className="text-xs text-[#43564B] dark:text-[#B3C2B9] space-y-1.5 list-disc pl-4">
              {appConfig.plans[2].items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8E3] dark:border-[#1F2E26] bg-[#F4F8F5] dark:bg-[#0D1511] p-4 space-y-2 text-xs text-[#33463C] dark:text-[#B8C7BE] leading-relaxed">
          <div className="font-semibold text-[#0B1611] dark:text-white">
            {s.howPayTitle}
          </div>
          <p>{s.howPayBody}</p>
        </div>

        <div className="rounded-xl border border-[#C9972C]/35 bg-[#FAFBF9] dark:bg-[#0D1511] p-4 space-y-1.5 text-xs text-[#33463C] dark:text-[#B8C7BE] leading-relaxed">
          <div className="font-semibold text-[#0B1611] dark:text-white">
            {s.ownershipTitle}
          </div>
          <p>{s.ownershipBody}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-xs text-[#596D62] dark:text-[#96A99E]">
            {appConfig.copyrightText}
          </span>
          {safeCtaHref && (
            <a
              href={safeCtaHref}
              target={safeCtaHref.startsWith('http') ? '_blank' : undefined}
              rel={safeCtaHref.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="min-h-[42px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Mail className="w-4 h-4 text-[#E6BC5A]" />
              <span>{appConfig.ctaLabel}</span>
            </a>
          )}
        </div>
      </section>

      {/* 5. Avis utilisateurs & Demandes Pro / Partenariat */}
      <FeedbackProSection appConfig={appConfig} />

      {/* 6. Espace Propriétaire — Contrôle Total */}
      <OwnerControlPanel
        appConfig={appConfig}
        onConfigUpdated={onConfigUpdated}
      />
    </div>
  );
}
