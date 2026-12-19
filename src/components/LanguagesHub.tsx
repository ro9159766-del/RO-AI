import { useMemo, useState } from 'react';
import { ArrowRight, Check, Volume2 } from 'lucide-react';
import { AFRICAN_LANGUAGES, getSpeechLocale } from '../data/domains';
import { getUiStrings } from '../data/i18n';
import type { UiLanguageCode } from '../types/roai';
import { isSpeechSynthesisSupported, speakText } from '../utils/voice';

interface LanguagesHubProps {
  activeLanguageCode: string;
  uiLanguage: UiLanguageCode;
  onSelectLanguage: (code: string, starterPrompt?: string) => void;
}

type LangCategoryFilter = 'all' | 'global' | 'africa';

export function LanguagesHub({
  activeLanguageCode,
  uiLanguage,
  onSelectLanguage,
}: LanguagesHubProps) {
  const [speakingCode, setSpeakingCode] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<LangCategoryFilter>('all');
  const canSpeak = isSpeechSynthesisSupported();
  const strings = getUiStrings(uiLanguage).languagesHub;

  const filteredLanguages = useMemo(() => {
    if (categoryFilter === 'all') return AFRICAN_LANGUAGES;
    return AFRICAN_LANGUAGES.filter((l) => (l.category ?? 'africa') === categoryFilter);
  }, [categoryFilter]);

  const handlePronounce = (code: string, text: string) => {
    if (!canSpeak) return;
    setSpeakingCode(code);
    speakText(
      text,
      () => setSpeakingCode((prev) => (prev === code ? null : prev)),
      getSpeechLocale(code),
      1.0
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="space-y-3 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-5">
        <div className="space-y-1.5">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0B1611] dark:text-white text-balance">
            {strings.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
            {strings.subtitle}
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24]">
          {(
            [
              { id: 'all', label: strings.filterAll },
              { id: 'global', label: strings.filterGlobal },
              { id: 'africa', label: strings.filterAfrica },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                categoryFilter === tab.id
                  ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                  : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredLanguages.map((lang) => {
          const isSelected = lang.code === activeLanguageCode;
          const isSpeaking = speakingCode === lang.code;
          return (
            <section
              key={lang.code}
              className={`rounded-2xl border p-5 transition-colors flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-[#F3F8F4] dark:bg-[#122019] border-[#0E6B43] dark:border-[#C9972C]'
                  : 'bg-white dark:bg-[#111915] border-[#DFE6E0] dark:border-[#1F2D25]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
                      {lang.name}
                    </h3>
                    <div className="text-xs text-[#64786D] dark:text-[#8FA397] mt-0.5">
                      {lang.regions}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectLanguage(lang.code)}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#0E6B43] text-white'
                        : 'bg-[#0B1611] dark:bg-[#192A22] hover:bg-[#0E6B43] text-white'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#E6BC5A]" />
                        <span>{strings.active}</span>
                      </>
                    ) : (
                      <span>{strings.activate}</span>
                    )}
                  </button>
                </div>

                <div className="rounded-xl bg-[#FAFBF9] dark:bg-[#0D1511] border border-[#E5ECE7] dark:border-[#1D2B24] p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm text-[#24362D] dark:text-[#DCE6DF]">
                      <span className="font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                        « {lang.greeting} »
                      </span>{' '}
                      <span className="text-[#596D62] dark:text-[#9CB0A4]">
                        — {lang.greetingMeaning}
                      </span>
                    </div>

                    {canSpeak && (
                      <button
                        type="button"
                        onClick={() =>
                          handlePronounce(
                            lang.code,
                            lang.category === 'global'
                              ? lang.greeting
                              : lang.phoneticHint || lang.greeting
                          )
                        }
                        aria-label={`${strings.listen} ${lang.name}`}
                        className={`min-h-[34px] px-2.5 rounded-lg border text-xs inline-flex items-center gap-1 shrink-0 transition-colors ${
                          isSpeaking
                            ? 'bg-[#0E6B43] text-white border-[#0E6B43]'
                            : 'border-[#DCE4DD] dark:border-[#223229] text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{strings.listen}</span>
                      </button>
                    )}
                  </div>

                  {lang.phoneticHint && (
                    <div className="text-[11px] text-[#617469] dark:text-[#8FA397]">
                      {strings.pronunciation}{' '}
                      <span className="font-mono text-[#0B1611] dark:text-[#DCE6DF]">
                        [{lang.phoneticHint}]
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821] space-y-1">
                  {lang.starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => onSelectLanguage(lang.code, prompt)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[13px] text-[#1A2A22] dark:text-[#DCE6DF] hover:bg-[#EEF4EF] dark:hover:bg-[#182720] transition-colors flex items-center justify-between gap-2"
                    >
                      <span className="line-clamp-2">{prompt}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#0E6B43] dark:text-[#D4A534] shrink-0" />
                    </button>
                  ))}

                  {lang.code !== uiLanguage && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectLanguage(
                          lang.code,
                          `Propose-moi un mini-exercice interactif de 5 phrases du quotidien en ${lang.name} (salutations, commerce, politesse) avec la prononciation phonétique et demande-moi de traduire avant de corriger.`
                        )
                      }
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl text-left text-xs font-medium text-[#0E6B43] dark:text-[#D4A534] bg-[#F3F8F4] dark:bg-[#14231B] hover:bg-[#E7F2EB] dark:hover:bg-[#192D23] transition-colors flex items-center justify-between gap-2"
                    >
                      <span>
                        {strings.miniExercisePrefix} {lang.name}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
