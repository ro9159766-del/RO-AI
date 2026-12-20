import type {
  Conversation,
  CurrencyCode,
  DomainModeId,
  RoUserSettings,
  UiLanguageCode,
} from '../types/roai';

const CONVERSATIONS_KEY = 'ro_ai_conversations_v1';
const THEME_KEY = 'ro_ai_theme_v1';
const CLIENT_ID_KEY = 'ro_ai_client_id_v1';
const SETTINGS_KEY = 'ro_ai_settings_v1';
const STUDIO_HISTORY_KEY = 'ro_ai_visual_studio_v1';

const VALID_UI_LANGUAGES = new Set<UiLanguageCode>(['fr', 'en', 'es', 'pt', 'ar']);
const VALID_CURRENCIES = new Set<CurrencyCode>([
  'FCFA',
  'EUR',
  'USD',
  'GBP',
  'CAD',
  'MAD',
  'NGN',
  'BRL',
]);

function detectInitialUiLanguage(): UiLanguageCode {
  if (typeof navigator === 'undefined') return 'fr';
  const raw = (navigator.language || 'fr').toLowerCase();
  if (raw.startsWith('en')) return 'en';
  if (raw.startsWith('es')) return 'es';
  if (raw.startsWith('pt')) return 'pt';
  if (raw.startsWith('ar')) return 'ar';
  return 'fr';
}

function getDefaultSettings(): RoUserSettings {
  const detectedLang = detectInitialUiLanguage();
  const defaultCurrency: CurrencyCode =
    detectedLang === 'en'
      ? 'USD'
      : detectedLang === 'pt'
        ? 'BRL'
        : detectedLang === 'es'
          ? 'EUR'
          : 'FCFA';
  return {
    uiLanguage: detectedLang,
    currency: defaultCurrency,
    defaultMode: 'general',
    defaultLanguage: detectedLang,
    autoSpeak: false,
    speechRate: 1.0,
    textScale: 'normal',
  };
}

const VALID_MODES = new Set<DomainModeId>([
  'general',
  'etudes',
  'concours',
  'commerce',
  'redaction',
  'culture',
  'agriculture',
  'langues',
]);

