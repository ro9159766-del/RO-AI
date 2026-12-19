import {
  MessageSquarePlus,
  Moon,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { getLocalizedDomain, getUiStrings } from '../data/i18n';
import type {
  Conversation,
  PublicAppConfig,
  UiLanguageCode,
  WorkspaceTab,
} from '../types/roai';
import { DomainIcon } from './DomainIcon';
import { RoLogo } from './RoLogo';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeTab: WorkspaceTab;
  theme: 'light' | 'dark';
  uiLanguage: UiLanguageCode;
  appConfig: PublicAppConfig;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onChangeTab: (tab: WorkspaceTab) => void;
  onToggleTheme: () => void;
}

function formatShortDate(ts: number, uiLanguage: UiLanguageCode): string {
  const date = new Date(ts);
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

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

  if (sameDay) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString(locale, { day: '2-digit', month: 'short' });
}

export function Sidebar({
  conversations,
  activeConversationId,
  activeTab,
  theme,
  uiLanguage,
  appConfig,
  mobileOpen,
  onCloseMobile,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onChangeTab,
  onToggleTheme,
}: SidebarProps) {
  const strings = getUiStrings(uiLanguage);

  const mobileNavItems = (
    [
      { id: 'chat', label: strings.nav.chat, enabled: true },
      { id: 'domaines', label: strings.nav.domaines, enabled: appConfig.enabledTabs.domaines },
      { id: 'actualites', label: strings.nav.actualites, enabled: appConfig.enabledTabs.actualites },
      { id: 'langues', label: strings.nav.langues, enabled: appConfig.enabledTabs.langues },
      { id: 'studio', label: strings.nav.studio, enabled: appConfig.enabledTabs.studio },
      { id: 'parametres', label: strings.nav.parametres, enabled: true },
    ] as const
  ).filter((item) => item.enabled);

  const sidebarBody = (
    <aside
      aria-label={`Navigation ${appConfig.appName}`}
      className="flex flex-col h-full w-[284px] max-w-[85vw] bg-[#0B1611] text-[#F2F5F3] border-r border-[#1A2A22]"
    >
      {/* Brand Lockup */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-[#1A2A22]">
        <div className="flex items-center gap-3 min-w-0">
          <RoLogo size={36} className="shrink-0" />
          <div className="min-w-0">
            <div className="font-display font-bold text-lg tracking-tight text-white leading-tight truncate">
              {appConfig.appName}
            </div>
            <p className="text-[11px] text-[#C9972C] truncate">{appConfig.slogan}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={strings.nav.closeMenu}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A9B8AF] hover:text-white hover:bg-[#15261E] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Action */}
      <div className="p-3.5">
        <button
          type="button"
          onClick={() => {
            onNewConversation();
            onCloseMobile();
          }}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] active:scale-[0.99] text-white font-medium text-sm flex items-center justify-center gap-2 transition-all border border-[#D4A534]/35 whitespace-nowrap"
        >
          <MessageSquarePlus className="w-4 h-4 text-[#E6BC5A] shrink-0" />
          <span>{strings.nav.newChat}</span>
        </button>
      </div>

      {/* Mobile Navigation Links */}
      <div className="px-3.5 pb-3 border-b border-[#1A2A22] lg:hidden">
        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[#11211A]">
          {mobileNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onChangeTab(item.id);
                onCloseMobile();
              }}
              className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-left ${
                activeTab === item.id
                  ? 'bg-[#0E6B43] text-white'
                  : 'text-[#A9B8AF] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversation History */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        <div className="px-2 pb-1.5 text-xs font-medium text-[#8EA196]">
          {strings.nav.historyTitle}
        </div>

        {conversations.length === 0 ? (
          <div className="px-3 py-6 text-xs leading-relaxed text-[#8EA196]">
            {strings.nav.historyEmpty}
          </div>
        ) : (
          conversations.map((conv) => {
            const domain = getLocalizedDomain(conv.mode, uiLanguage);
            const isActive = conv.id === activeConversationId && activeTab === 'chat';
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-[#152820] border border-[#C9972C]/40'
                    : 'hover:bg-[#12211A] border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectConversation(conv.id);
                    onCloseMobile();
                  }}
                  className="flex-1 min-w-0 min-h-[48px] px-2.5 py-2 text-left flex items-start gap-2.5"
                >
                  <span
                    className={`mt-0.5 shrink-0 ${
                      isActive ? 'text-[#D4A534]' : 'text-[#7FA490]'
                    }`}
                  >
                    <DomainIcon mode={conv.mode} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#F2F5F3] truncate">
                      {conv.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8EA196] tabular-nums truncate mt-0.5">
                      <span>{domain.shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(conv.updatedAt, uiLanguage)}</span>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConversation(conv.id);
                  }}
                  aria-label={conv.title}
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#7E9286] hover:text-[#F87171] lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Sidebar Footer: Settings & Theme */}
      <div className="p-3.5 border-t border-[#1A2A22] space-y-2 pb-safe">
        <button
          type="button"
          onClick={() => {
            onChangeTab('parametres');
            onCloseMobile();
          }}
          className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center justify-between transition-colors ${
            activeTab === 'parametres'
              ? 'bg-[#0E6B43] text-white'
              : 'bg-[#112019] hover:bg-[#162920] text-[#DAE4DE]'
          }`}
        >
          <span>{strings.nav.settingsOfferBtn}</span>
          <Settings className="w-4 h-4 text-[#D4A534]" />
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full min-h-[44px] px-3 rounded-xl bg-[#112019] hover:bg-[#162920] text-xs font-medium text-[#DAE4DE] flex items-center justify-between transition-colors"
        >
          <span>{theme === 'dark' ? strings.nav.themeDark : strings.nav.themeLight}</span>
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-[#D4A534]" />
          ) : (
            <Moon className="w-4 h-4 text-[#D4A534]" />
          )}
        </button>
        <p className="pt-1 px-1 text-[11px] text-[#7D9286] truncate">
          {appConfig.copyrightText}
        </p>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex h-full shrink-0">{sidebarBody}</div>

      {/* Mobile Android slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full flex">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
