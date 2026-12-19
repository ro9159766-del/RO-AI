import { ArrowRight } from 'lucide-react';
import { DOMAIN_DEFINITIONS } from '../data/domains';
import { getLocalizedDomain, getUiStrings } from '../data/i18n';
import type { DomainModeId, UiLanguageCode } from '../types/roai';
import { DomainIcon } from './DomainIcon';

interface DomainsDirectoryProps {
  activeMode: DomainModeId;
  uiLanguage: UiLanguageCode;
  onSelectModeAndPrompt: (mode: DomainModeId, prompt?: string) => void;
}

export function DomainsDirectory({
  activeMode,
  uiLanguage,
  onSelectModeAndPrompt,
}: DomainsDirectoryProps) {
  const s = getUiStrings(uiLanguage).domainsPage;
  const activeBadge = getUiStrings(uiLanguage).hero.activeBadge;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="space-y-1.5 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-5">
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0B1611] dark:text-white text-balance">
          {s.title}
        </h2>
        <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
          {s.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DOMAIN_DEFINITIONS.map((domain, index) => {
          const localized = getLocalizedDomain(domain.id, uiLanguage);
          const isCurrent = domain.id === activeMode;
          const indexLabel = String(index + 1).padStart(2, '0');
          return (
            <section
              key={domain.id}
              className={`rounded-2xl border p-5 transition-colors flex flex-col justify-between gap-4 ${
                isCurrent
                  ? 'bg-[#F3F8F4] dark:bg-[#122019] border-[#0E6B43] dark:border-[#249A65]'
                  : 'bg-white dark:bg-[#111915] border-[#DFE6E0] dark:border-[#1F2D25]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCurrent
                          ? 'bg-[#0E6B43] text-[#F2F5F3]'
                          : 'bg-[#EEF3EF] dark:bg-[#18261F] text-[#0E6B43] dark:text-[#D4A534]'
                      }`}
                    >
                      <DomainIcon mode={domain.id} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-[#718579] dark:text-[#8CA094] tabular-nums">
                        {indexLabel}
                        {isCurrent ? ` · ${activeBadge}` : ''}
                      </div>
                      <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white truncate">
                        {localized.title}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectModeAndPrompt(domain.id)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{s.useBtn}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4A534]" />
                  </button>
                </div>

                <p className="text-sm text-[#43554B] dark:text-[#B4C3BA] leading-relaxed">
                  {localized.description}
                </p>

                <div className="pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821] space-y-1.5">
                  <div className="text-xs font-medium text-[#64786D] dark:text-[#8FA397]">
                    {s.examplesLabel}
                  </div>
                  <div className="space-y-1">
                    {localized.starterPrompts.slice(0, 2).map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => onSelectModeAndPrompt(domain.id, prompt)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[13px] text-[#1A2A22] dark:text-[#DCE6DF] hover:bg-[#EEF4EF] dark:hover:bg-[#182720] transition-colors flex items-center justify-between gap-2"
                      >
                        <span className="line-clamp-2">{prompt}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#0E6B43] dark:text-[#D4A534] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