export function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `ro_${crypto.randomUUID().replace(/-/g, '')}`
        : `ro_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return 'ro_anonymous_client';
  }
}

export function getApiHeaders(withJson = true): Record<string, string> {
  return {
    ...(withJson ? { 'Content-Type': 'application/json' } : {}),
    'X-RO-Client-Id': getOrCreateClientId(),
  };
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Conversation[];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  const trimmed = conversations.slice(0, 25);
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(trimmed));
  } catch {
    // If localStorage quota is exceeded by large images or PDFs, preserve text history without binary payloads
    try {
      const textOnly = trimmed.map((conv) => ({
        ...conv,
        messages: conv.messages.map((msg) => ({
          ...msg,
          image: undefined,
          document: msg.document
            ? {
                mimeType: msg.document.mimeType,
                data: '',
                name: msg.document.name,
                sizeBytes: msg.document.sizeBytes,
              }
            : undefined,
        })),
      }));
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(textOnly));
    } catch {
      // Ignore storage failures silently
    }
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Ignore
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadSettings(): RoUserSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<RoUserSettings>;
    return {
      uiLanguage:
        parsed.uiLanguage && VALID_UI_LANGUAGES.has(parsed.uiLanguage)
          ? parsed.uiLanguage
          : defaults.uiLanguage,
      currency:
        parsed.currency && VALID_CURRENCIES.has(parsed.currency)
          ? parsed.currency
          : defaults.currency,
      defaultMode:
        parsed.defaultMode && VALID_MODES.has(parsed.defaultMode)
          ? parsed.defaultMode
          : defaults.defaultMode,
      defaultLanguage:
        typeof parsed.defaultLanguage === 'string' && parsed.defaultLanguage.trim()
          ? parsed.defaultLanguage.trim().slice(0, 16)
          : defaults.defaultLanguage,
      autoSpeak: Boolean(parsed.autoSpeak),
      speechRate:
        typeof parsed.speechRate === 'number' &&
        parsed.speechRate >= 0.7 &&
        parsed.speechRate <= 1.4
          ? parsed.speechRate
          : defaults.speechRate,
      textScale: parsed.textScale === 'large' ? 'large' : 'normal',
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: RoUserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function getSavedVisualCount(): number {
  try {
    const raw = localStorage.getItem(STUDIO_HISTORY_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function clearLocalAppData(): void {
  try {
    localStorage.removeItem(CONVERSATIONS_KEY);
    localStorage.removeItem(STUDIO_HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function exportConversationsJson(conversations: Conversation[]): void {
  const safePayload = {
    app: 'RO AI',
    exportedAt: new Date().toISOString(),
    conversationCount: conversations.length,
    conversations: conversations.map((conv) => ({
      id: conv.id,
      title: conv.title,
      mode: conv.mode,
      languageHint: conv.languageHint,
      updatedAt: new Date(conv.updatedAt).toISOString(),
      messages: conv.messages.map((m) => ({
        role: m.role,
        text: m.text,
        createdAt: new Date(m.createdAt).toISOString(),
        documentName: m.document?.name,
        imageName: m.image?.name,
      })),
    })),
  };

  const blob = new Blob([JSON.stringify(safePayload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ro-ai-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseImportedConversationsJson(rawText: string): {
  conversations?: Conversation[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as { conversations?: unknown };
    const list = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray(parsed.conversations)
        ? parsed.conversations
        : null;

    if (!list) {
      return { error: 'Ce fichier ne contient pas de sauvegarde RO AI valide.' };
    }

    const sanitized: Conversation[] = [];
    for (const rawConv of list.slice(0, 25)) {
      if (!rawConv || typeof rawConv !== 'object') continue;
      const c = rawConv as Record<string, unknown>;
      const rawMessages = Array.isArray(c.messages) ? c.messages : [];
      const messages = rawMessages
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .slice(0, 120)
        .map((m, i) => {
          const role: 'user' | 'assistant' = m.role === 'assistant' ? 'assistant' : 'user';
          const text = typeof m.text === 'string' ? m.text.slice(0, 16000) : '';
          const parsedTs =
            typeof m.createdAt === 'number'
              ? m.createdAt
              : typeof m.createdAt === 'string'
                ? Date.parse(m.createdAt)
                : Date.now();
          return {
            id:
              typeof m.id === 'string' && m.id.trim()
                ? m.id.trim().slice(0, 80)
                : `imp_msg_${Date.now()}_${i}`,
            role,
            text,
            createdAt: Number.isFinite(parsedTs) ? parsedTs : Date.now(),
          };
        })
        .filter((m) => m.text.trim().length > 0);

      if (messages.length === 0) continue;

      const modeCandidate = c.mode as DomainModeId;
      const mode: DomainModeId = VALID_MODES.has(modeCandidate) ? modeCandidate : 'general';
      const parsedUpdated =
        typeof c.updatedAt === 'number'
          ? c.updatedAt
          : typeof c.updatedAt === 'string'
            ? Date.parse(c.updatedAt)
            : messages[messages.length - 1].createdAt;

      sanitized.push({
        id:
          typeof c.id === 'string' && c.id.trim()
            ? c.id.trim().slice(0, 80)
            : `imp_conv_${Date.now()}_${sanitized.length}`,
        title:
          typeof c.title === 'string' && c.title.trim()
            ? c.title.trim().slice(0, 120)
            : messages[0].text.slice(0, 60),
        mode,
        languageHint:
          typeof c.languageHint === 'string' && c.languageHint.trim()
            ? c.languageHint.trim().slice(0, 16)
            : 'fr',
        messages,
        updatedAt: Number.isFinite(parsedUpdated) ? parsedUpdated : Date.now(),
      });
    }

    if (sanitized.length === 0) {
      return { error: 'Aucune conversation exploitable trouvée dans ce fichier.' };
    }

    return { conversations: sanitized };
  } catch {
    return { error: 'Impossible de lire ce fichier JSON.' };
  }
}

