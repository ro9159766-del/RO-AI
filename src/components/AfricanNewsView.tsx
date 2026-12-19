import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Globe2,
  Loader2,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getUiStrings } from '../data/i18n';
import type { NewsArticle, UiLanguageCode } from '../types/roai';
import { getApiHeaders } from '../utils/storage';

interface AfricanNewsViewProps {
  uiLanguage: UiLanguageCode;
  onAnalyzeArticle: (prompt: string) => void;
}

type NewsScope = 'all' | 'monde' | 'afrique';
type CategoryFilter = 'all' | 'institutions' | 'economie' | 'societe' | 'climat';

function formatNewsDate(iso: string, uiLanguage: UiLanguageCode): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const locale =
    uiLanguage === 'en'
      ? 'en-US'
      : uiLanguage === 'es'
        ? 'es-ES'
        : uiLanguage === 'pt'
          ? 'pt-BR'
          : uiLanguage === 'ar'
            ? 'ar-MA'
            : 'fr-FR';
  return date.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AfricanNewsView({ uiLanguage, onAnalyzeArticle }: AfricanNewsViewProps) {
  const strings = getUiStrings(uiLanguage).news;
  const [scope, setScope] = useState<NewsScope>('all');
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadNews = useCallback(
    async (targetScope: NewsScope, forceRefresh = false) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({ scope: targetScope });
        if (forceRefresh) params.set('refresh', '1');
        const resp = await fetch(`/api/news?${params.toString()}`, {
          headers: getApiHeaders(false),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setErrorMsg(
            data?.error?.message ?? 'Unable to load news feeds right now.'
          );
          return;
        }
        setArticles(Array.isArray(data?.articles) ? data.articles : []);
        setUpdatedAt(typeof data?.updatedAt === 'string' ? data.updatedAt : '');
      } catch {
        setErrorMsg(
          'Unable to connect to the news service. Please check your network.'
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadNews(scope, false);
  }, [loadNews, scope]);

  const filteredArticles = useMemo(
    () =>
      category === 'all'
        ? articles
        : articles.filter((art) => art.category === category),
    [articles, category]
  );

  const handleAnalyze = (art: NewsArticle) => {
    const dateText = formatNewsDate(art.publishedAt, uiLanguage) || art.publishedAt;
    const prompt = [
      'Analyse cette actualité de manière rigoureuse et factuelle :',
      `- Titre : ${art.title}`,
      `- Source : ${art.source} (${dateText})`,
      `- Lien vérifié : ${art.url}`,
      art.summary ? `- Extrait : ${art.summary}` : '',
      '',
      'Structure ta réponse en distinguant clairement :',
      '1. **Faits vérifiés** (uniquement d’après les éléments établis)',
      '2. **Analyses & enjeux internationaux / régionaux**',
      '3. **Perspectives & points à suivre**',
      `Cite explicitement le lien officiel/source (${art.url}) sans inventer de statistiques non vérifiées.`,
    ]
      .filter(Boolean)
      .join('\n');
    onAnalyzeArticle(prompt);
  };

  const categoryOptions: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: strings.catAll },
    { id: 'institutions', label: strings.catInstitutions },
    { id: 'economie', label: strings.catEconomie },
    { id: 'climat', label: strings.catClimat },
    { id: 'societe', label: strings.catSociete },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E2E8E3] dark:border-[#1E2D25] pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
            <Newspaper className="w-4 h-4" />
            <span>{strings.badge}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0B1611] dark:text-white text-balance">
            {strings.title}
          </h2>
          <p className="text-sm sm:text-base text-[#4A5D52] dark:text-[#A9B8AF] max-w-2xl">
            {strings.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-end">
          {updatedAt && (
            <span className="text-[11px] text-[#617469] dark:text-[#8FA397] tabular-nums">
              {strings.updated} {formatNewsDate(updatedAt, uiLanguage)}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadNews(scope, true)}
            disabled={loading}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#D4A534] ${loading ? 'animate-spin' : ''}`}
            />
            <span>{strings.refresh}</span>
          </button>
        </div>
      </div>

      {/* Scope Switcher (World & Africa) + Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] self-start">
          {(
            [
              { id: 'all', label: strings.scopeAll },
              { id: 'monde', label: strings.scopeWorld },
              { id: 'afrique', label: strings.scopeAfrica },
            ] as const
          ).map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setScope(sc.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                scope === sc.id
                  ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                  : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 text-[#D4A534]" />
              <span>{sc.label}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {categoryOptions.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white border-[#C9972C]'
                    : 'bg-white dark:bg-[#111915] border-[#DCE4DD] dark:border-[#1E2D25] text-[#43564B] dark:text-[#A9B8AF] hover:border-[#0E6B43]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-4 py-3 text-sm text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && articles.length === 0 ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-[#596D62] dark:text-[#96A99E]">
          <Loader2 className="w-6 h-6 animate-spin text-[#0E6B43] dark:text-[#D4A534]" />
          <span>{strings.loading}</span>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="rounded-2xl border border-[#DFE6E0] dark:border-[#1E2C24] bg-white dark:bg-[#111915] p-6 text-sm text-[#596D62] dark:text-[#96A99E]">
          {strings.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredArticles.map((art) => (
            <article
              key={art.id}
              className="rounded-2xl border border-[#DFE6E0] dark:border-[#1F2D25] bg-white dark:bg-[#111915] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E6B43] dark:text-[#D4A534]">
                    {art.sourceType === 'officiel' && (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{art.source}</span>
                    {art.region && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-normal text-[#64786D] dark:text-[#8FA397]">
                          {art.region === 'monde'
                            ? strings.regionWorld
                            : strings.regionAfrica}
                        </span>
                      </>
                    )}
                  </span>
                  <time
                    dateTime={art.publishedAt}
                    className="text-[#64786D] dark:text-[#8FA397] tabular-nums"
                  >
                    {formatNewsDate(art.publishedAt, uiLanguage)}
                  </time>
                </div>

                <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white leading-snug">
                  {art.title}
                </h3>

                {art.summary && (
                  <p className="text-xs sm:text-sm text-[#43554B] dark:text-[#B4C3BA] leading-relaxed line-clamp-3">
                    {art.summary}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#EBF0EC] dark:border-[#1B2821] flex items-center justify-between gap-2">
                <a
                  href={art.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-[#DCE6DF] hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
                >
                  <span>{strings.source}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => handleAnalyze(art)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
                  <span>{strings.analyze}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
