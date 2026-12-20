export type DomainModeId =
  | 'general'
  | 'etudes'
  | 'concours'
  | 'commerce'
  | 'redaction'
  | 'culture'
  | 'agriculture'
  | 'langues';

export type WorkspaceTab =
  | 'chat'
  | 'hub'
  | 'domaines'
  | 'actualites'
  | 'langues'
  | 'studio'
  | 'outils'
  | 'exclusifs'
  | 'parametres';

export type UiLanguageCode = 'fr' | 'en' | 'es' | 'pt' | 'ar';

export type CurrencyCode =
  | 'FCFA'
  | 'EUR'
  | 'USD'
  | 'GBP'
  | 'CAD'
  | 'MAD'
  | 'NGN'
  | 'BRL';

export interface RoUserSettings {
  uiLanguage: UiLanguageCode;
  currency: CurrencyCode;
  defaultMode: DomainModeId;
  defaultLanguage: string;
  autoSpeak: boolean;
  speechRate: number;
  textScale: 'normal' | 'large';
}

export interface ChatImageAttachment {
  mimeType: string;
  data: string;
  previewUrl: string;
  name: string;
}

export interface ChatDocumentAttachment {
  mimeType: 'application/pdf';
  data: string;
  name: string;
  sizeBytes: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: number;
  image?: ChatImageAttachment;
  document?: ChatDocumentAttachment;
  error?: {
    code: string;
    message: string;
  };
}

export interface Conversation {
  id: string;
  title: string;
  mode: DomainModeId;
  languageHint: string;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface DomainDefinition {
  id: DomainModeId;
  title: string;
  shortLabel: string;
  description: string;
  placeholder: string;
  starterPrompts: string[];
}

export interface AfricanLanguageOption {
  code: string;
  name: string;
  category?: 'global' | 'africa';
  speechLocale?: string;
  regions: string;
  greeting: string;
  greetingMeaning: string;
  phoneticHint?: string;
  starterPrompts: string[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CashbookEntry {
  id: string;
  type: 'entree' | 'sortie';
  label: string;
  amount: number;
  createdAt: number;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  sourceType: 'officiel' | 'presse';
  publishedAt: string;
  category: 'institutions' | 'economie' | 'societe' | 'climat';
  region?: 'afrique' | 'monde';
}

export interface GeneratedVisualItem {
  id: string;
  engine: 'svg' | 'raster';
  prompt: string;
  style: string;
  aspectRatio: string;
  dataUrl: string;
  svgCode?: string;
  createdAt: number;
}

export interface OwnerPlanConfig {
  label: string;
  price: string;
  items: string[];
}

export interface OwnerEnabledTabs {
  domaines: boolean;
  actualites: boolean;
  langues: boolean;
  studio: boolean;
}

export interface PublicAppConfig {
  appName: string;
  slogan: string;
  ownerEmail: string;
  copyrightText: string;
  announcement: string;
  enabledTabs: OwnerEnabledTabs;
  enableVoiceMode: boolean;
  plans: [OwnerPlanConfig, OwnerPlanConfig, OwnerPlanConfig];
  ctaLabel: string;
  ctaUrl: string;
  ownerClaimed: boolean;
  envKeyActive: boolean;
}

export interface OwnerEditableConfig {
  appName: string;
  slogan: string;
  ownerEmail: string;
  copyrightText: string;
  announcement: string;
  customAiInstructions: string;
  enabledTabs: OwnerEnabledTabs;
  enableVoiceMode: boolean;
  plans: [OwnerPlanConfig, OwnerPlanConfig, OwnerPlanConfig];
  ctaLabel: string;
  ctaUrl: string;
}

export type SubmissionKind = 'feedback' | 'pro_request';
export type SubmissionStatus = 'nouveau' | 'lu' | 'traite';
export type FeedbackCategory =
  | 'suggestion'
  | 'bug'
  | 'qualite_ia'
  | 'appreciation';

export interface UserSubmission {
  id: string;
  kind: SubmissionKind;
  category?: FeedbackCategory;
  name: string;
  contact: string;
  plan?: string;
  rating?: number;
  message: string;
  status: SubmissionStatus;
  createdAt: string;
}

export interface OwnerReadinessItem {
  id: string;
  label: string;
  done: boolean;
  detail: string;
}

export interface OwnerReadinessPayload {
  provider: string;
  aiConfigured: boolean;
  ownerSecured: boolean;
  customInstructionsSet: boolean;
  externalPaymentUrlSet: boolean;
  newSubmissionsCount: number;
  totalSubmissionsCount: number;
  proRequestsCount: number;
  items: OwnerReadinessItem[];
}

