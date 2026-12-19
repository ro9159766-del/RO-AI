import type { PublicAppConfig } from '../types/roai';

export const DEFAULT_PUBLIC_APP_CONFIG: PublicAppConfig = {
  appName: 'RO AI',
  slogan: "L'intelligence artificielle au service de l'Afrique et du monde.",
  ownerEmail: 'ro9159766@gmail.com',
  copyrightText: '© 2026 RO AI · ro9159766@gmail.com',
  announcement: '',
  enabledTabs: {
    domaines: true,
    actualites: true,
    langues: true,
    studio: true,
  },
  enableVoiceMode: true,
  plans: [
    {
      label: 'Formule 1 · Découverte',
      price: 'Gratuit',
      items: [
        'Discussions dans les 8 domaines mondiaux',
        'QCM & actualités Monde + Afrique',
        'Visuels SVG & vidéos parlantes gratuites',
      ],
    },
    {
      label: 'Formule 2 · Pass Pro International',
      price: '5 $ / 5 € · 2 500 FCFA / mois',
      items: [
        'Priorité haute & longs documents PDF',
        'Photos IA HD & vidéos photoréalistes',
        'Mobile Money (Afrique) ou Carte / Stripe (Monde)',
      ],
    },
    {
      label: 'Formule 3 · Écoles, PME & Équipes',
      price: 'Sur devis',
      items: [
        'Licences multi-utilisateurs pour écoles et entreprises',
        'Personnalisation multilingue & support dédié',
        'Facturation mensuelle ou annuelle internationale',
      ],
    },
  ],
  ctaLabel: 'Demander un accès Pro / Partenariat',
  ctaUrl: 'mailto:ro9159766@gmail.com?subject=Demande%20Offre%20Pro%20ou%20Partenariat%20RO%20AI',
  ownerClaimed: false,
  envKeyActive: false,
};

export function getSafeActionHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^mailto:[^\s<>"]+$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchPublicAppConfig(): Promise<PublicAppConfig | null> {
  try {
    const resp = await fetch('/api/config');
    if (!resp.ok) return null;
    const data = (await resp.json()) as Partial<PublicAppConfig>;
    if (!data || typeof data.appName !== 'string') return null;
    return {
      appName: data.appName,
      slogan: typeof data.slogan === 'string' ? data.slogan : DEFAULT_PUBLIC_APP_CONFIG.slogan,
      ownerEmail:
        typeof data.ownerEmail === 'string'
          ? data.ownerEmail
          : DEFAULT_PUBLIC_APP_CONFIG.ownerEmail,
      copyrightText:
        typeof data.copyrightText === 'string'
          ? data.copyrightText
          : DEFAULT_PUBLIC_APP_CONFIG.copyrightText,
      announcement: typeof data.announcement === 'string' ? data.announcement : '',
      enabledTabs: data.enabledTabs ?? DEFAULT_PUBLIC_APP_CONFIG.enabledTabs,
      enableVoiceMode:
        typeof data.enableVoiceMode === 'boolean' ? data.enableVoiceMode : true,
      plans:
        Array.isArray(data.plans) && data.plans.length === 3
          ? (data.plans as PublicAppConfig['plans'])
          : DEFAULT_PUBLIC_APP_CONFIG.plans,
      ctaLabel:
        typeof data.ctaLabel === 'string'
          ? data.ctaLabel
          : DEFAULT_PUBLIC_APP_CONFIG.ctaLabel,
      ctaUrl:
        typeof data.ctaUrl === 'string' ? data.ctaUrl : DEFAULT_PUBLIC_APP_CONFIG.ctaUrl,
      ownerClaimed: Boolean(data.ownerClaimed),
      envKeyActive: Boolean(data.envKeyActive),
    };
  } catch {
    return null;
  }
}
