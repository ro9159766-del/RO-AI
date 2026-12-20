import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  AudioLines,
  Award,
  Check,
  Copy,
  FilePenLine,
  FileText,
  Image as ImageIcon,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  Paperclip,
  RotateCcw,
  Sprout,
  Square,
  Store,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AfricanNewsView } from './components/AfricanNewsView';
import { AgricultureStudio } from './components/AgricultureStudio';
import { CommerceToolbox } from './components/CommerceToolbox';
import { ConcoursQuizStudio } from './components/ConcoursQuizStudio';
import { DomainIcon } from './components/DomainIcon';
import { DomainsDirectory } from './components/DomainsDirectory';
import { LanguagesHub } from './components/LanguagesHub';
import { MarkdownMessage } from './components/MarkdownMessage';
import { RedactionStudio } from './components/RedactionStudio';
import { RoLogo } from './components/RoLogo';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { VisualStudioView } from './components/VisualStudioView';
import { VoiceConversationModal } from './components/VoiceConversationModal';
import {
  AFRICAN_LANGUAGES,
  DOMAIN_DEFINITIONS,
  getDomainById,
  getLanguageByCode,
  getSpeechLocale,
} from './data/domains';
import {
  getLocalizedDomain,
  getUiSpeechLocale,
  getUiStrings,
  UI_LANGUAGES,
} from './data/i18n';
import { AiToolsLabView } from './components/AiToolsLabView';
import { ExclusiveLabView } from './components/ExclusiveLabView';
import { UnifiedHubView } from './components/UnifiedHubView';
import type {
  ChatDocumentAttachment,
  ChatImageAttachment,
  ChatMessage,
  Conversation,
  DomainModeId,
  PublicAppConfig,
  RoUserSettings,
  UiLanguageCode,
  WorkspaceTab,
} from './types/roai';
import { DEFAULT_PUBLIC_APP_CONFIG, fetchPublicAppConfig } from './utils/appConfig';
import { prepareImageAttachment } from './utils/imageCompress';
import { formatFileSize, preparePdfAttachment } from './utils/pdfAttachment';
import {
  clearLocalAppData,
  getApiHeaders,
  loadConversations,
  loadSettings,
  loadTheme,
  saveConversations,
  saveSettings,
  saveTheme,
} from './utils/storage';
import {
  createSpeechRecognizer,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from './utils/voice';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function buildConversationTitle(
  text: string,
  mode: DomainModeId,
  documentName?: string
): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    if (documentName) {
      const shortDoc = documentName.replace(/\s+/g, ' ').trim();
      return shortDoc.length > 46 ? `${shortDoc.slice(0, 45)}…` : shortDoc;
    }
    return `${getDomainById(mode).shortLabel} · Image`;
  }
  return cleaned.length > 46 ? `${cleaned.slice(0, 45)}…` : cleaned;
}

export default function App() {
  const [settings, setSettings] = useState<RoUserSettings>(() => loadSettings());
  const [appConfig, setAppConfig] = useState<PublicAppConfig>(DEFAULT_PUBLIC_APP_CONFIG);
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    () => loadConversations()[0]?.id ?? null
  );
  const [selectedMode, setSelectedMode] = useState<DomainModeId>(
    () => loadConversations()[0]?.mode ?? loadSettings().defaultMode
  );
  const [selectedLanguage, setSelectedLanguage] = useState<string>(
    () => loadConversations()[0]?.languageHint ?? loadSettings().defaultLanguage
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<ChatImageAttachment | null>(null);
  const [pendingDocument, setPendingDocument] =
    useState<ChatDocumentAttachment | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [studioDraftPrompt, setStudioDraftPrompt] = useState('');
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [activeDomainStudioOpen, setActiveDomainStudioOpen] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceChatOpen, setVoiceChatOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechRecognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceBaseTextRef = useRef<string>('');
  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;
  const activeConversationIdRef = useRef<string | null>(activeConversationId);
  activeConversationIdRef.current = activeConversationId;
  const voiceChatOpenRef = useRef(voiceChatOpen);
  voiceChatOpenRef.current = voiceChatOpen;

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const strings = useMemo(
    () => getUiStrings(settings.uiLanguage),
    [settings.uiLanguage]
  );

  const currentModeId = activeConversation?.mode ?? selectedMode;
  const activeLangCode = activeConversation?.languageHint ?? selectedLanguage;

  const currentDomain = useMemo(
    () => ({
      id: currentModeId,
      ...getLocalizedDomain(currentModeId, settings.uiLanguage),
    }),
    [currentModeId, settings.uiLanguage]
  );

  const currentLanguage = useMemo(
    () => getLanguageByCode(activeLangCode),
    [activeLangCode]
  );

  const activeSpeechLocale = useMemo(() => {
    if (['fr', 'en', 'es', 'ar', 'pt', 'de', 'zh'].includes(activeLangCode)) {
      return getSpeechLocale(activeLangCode);
    }
    return getUiSpeechLocale(settings.uiLanguage);
  }, [activeLangCode, settings.uiLanguage]);

  // Sync theme, document lang and RTL direction on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.lang = settings.uiLanguage;
    root.dir = settings.uiLanguage === 'ar' ? 'rtl' : 'ltr';
    saveTheme(theme);
  }, [theme, settings.uiLanguage]);

  // Persist conversations
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // Persist user settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Load live owner configuration
  useEffect(() => {
    void fetchPublicAppConfig().then((loaded) => {
      if (loaded) setAppConfig(loaded);
    });
  }, []);

  // Sync browser title and disabled tabs with owner decisions
  useEffect(() => {
    document.title = `${appConfig.appName} — ${appConfig.slogan}`;
    if (
      (activeTab === 'domaines' && !appConfig.enabledTabs.domaines) ||
      (activeTab === 'actualites' && !appConfig.enabledTabs.actualites) ||
      (activeTab === 'langues' && !appConfig.enabledTabs.langues) ||
      (activeTab === 'studio' && !appConfig.enabledTabs.studio)
    ) {
      setActiveTab('chat');
    }
    if (!appConfig.enableVoiceMode && voiceChatOpen) {
      setVoiceChatOpen(false);
    }
  }, [appConfig, activeTab, voiceChatOpen]);

  // Auto-scroll chat bottom during updates
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeConversation?.messages.length, isStreaming, activeTab]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [inputText]);

  // Stop voice dictation/playback cleanly on unmount
  useEffect(() => {
    return () => {
      try {
        speechRecognizerRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
      stopSpeaking();
    };
  }, []);

  const stopVoiceDictation = () => {
    if (speechRecognizerRef.current) {
      try {
        speechRecognizerRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      speechRecognizerRef.current = null;
    }
    setIsDictating(false);
  };

  const toggleVoiceDictation = () => {
    if (isDictating) {
      stopVoiceDictation();
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setImageError(
        "La dictée vocale n'est pas prise en charge par ce navigateur. Essayez Chrome, Edge ou Android WebView récent."
      );
      return;
    }
    const recognizer = createSpeechRecognizer(activeSpeechLocale);
    if (!recognizer) return;

    setImageError(null);
    voiceBaseTextRef.current = inputText.trim();
    recognizer.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i]?.[0]?.transcript ?? '';
      }
      const cleanTranscript = transcript.trim();
      const base = voiceBaseTextRef.current;
      setInputText(base ? `${base} ${cleanTranscript}` : cleanTranscript);
    };
    recognizer.onerror = (event) => {
      if (event?.error === 'not-allowed') {
        setImageError(
          "Accès au microphone refusé. Autorisez le micro dans les paramètres de votre navigateur."
        );
      }
      setIsDictating(false);
      speechRecognizerRef.current = null;
    };
    recognizer.onend = () => {
      setIsDictating(false);
      speechRecognizerRef.current = null;
    };

    try {
      speechRecognizerRef.current = recognizer;
      recognizer.start();
      setIsDictating(true);
    } catch {
      setIsDictating(false);
      speechRecognizerRef.current = null;
    }
  };

  const handleToggleSpeakMessage = (msgId: string, text: string) => {
    if (speakingMessageId === msgId) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    setSpeakingMessageId(msgId);
    const started = speakText(
      text,
      () => setSpeakingMessageId((curr) => (curr === msgId ? null : curr)),
      activeSpeechLocale,
      settings.speechRate
    );
    if (!started) {
      setSpeakingMessageId(null);
    }
  };

  const handleUpdateSettings = (patch: Partial<RoUserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.defaultMode && !activeConversationId) {
      setSelectedMode(patch.defaultMode);
    }
    if (patch.defaultLanguage && !activeConversationId) {
      setSelectedLanguage(patch.defaultLanguage);
    }
  };

  const handleSwitchUiLanguage = (nextUi: UiLanguageCode) => {
    const canSyncAiLang = ['fr', 'en', 'es', 'ar', 'pt'].includes(selectedLanguage);
    setSettings((prev) => ({
      ...prev,
      uiLanguage: nextUi,
      defaultLanguage: canSyncAiLang ? nextUi : prev.defaultLanguage,
    }));
    if (!activeConversationId && canSyncAiLang) {
      setSelectedLanguage(nextUi);
    }
  };

  const handleClearAllLocalData = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    stopSpeaking();
    setSpeakingMessageId(null);
    clearLocalAppData();
    setConversations([]);
    setActiveConversationId(null);
  };

  const handleImportConversations = (imported: Conversation[]) => {
    setConversations((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const merged = [
        ...imported.filter((c) => !existingIds.has(c.id)),
        ...prev,
      ]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 25);
      return merged;
    });
  };

  const handleNewConversation = (
    overrideMode?: DomainModeId,
    overrideLanguage?: string
  ) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    stopVoiceDictation();
    stopSpeaking();
    setSpeakingMessageId(null);
    setActiveConversationId(null);
    setSelectedMode(overrideMode ?? settings.defaultMode);
    setSelectedLanguage(overrideLanguage ?? settings.defaultLanguage);
    setActiveTab('chat');
    setImageError(null);
    setActiveDomainStudioOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  const handleSelectConversation = (id: string) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    stopVoiceDictation();
    stopSpeaking();
    setSpeakingMessageId(null);
    const found = conversations.find((c) => c.id === id);
    if (!found) return;
    setActiveConversationId(id);
    setSelectedMode(found.mode);
    setSelectedLanguage(found.languageHint);
    setActiveTab('chat');
    setImageError(null);
    setActiveDomainStudioOpen(false);
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
  };

  const handleModeChange = (mode: DomainModeId) => {
    setSelectedMode(mode);
    setActiveDomainStudioOpen(false);
    if (activeConversationId) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConversationId ? { ...c, mode } : c))
      );
    }
  };

  const handleLanguageChange = (code: string) => {
    setSelectedLanguage(code);
    if (activeConversationId) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversationId ? { ...c, languageHint: code } : c
        )
      );
    }
  };

  const handleAttachmentPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImageError(null);
    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    try {
      if (isPdf) {
        const preparedDoc = await preparePdfAttachment(file);
        setPendingDocument(preparedDoc);
        setPendingImage(null);
      } else {
        const preparedImg = await prepareImageAttachment(file);
        setPendingImage(preparedImg);
        setPendingDocument(null);
      }
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Impossible de charger le fichier.'
      );
    }
  };

  const runGeminiTurn = async (
    targetConvId: string,
    historyForRequest: ChatMessage[],
    assistantMessageId: string,
    mode: DomainModeId,
    languageHint: string
  ): Promise<string | null> => {
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    const filteredMessages = historyForRequest
      .filter(
        (m) =>
          !m.error &&
          (m.text.trim().length > 0 || m.image || Boolean(m.document?.data))
      )
      .map((m) => ({
        role: m.role,
        text: m.text,
        image: m.image
          ? { mimeType: m.image.mimeType, data: m.image.data }
          : undefined,
        document: m.document?.data
          ? { mimeType: m.document.mimeType, data: m.document.data }
          : undefined,
      }));
    const slicedMessages =
      filteredMessages.length > 30 ? filteredMessages.slice(-30) : filteredMessages;
    const firstUserIndex = slicedMessages.findIndex((m) => m.role === 'user');
    const payloadMessages =
      firstUserIndex > 0 ? slicedMessages.slice(firstUserIndex) : slicedMessages;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          messages: payloadMessages,
          mode,
          languageHint,
          stream: true,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorCode = 'HTTP_ERROR';
        let errorMsg = `Impossible d'obtenir une réponse du serveur RO AI (erreur ${response.status}). Veuillez réessayer.`;
        try {
          const json = await response.json();
          if (json?.error?.message) {
            errorMsg = json.error.message;
            errorCode = json.error.code ?? errorCode;
          }
        } catch {
          // Non-JSON response
        }
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id !== targetConvId
              ? conv
              : {
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === assistantMessageId
                      ? { ...m, error: { code: errorCode, message: errorMsg } }
                      : m
                  ),
                }
          )
        );
        return null;
      }

      if (!response.body) {
        throw new Error('Flux de réponse vide.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulatedText = '';
      let receivedErrorEvent = false;

      const processRawEvent = (rawEvent: string) => {
        const dataLines = rawEvent
          .split(/\r?\n/)
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim());

        if (dataLines.length === 0) return;

        let parsed: { type?: string; text?: string; code?: string; message?: string };
        try {
          parsed = JSON.parse(dataLines.join('\n'));
        } catch {
          return;
        }

        if (parsed.type === 'delta' && typeof parsed.text === 'string') {
          accumulatedText += parsed.text;
          const snapshot = accumulatedText;
          setConversations((prev) =>
            prev.map((conv) =>
              conv.id !== targetConvId
                ? conv
                : {
                    ...conv,
                    updatedAt: Date.now(),
                    messages: conv.messages.map((m) =>
                      m.id === assistantMessageId ? { ...m, text: snapshot } : m
                    ),
                  }
            )
          );
        } else if (parsed.type === 'error') {
          receivedErrorEvent = true;
          setConversations((prev) =>
            prev.map((conv) =>
              conv.id !== targetConvId
                ? conv
                : {
                    ...conv,
                    messages: conv.messages.map((m) =>
                      m.id === assistantMessageId
                        ? {
                            ...m,
                            error: {
                              code: parsed.code ?? 'STREAM_ERROR',
                              message:
                                parsed.message ??
                                'La génération a été interrompue.',
                            },
                          }
                        : m
                    ),
                  }
            )
          );
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          buffer += decoder.decode();
          if (buffer.trim()) {
            processRawEvent(buffer);
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          processRawEvent(rawEvent);
        }
      }

      if (!controller.signal.aborted && !receivedErrorEvent && !accumulatedText.trim()) {
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id !== targetConvId
              ? conv
              : {
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === assistantMessageId
                      ? {
                          ...m,
                          error: {
                            code: 'EMPTY_STREAM',
                            message:
                              "La réponse n'a pas pu être reçue. Vérifiez votre connexion et réessayez.",
                          },
                        }
                      : m
                  ),
                }
          )
        );
        return null;
      }

      if (
        !controller.signal.aborted &&
        !receivedErrorEvent &&
        accumulatedText.trim() &&
        settings.autoSpeak &&
        !voiceChatOpenRef.current
      ) {
        setSpeakingMessageId(assistantMessageId);
        const speechLocaleForTurn = ['fr', 'en', 'es', 'ar', 'pt', 'de', 'zh'].includes(
          languageHint
        )
          ? getSpeechLocale(languageHint)
          : getUiSpeechLocale(settings.uiLanguage);
        const started = speakText(
          accumulatedText,
          () =>
            setSpeakingMessageId((curr) =>
              curr === assistantMessageId ? null : curr
            ),
          speechLocaleForTurn,
          settings.speechRate
        );
        if (!started) {
          setSpeakingMessageId(null);
        }
      }

      return !controller.signal.aborted && !receivedErrorEvent && accumulatedText.trim()
        ? accumulatedText
        : null;
    } catch (err) {
      if (controller.signal.aborted) {
        return null;
      }
      const message =
        err instanceof Error && err.message
          ? `Erreur de connexion : ${err.message}`
          : 'Connexion interrompue. Vérifiez votre réseau et réessayez.';
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id !== targetConvId
            ? conv
            : {
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === assistantMessageId
                    ? { ...m, error: { code: 'NETWORK_ERROR', message } }
                    : m
                ),
              }
        )
      );
      return null;
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsStreaming(false);
    }
  };

  const handleVoiceTurn = async (spokenText: string): Promise<string | null> => {
    const cleanText = spokenText.trim();
    if (!cleanText || isStreaming) return null;

    const currentConvId = activeConversationIdRef.current;
    const currentConv = currentConvId
      ? conversationsRef.current.find((c) => c.id === currentConvId) ?? null
      : null;

    const modeToUse = currentConv?.mode ?? selectedMode;
    const langToUse = currentConv?.languageHint ?? selectedLanguage;
    const now = Date.now();

    const userMsg: ChatMessage = {
      id: createId(),
      role: 'user',
      text: cleanText,
      createdAt: now,
    };
    const assistantMsg: ChatMessage = {
      id: createId(),
      role: 'assistant',
      text: '',
      createdAt: now + 1,
    };

    let targetConvId = currentConv?.id ?? null;
    let historyForRequest: ChatMessage[] = [];

    if (!targetConvId || !currentConv) {
      targetConvId = createId();
      historyForRequest = [userMsg];
      const newConv: Conversation = {
        id: targetConvId,
        title: buildConversationTitle(cleanText, modeToUse),
        mode: modeToUse,
        languageHint: langToUse,
        messages: [userMsg, assistantMsg],
        updatedAt: now,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(targetConvId);
      activeConversationIdRef.current = targetConvId;
    } else {
      historyForRequest = [...currentConv.messages, userMsg];
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id !== targetConvId
            ? conv
            : {
                ...conv,
                updatedAt: now,
                messages: [...conv.messages, userMsg, assistantMsg],
              }
        )
      );
    }

    return await runGeminiTurn(
      targetConvId,
      historyForRequest,
      assistantMsg.id,
      modeToUse,
      langToUse
    );
  };

  const sendMessage = async (
    customText?: string,
    overrideMode?: DomainModeId,
    overrideLanguage?: string
  ) => {
    if (isStreaming) return;
    stopVoiceDictation();

    const textToSend = (customText ?? inputText).trim();
    const imageToSend = customText ? undefined : pendingImage ?? undefined;
    const documentToSend = customText ? undefined : pendingDocument ?? undefined;

    if (!textToSend && !imageToSend && !documentToSend) return;

    const modeToUse = overrideMode ?? activeConversation?.mode ?? selectedMode;
    const langToUse =
      overrideLanguage ?? activeConversation?.languageHint ?? selectedLanguage;

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: createId(),
      role: 'user',
      text: textToSend,
      image: imageToSend,
      document: documentToSend,
      createdAt: now,
    };
    const assistantMsg: ChatMessage = {
      id: createId(),
      role: 'assistant',
      text: '',
      createdAt: now + 1,
    };

    let targetConvId = activeConversationId;
    let historyForRequest: ChatMessage[] = [];

    if (!targetConvId || !activeConversation) {
      const newConvId = createId();
      targetConvId = newConvId;
      historyForRequest = [userMsg];
      const newConversation: Conversation = {
        id: newConvId,
        title: buildConversationTitle(textToSend, modeToUse, documentToSend?.name),
        mode: modeToUse,
        languageHint: langToUse,
        messages: [userMsg, assistantMsg],
        updatedAt: now,
      };
      setConversations((prev) => [newConversation, ...prev]);
      setActiveConversationId(newConvId);
    } else {
      historyForRequest = [...activeConversation.messages, userMsg];
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id !== targetConvId
            ? conv
            : {
                ...conv,
                mode: modeToUse,
                languageHint: langToUse,
                updatedAt: now,
                messages: [...conv.messages, userMsg, assistantMsg],
              }
        )
      );
    }

    if (!customText) {
      setInputText('');
      setPendingImage(null);
      setPendingDocument(null);
    }
    setImageError(null);
    setActiveTab('chat');

    await runGeminiTurn(
      targetConvId,
      historyForRequest,
      assistantMsg.id,
      modeToUse,
      langToUse
    );
  };

  const handleRetryMessage = async (assistantMsgId: string) => {
    if (!activeConversation || isStreaming) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsgId);
    if (idx <= 0) return;

    const historyUpToUser = activeConversation.messages.slice(0, idx);
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id !== activeConversation.id
          ? conv
          : {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, text: '', error: undefined } : m
              ),
            }
      )
    );

    await runGeminiTurn(
      activeConversation.id,
      historyUpToUser,
      assistantMsgId,
      activeConversation.mode,
      activeConversation.languageHint
    );
  };

  const handleCopyMessage = async (id: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(id);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const handleLaunchFromDomain = (mode: DomainModeId, prompt?: string) => {
    if (prompt) {
      if (isStreaming) {
        abortControllerRef.current?.abort();
        setIsStreaming(false);
      }
      setActiveConversationId(null);
      setSelectedMode(mode);
      setActiveTab('chat');
      const now = Date.now();
      const newConvId = createId();
      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        text: prompt,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: createId(),
        role: 'assistant',
        text: '',
        createdAt: now + 1,
      };
      const newConv: Conversation = {
        id: newConvId,
        title: buildConversationTitle(prompt, mode),
        mode,
        languageHint: selectedLanguage,
        messages: [userMsg, assistantMsg],
        updatedAt: now,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConvId);
      void runGeminiTurn(newConvId, [userMsg], assistantMsg.id, mode, selectedLanguage);
    } else {
      handleNewConversation(mode);
    }
  };

  const handleLaunchFromLanguage = (code: string, prompt?: string) => {
    const isGlobalUiLang = ['fr', 'en', 'es', 'ar', 'pt'].includes(code);
    const modeToUse: DomainModeId =
      isGlobalUiLang && !prompt ? selectedMode : 'langues';
    if (prompt) {
      if (isStreaming) {
        abortControllerRef.current?.abort();
        setIsStreaming(false);
      }
      setSelectedLanguage(code);
      setSelectedMode(modeToUse);
      setActiveTab('chat');
      const now = Date.now();
      const newConvId = createId();
      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        text: prompt,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: createId(),
        role: 'assistant',
        text: '',
        createdAt: now + 1,
      };
      const newConv: Conversation = {
        id: newConvId,
        title: buildConversationTitle(prompt, modeToUse),
        mode: modeToUse,
        languageHint: code,
        messages: [userMsg, assistantMsg],
        updatedAt: now,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConvId);
      void runGeminiTurn(newConvId, [userMsg], assistantMsg.id, modeToUse, code);
    } else {
      handleNewConversation(modeToUse, code);
    }
  };

  const hasMessages = Boolean(activeConversation && activeConversation.messages.length > 0);

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[#FAFBF9] dark:bg-[#090E0C] text-[#0E1411] dark:text-[#F2F5F3]">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        activeTab={activeTab}
        theme={theme}
        uiLanguage={settings.uiLanguage}
        appConfig={appConfig}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectConversation={handleSelectConversation}
        onNewConversation={() => handleNewConversation()}
        onDeleteConversation={handleDeleteConversation}
        onChangeTab={setActiveTab}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      />

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar Contract: 3 zones separated by gap-8 */}
        <header className="h-14 shrink-0 px-3 sm:px-6 border-b border-[#E2E8E3] dark:border-[#1B2821] bg-white/90 dark:bg-[#0D1411]/90 backdrop-blur-md flex items-center justify-between gap-4 sm:gap-8 pt-safe">
          {/* Zone 1: Brand / Drawer trigger */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={strings.nav.openMenu}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-1.5 flex items-center justify-center rounded-xl text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
            >
              <RoLogo size={28} className="lg:hidden shrink-0" />
              <span className="font-display font-bold text-base sm:text-lg tracking-tight text-[#0B1611] dark:text-white">
                {appConfig.appName}
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Typography Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden sm:flex items-center gap-6 text-sm font-medium"
          >
            {(
              [
                { id: 'chat', label: strings.nav.chat, enabled: true },
                { id: 'hub', label: strings.nav.hub, enabled: true },
                { id: 'parametres', label: strings.nav.parametres, enabled: true },
              ] as const
            )
              .filter((item) => item.enabled)
              .map((navItem) => {
                const active = activeTab === navItem.id;
                return (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => setActiveTab(navItem.id)}
                    className={`min-h-[40px] px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0E6B43] dark:border-[#D4A534] text-[#0B1611] dark:text-white font-semibold'
                        : 'border-transparent text-[#52655A] dark:text-[#98ABA0] hover:text-[#0B1611] dark:hover:text-white'
                    }`}
                  >
                    {navItem.label}
                  </button>
                );
              })}
          </nav>

          {/* Zone 3: Language Switcher + Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="ro-ui-lang-switcher">
              {strings.settings.uiLangLabel}
            </label>
            <select
              id="ro-ui-lang-switcher"
              value={settings.uiLanguage}
              onChange={(e) =>
                handleSwitchUiLanguage(e.target.value as UiLanguageCode)
              }
              className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#F5F8F6] dark:bg-[#131F19] text-xs font-semibold text-[#0B1611] dark:text-white cursor-pointer"
            >
              {UI_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.shortLabel}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => handleNewConversation()}
              className="min-h-[40px] sm:min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-[#D4A534]" />
              <span>{strings.nav.newShort}</span>
            </button>
          </div>
        </header>

        {/* Optional Owner Announcement Banner */}
        {appConfig.announcement.trim() && (
          <div className="shrink-0 px-4 py-2 bg-[#0B1611] dark:bg-[#13251D] border-b border-[#C9972C]/40 text-center text-xs font-medium text-[#F2F5F3]">
            {appConfig.announcement}
          </div>
        )}

        {/* Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto overscroll-contain">
          {activeTab === 'hub' ? (
            <UnifiedHubView
              uiLanguage={settings.uiLanguage}
              activeMode={selectedMode}
              activeLanguageCode={selectedLanguage}
              studioDraftPrompt={studioDraftPrompt}
              theme={theme}
              settings={settings}
              appConfig={appConfig}
              conversations={conversations}
              onToggleTheme={() =>
                setTheme((t) => (t === 'light' ? 'dark' : 'light'))
              }
              onUpdateSettings={handleUpdateSettings}
              onChangeCurrency={(currency) => handleUpdateSettings({ currency })}
              onConfigUpdated={setAppConfig}
              onClearAllLocalData={handleClearAllLocalData}
              onImportConversations={handleImportConversations}
              onLaunchChat={handleLaunchFromDomain}
              onLaunchLanguage={handleLaunchFromLanguage}
              onOpenVoiceModal={() => {
                if (!appConfig.enableVoiceMode) return;
                stopVoiceDictation();
                stopSpeaking();
                setVoiceChatOpen(true);
              }}
              onOpenChatTab={() => setActiveTab('chat')}
            />
          ) : activeTab === 'domaines' ? (
            <DomainsDirectory
              activeMode={selectedMode}
              uiLanguage={settings.uiLanguage}
              onSelectModeAndPrompt={handleLaunchFromDomain}
            />
          ) : activeTab === 'actualites' ? (
            <AfricanNewsView
              uiLanguage={settings.uiLanguage}
              onAnalyzeArticle={(prompt) =>
                handleLaunchFromDomain('general', prompt)
              }
            />
          ) : activeTab === 'langues' ? (
            <LanguagesHub
              activeLanguageCode={selectedLanguage}
              uiLanguage={settings.uiLanguage}
              onSelectLanguage={handleLaunchFromLanguage}
            />
          ) : activeTab === 'studio' ? (
            <VisualStudioView
              initialPrompt={studioDraftPrompt}
              onDiscussVisual={(prompt) =>
                handleLaunchFromDomain('redaction', prompt)
              }
            />
          ) : activeTab === 'outils' ? (
            <AiToolsLabView
              uiLanguage={settings.uiLanguage}
              defaultLanguageCode={selectedLanguage}
              onContinueInChat={(mode, prompt) =>
                handleLaunchFromDomain(mode, prompt)
              }
            />
          ) : activeTab === 'exclusifs' ? (
            <ExclusiveLabView
              uiLanguage={settings.uiLanguage}
              defaultLanguageCode={selectedLanguage}
              onContinueInChat={(mode, prompt) =>
                handleLaunchFromDomain(mode, prompt)
              }
            />
          ) : activeTab === 'parametres' ? (
            <SettingsView
              theme={theme}
              settings={settings}
              appConfig={appConfig}
              conversations={conversations}
              onToggleTheme={() =>
                setTheme((t) => (t === 'light' ? 'dark' : 'light'))
              }
              onUpdateSettings={handleUpdateSettings}
              onConfigUpdated={setAppConfig}
              onClearAllLocalData={handleClearAllLocalData}
              onImportConversations={handleImportConversations}
            />
          ) : !hasMessages ? (
            /* Empty / Welcome State */
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
              <div className="space-y-3 text-center sm:text-left">
                <div className="inline-flex items-center gap-2.5 text-xs font-medium text-[#0E6B43] dark:text-[#D4A534]">
                  <span>{appConfig.appName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{appConfig.slogan}</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight text-[#0B1611] dark:text-white text-balance">
                  {strings.hero.headline}
                </h1>
                <p className="text-sm sm:text-base text-[#4B5E53] dark:text-[#A9B8AF] max-w-2xl">
                  {strings.hero.subtitle}
                </p>
                <div className="pt-1 flex flex-wrap justify-center sm:justify-start gap-2.5">
                  {appConfig.enableVoiceMode && (
                    <button
                      type="button"
                      onClick={() => {
                        stopVoiceDictation();
                        stopSpeaking();
                        setVoiceChatOpen(true);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 border border-[#C9972C]/50 transition-colors"
                    >
                      <AudioLines className="w-4 h-4 text-[#E6BC5A]" />
                      <span>{strings.hero.voiceBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('hub')}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE4DD] dark:border-[#24362C] bg-white dark:bg-[#111915] hover:border-[#0E6B43] dark:hover:border-[#D4A534] text-[#0B1611] dark:text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
                  >
                    <span>{strings.nav.hub}</span>
                    <ArrowRight className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534]" />
                  </button>
                </div>
              </div>

              {/* 8 Domain Selector Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {DOMAIN_DEFINITIONS.map((domain) => {
                  const localized = getLocalizedDomain(
                    domain.id,
                    settings.uiLanguage
                  );
                  const isActive = domain.id === selectedMode;
                  return (
                    <button
                      key={domain.id}
                      type="button"
                      onClick={() => handleModeChange(domain.id)}
                      className={`min-h-[88px] p-3.5 rounded-2xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                        isActive
                          ? 'bg-[#0B1611] text-white border-[#C9972C]'
                          : 'bg-white dark:bg-[#111915] hover:bg-[#F3F7F4] dark:hover:bg-[#16221C] border-[#DFE6E0] dark:border-[#1E2C24]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={
                            isActive
                              ? 'text-[#D4A534]'
                              : 'text-[#0E6B43] dark:text-[#4CD094]'
                          }
                        >
                          <DomainIcon mode={domain.id} className="w-4 h-4" />
                        </span>
                        {isActive && (
                          <span className="text-[11px] font-medium text-[#D4A534]">
                            {strings.hero.activeBadge}
                          </span>
                        )}
                      </div>
                      <div>
                        <div
                          className={`text-[13px] sm:text-sm font-display font-semibold leading-snug ${
                            isActive
                              ? 'text-white'
                              : 'text-[#0B1611] dark:text-white'
                          }`}
                        >
                          {localized.shortLabel}
                        </div>
                        <div
                          className={`text-[11px] line-clamp-1 mt-0.5 ${
                            isActive
                              ? 'text-[#B8C7BE]'
                              : 'text-[#617469] dark:text-[#8FA397]'
                          }`}
                        >
                          {localized.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedMode === 'redaction' && (
                <RedactionStudio
                  disabled={isStreaming}
                  onLaunchPrompt={(prompt) => void sendMessage(prompt, 'redaction')}
                />
              )}

              {(selectedMode === 'concours' || selectedMode === 'etudes') && (
                <ConcoursQuizStudio
                  mode={selectedMode}
                  languageHint={activeLangCode}
                  disabled={isStreaming}
                  onLaunchPrompt={(prompt) => void sendMessage(prompt, selectedMode)}
                />
              )}

              {selectedMode === 'commerce' && (
                <CommerceToolbox
                  currency={settings.currency}
                  uiLanguage={settings.uiLanguage}
                  onChangeCurrency={(currency) =>
                    handleUpdateSettings({ currency })
                  }
                  disabled={isStreaming}
                  onLaunchPrompt={(prompt) => void sendMessage(prompt, 'commerce')}
                />
              )}

              {selectedMode === 'agriculture' && (
                <AgricultureStudio
                  disabled={isStreaming}
                  onLaunchPrompt={(prompt) => void sendMessage(prompt, 'agriculture')}
                />
              )}

              {/* Active Domain Starter Prompts */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[#5E7166] dark:text-[#98ABA0]">
                  <span>
                    {strings.hero.suggestionsFor}{' '}
                    <strong className="text-[#0B1611] dark:text-white">
                      {currentDomain.title}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('domaines')}
                    className="text-[#0E6B43] dark:text-[#D4A534] font-medium hover:underline whitespace-nowrap shrink-0"
                  >
                    {strings.hero.allDomains}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {currentDomain.starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="min-h-[56px] p-3.5 rounded-2xl border border-[#DFE6E0] dark:border-[#1E2C24] bg-white dark:bg-[#111915] hover:border-[#0E6B43] dark:hover:border-[#D4A534] text-left text-[13px] leading-snug text-[#1B2B23] dark:text-[#DCE6DF] transition-colors flex items-start justify-between gap-2"
                    >
                      <span className="line-clamp-3">{prompt}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Active Conversation Thread */
            <div className="max-w-3xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-6">
              {/* Unboxed Context Header */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6E63] dark:text-[#96A99E] pb-2 border-b border-[#E7ECE8] dark:border-[#1A2620]">
                <span className="font-medium text-[#0E6B43] dark:text-[#D4A534]">
                  {currentDomain.title}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {strings.hero.langTag} : {currentLanguage.name}
                </span>
              </div>

              {activeConversation?.messages.map((msg, msgIndex) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl bg-[#0B1611] dark:bg-[#152820] text-[#F5F7F5] px-4 py-3 space-y-2.5 border border-[#1E3329]">
                        {msg.document && (
                          <div className="flex items-center gap-2.5 rounded-xl bg-white/8 border border-white/15 px-3 py-2">
                            <div className="w-8 h-8 rounded-lg bg-[#0E6B43] flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4 text-[#E6BC5A]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium text-white truncate">
                                {msg.document.name}
                              </div>
                              <div className="text-[11px] text-[#B5C6BC] tabular-nums">
                                PDF · {formatFileSize(msg.document.sizeBytes)}
                              </div>
                            </div>
                          </div>
                        )}
                        {msg.image && (
                          <div className="rounded-xl overflow-hidden border border-white/10">
                            <img
                              src={msg.image.previewUrl}
                              alt={msg.image.name || 'Image jointe'}
                              referrerPolicy="no-referrer"
                              className="max-h-60 w-auto object-contain bg-black/30"
                            />
                          </div>
                        )}
                        {msg.text && (
                          <p
                            className={`leading-relaxed whitespace-pre-wrap break-words ${
                              settings.textScale === 'large'
                                ? 'text-[17px]'
                                : 'text-[15px]'
                            }`}
                          >
                            {msg.text}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                const prevUserMsg =
                  msgIndex > 0 ? activeConversation.messages[msgIndex - 1] : null;
                const wantsVisual =
                  prevUserMsg?.role === 'user' &&
                  /(g[ée]n[èe]re|cr[ée]e|dessine|fais|produis).{0,40}\b(image|illustration|affiche|logo|visuel|sch[ée]ma|photo|dessin|vid[ée]o|animation|clip|spot)\b/i.test(
                    prevUserMsg.text
                  );

                const isLastStreaming =
                  isStreaming &&
                  activeConversation.messages[activeConversation.messages.length - 1]
                    ?.id === msg.id;

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <div className="mt-0.5 shrink-0">
                      <RoLogo size={30} />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="text-xs font-semibold text-[#0B1611] dark:text-white flex items-center gap-2">
                        <span>RO AI</span>
                        {isLastStreaming && !msg.text && (
                          <span className="font-normal text-[#5C7065] dark:text-[#96A99E]">
                            {strings.hero.writingProgress}
                          </span>
                        )}
                      </div>

                      {msg.text && (
                        <MarkdownMessage
                          content={msg.text}
                          largeText={settings.textScale === 'large'}
                        />
                      )}

                      {(msg.error || (!isLastStreaming && !msg.text)) && (
                        <div
                          role="alert"
                          className="rounded-2xl border border-[#DC2626]/35 bg-[#FEF2F2] dark:bg-[#2A1215] px-4 py-3.5 text-sm text-[#991B1B] dark:text-[#FCA5A5] space-y-2.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626] dark:text-[#F87171]" />
                            <p className="leading-relaxed">
                              {msg.error?.message ??
                                "Aucune réponse n'a été reçue pour ce message. Cliquez sur Réessayer."}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleRetryMessage(msg.id)}
                            disabled={isStreaming}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{strings.hero.retry}</span>
                          </button>
                        </div>
                      )}

                      {!isLastStreaming && msg.text && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg.id, msg.text)}
                            className="min-h-[36px] px-2.5 rounded-lg text-xs text-[#596D62] dark:text-[#94A89C] hover:text-[#0B1611] dark:hover:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5 transition-colors"
                          >
                            {copiedMessageId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#0E6B43] dark:text-[#D4A534]" />
                                <span>{strings.hero.copied}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>{strings.hero.copy}</span>
                              </>
                            )}
                          </button>

                          {isSpeechSynthesisSupported() && (
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSpeakMessage(msg.id, msg.text)
                              }
                              className={`min-h-[36px] px-2.5 rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors ${
                                speakingMessageId === msg.id
                                  ? 'bg-[#EEF3EF] dark:bg-[#17241D] text-[#0E6B43] dark:text-[#D4A534] font-medium'
                                  : 'text-[#596D62] dark:text-[#94A89C] hover:text-[#0B1611] dark:hover:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D]'
                              }`}
                            >
                              {speakingMessageId === msg.id ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5" />
                                  <span>{strings.hero.stopListen}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>{strings.hero.listen}</span>
                                </>
                              )}
                            </button>
                          )}

                          {wantsVisual && prevUserMsg && (
                            <button
                              type="button"
                              onClick={() => {
                                setStudioDraftPrompt(prevUserMsg.text);
                                setActiveTab('studio');
                              }}
                              className="min-h-[36px] px-3 rounded-lg bg-[#0E6B43] hover:bg-[#128051] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-[#E6BC5A]" />
                              <span>{strings.hero.createVisual}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} className="h-2" />
            </div>
          )}
        </main>

        {/* Bottom Thumb-Zone Composer (visible in chat tab, or quick switcher) */}
        {activeTab === 'chat' && (
          <div className="shrink-0 border-t border-[#E2E8E3] dark:border-[#1B2821] bg-white/95 dark:bg-[#0D1411]/95 backdrop-blur-md px-3 sm:px-6 pt-2.5 pb-safe">
            <div className="max-w-3xl mx-auto space-y-2">
              {/* Compact Domain & Language Controls above keyboard */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <label className="sr-only" htmlFor="ro-mode-select">
                  Domaine d’assistance
                </label>
                <select
                  id="ro-mode-select"
                  value={activeConversation?.mode ?? selectedMode}
                  onChange={(e) => handleModeChange(e.target.value as DomainModeId)}
                  disabled={isStreaming}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] bg-[#F5F8F6] dark:bg-[#131F19] text-xs font-medium text-[#15241C] dark:text-[#E2EAE5] focus-visible:outline-2 focus-visible:outline-[#0E6B43]"
                >
                  {DOMAIN_DEFINITIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {strings.hero.domainTag} :{' '}
                      {getLocalizedDomain(d.id, settings.uiLanguage).shortLabel}
                    </option>
                  ))}
                </select>

                <label className="sr-only" htmlFor="ro-lang-select">
                  {strings.hero.langTag}
                </label>
                <select
                  id="ro-lang-select"
                  value={activeConversation?.languageHint ?? selectedLanguage}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  disabled={isStreaming}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] bg-[#F5F8F6] dark:bg-[#131F19] text-xs font-medium text-[#15241C] dark:text-[#E2EAE5] focus-visible:outline-2 focus-visible:outline-[#0E6B43]"
                >
                  {AFRICAN_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {strings.hero.langTag} : {l.name.split(' (')[0]}
                    </option>
                  ))}
                </select>

                {appConfig.enableVoiceMode && (
                  <button
                    type="button"
                    onClick={() => {
                      stopVoiceDictation();
                      stopSpeaking();
                      setVoiceChatOpen(true);
                    }}
                    disabled={isStreaming}
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#C9972C]/45 bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                  >
                    <AudioLines className="w-3.5 h-3.5 text-[#E6BC5A]" />
                    <span>{strings.hero.modeVocal}</span>
                  </button>
                )}

                {hasMessages &&
                  (currentDomain.id === 'redaction' ||
                    currentDomain.id === 'concours' ||
                    currentDomain.id === 'etudes' ||
                    currentDomain.id === 'commerce' ||
                    currentDomain.id === 'agriculture') && (
                    <button
                      type="button"
                      onClick={() => setActiveDomainStudioOpen((prev) => !prev)}
                      disabled={isStreaming}
                      className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                        activeDomainStudioOpen
                          ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white border-[#C9972C]'
                          : 'border-[#DCE4DD] dark:border-[#223229] bg-[#F5F8F6] dark:bg-[#131F19] text-[#0E6B43] dark:text-[#D4A534] hover:border-[#0E6B43] dark:hover:border-[#D4A534]'
                      }`}
                    >
                      {currentDomain.id === 'redaction' && (
                        <FilePenLine className="w-3.5 h-3.5" />
                      )}
                      {(currentDomain.id === 'concours' ||
                        currentDomain.id === 'etudes') && (
                        <Award className="w-3.5 h-3.5" />
                      )}
                      {currentDomain.id === 'commerce' && (
                        <Store className="w-3.5 h-3.5" />
                      )}
                      {currentDomain.id === 'agriculture' && (
                        <Sprout className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {activeDomainStudioOpen
                          ? strings.hero.closeTool
                          : currentDomain.id === 'redaction'
                            ? strings.hero.studioRedaction
                            : currentDomain.id === 'commerce'
                              ? strings.hero.studioCommerce
                              : currentDomain.id === 'agriculture'
                                ? strings.hero.studioAgro
                                : strings.hero.studioQuiz}
                      </span>
                    </button>
                  )}
              </div>

              {hasMessages && activeDomainStudioOpen && (
                <div className="max-h-[52dvh] overflow-y-auto overscroll-contain rounded-2xl">
                  {currentDomain.id === 'redaction' && (
                    <RedactionStudio
                      disabled={isStreaming}
                      onLaunchPrompt={(prompt) => {
                        setActiveDomainStudioOpen(false);
                        void sendMessage(prompt, 'redaction');
                      }}
                    />
                  )}
                  {(currentDomain.id === 'concours' ||
                    currentDomain.id === 'etudes') && (
                    <ConcoursQuizStudio
                      mode={currentDomain.id}
                      languageHint={activeLangCode}
                      disabled={isStreaming}
                      onLaunchPrompt={(prompt) => {
                        setActiveDomainStudioOpen(false);
                        void sendMessage(prompt, currentDomain.id);
                      }}
                    />
                  )}
                  {currentDomain.id === 'commerce' && (
                    <CommerceToolbox
                      currency={settings.currency}
                      uiLanguage={settings.uiLanguage}
                      onChangeCurrency={(currency) =>
                        handleUpdateSettings({ currency })
                      }
                      disabled={isStreaming}
                      onLaunchPrompt={(prompt) => {
                        setActiveDomainStudioOpen(false);
                        void sendMessage(prompt, 'commerce');
                      }}
                    />
                  )}
                  {currentDomain.id === 'agriculture' && (
                    <AgricultureStudio
                      disabled={isStreaming}
                      onLaunchPrompt={(prompt) => {
                        setActiveDomainStudioOpen(false);
                        void sendMessage(prompt, 'agriculture');
                      }}
                    />
                  )}
                </div>
              )}

              {imageError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-3 py-2 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-between gap-2"
                >
                  <span>{imageError}</span>
                  <button
                    type="button"
                    onClick={() => setImageError(null)}
                    aria-label="Fermer l'alerte"
                    className="p-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {pendingImage && (
                <div className="flex items-center gap-3 p-2 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#F4F8F5] dark:bg-[#131E18]">
                  <img
                    src={pendingImage.previewUrl}
                    alt={pendingImage.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#0B1611] dark:text-white truncate">
                      {pendingImage.name || 'Photo sélectionnée'}
                    </div>
                    <div className="text-[11px] text-[#5D7065] dark:text-[#96A99E]">
                      {strings.hero.readyImage}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    aria-label="Retirer l'image"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5D7065] hover:text-[#DC2626]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {pendingDocument && (
                <div className="flex items-center gap-3 p-2 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#F4F8F5] dark:bg-[#131E18]">
                  <div className="w-11 h-11 rounded-lg bg-[#0B1611] dark:bg-[#0E6B43]/30 border border-[#C9972C]/40 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[#D4A534]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#0B1611] dark:text-white truncate">
                      {pendingDocument.name}
                    </div>
                    <div className="text-[11px] text-[#5D7065] dark:text-[#96A99E] tabular-nums">
                      PDF ({formatFileSize(pendingDocument.sizeBytes)}) ·{' '}
                      {strings.hero.readyPdf}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingDocument(null)}
                    aria-label="Retirer le document PDF"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5D7065] hover:text-[#DC2626]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Message Input Form */}
              <form
                onSubmit={handleFormSubmit}
                className="flex items-end gap-2 rounded-2xl border border-[#CFDAD2] dark:border-[#25362D] bg-[#FAFBF9] dark:bg-[#111B16] p-1.5 focus-within:border-[#0E6B43] dark:focus-within:border-[#D4A534] transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,application/pdf,.pdf"
                  onChange={handleAttachmentPick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isStreaming}
                  aria-label={strings.hero.attachTitle}
                  title={strings.hero.attachTitle}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#46594E] dark:text-[#A9B8AF] hover:bg-[#EBF1EC] dark:hover:bg-[#1A2921] hover:text-[#0E6B43] dark:hover:text-[#D4A534] disabled:opacity-50 transition-colors shrink-0"
                >
                  <Paperclip className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={toggleVoiceDictation}
                  disabled={isStreaming}
                  aria-label={
                    isDictating ? strings.hero.micStop : strings.hero.micStart
                  }
                  title={
                    isDictating ? strings.hero.micStop : strings.hero.micStart
                  }
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors shrink-0 ${
                    isDictating
                      ? 'bg-[#DC2626] text-white animate-pulse'
                      : 'text-[#46594E] dark:text-[#A9B8AF] hover:bg-[#EBF1EC] dark:hover:bg-[#1A2921] hover:text-[#0E6B43] dark:hover:text-[#D4A534] disabled:opacity-50'
                  }`}
                >
                  {isDictating ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder={currentDomain.placeholder}
                  aria-label={currentDomain.placeholder}
                  className="flex-1 bg-transparent resize-none py-2.5 px-1 text-base sm:text-[15px] leading-snug text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none max-h-[148px]"
                />

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={handleStopStreaming}
                    aria-label={strings.hero.stopGen}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#1F2F27] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current text-[#D4A534]" />
                    <span className="hidden sm:inline">{strings.hero.stopGen}</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!inputText.trim() && !pendingImage && !pendingDocument}
                    aria-label={strings.hero.send}
                    className="min-h-[44px] min-w-[44px] sm:px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] disabled:text-[#7C8F84] text-white flex items-center justify-center gap-1.5 transition-colors shrink-0"
                  >
                    <ArrowUp className="w-5 h-5" />
                    <span className="hidden sm:inline text-xs font-medium">
                      {strings.hero.send}
                    </span>
                  </button>
                )}
              </form>

              <p className="hidden sm:block text-center text-[11px] text-[#6D8075] dark:text-[#819489]">
                {strings.hero.disclaimer}
              </p>
            </div>
          </div>
        )}
      </div>

      <VoiceConversationModal
        isOpen={voiceChatOpen}
        domainTitle={currentDomain.title}
        languageName={currentLanguage.name}
        languageHint={activeLangCode}
        uiLanguage={settings.uiLanguage}
        speechRate={settings.speechRate}
        onClose={() => setVoiceChatOpen(false)}
        onSendVoiceTurn={handleVoiceTurn}
      />
    </div>
  );
}
