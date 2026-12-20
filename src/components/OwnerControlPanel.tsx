import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  CircleDashed,
  Download,
  Inbox,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type {
  OwnerEditableConfig,
  OwnerReadinessPayload,
  PublicAppConfig,
  SubmissionStatus,
  UserSubmission,
} from '../types/roai';
import { getApiHeaders } from '../utils/storage';

interface OwnerControlPanelProps {
  appConfig: PublicAppConfig;
  onConfigUpdated: (nextConfig: PublicAppConfig) => void;
}

export function OwnerControlPanel({
  appConfig,
  onConfigUpdated,
}: OwnerControlPanelProps) {
  // Session token stays strictly in React memory (never persisted to localStorage/sessionStorage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [draft, setDraft] = useState<OwnerEditableConfig | null>(null);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<OwnerReadinessPayload | null>(null);
  const [submissions, setSubmissions] = useState<UserSubmission[]>([]);
  const [inboxFilter, setInboxFilter] = useState<
    'all' | 'nouveau' | 'feedback' | 'pro_request'
  >('all');
  const [loadingInbox, setLoadingInbox] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const needsInitialClaim = !appConfig.envKeyActive && !appConfig.ownerClaimed;

  const ownerHeaders = (token: string | null) => ({
    ...getApiHeaders(true),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  const loadOwnerDashboard = async (token: string) => {
    setLoadingInbox(true);
    try {
      const [readyResp, subResp] = await Promise.all([
        fetch('/api/owner/readiness', { headers: ownerHeaders(token) }),
        fetch('/api/owner/submissions', { headers: ownerHeaders(token) }),
      ]);
      if (readyResp.ok) {
        setReadiness((await readyResp.json()) as OwnerReadinessPayload);
      }
      if (subResp.ok) {
        const subData = (await subResp.json()) as { submissions?: UserSubmission[] };
        setSubmissions(Array.isArray(subData.submissions) ? subData.submissions : []);
      }
    } catch {
      // Non-fatal dashboard refresh failure
    } finally {
      setLoadingInbox(false);
    }
  };

  const handleUpdateSubmissionStatus = async (
    id: string,
    nextStatus: SubmissionStatus
  ) => {
    if (!ownerToken) return;
    try {
      const resp = await fetch(`/api/owner/submissions/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: ownerHeaders(ownerToken),
        body: JSON.stringify({ status: nextStatus }),
      });
      if (resp.ok) {
        setSubmissions((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
        );
        void loadOwnerDashboard(ownerToken);
      }
    } catch {
      setErrorMsg('Impossible de mettre à jour le statut.');
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    if (!ownerToken) return;
    try {
      const resp = await fetch(`/api/owner/submissions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: ownerHeaders(ownerToken),
      });
      if (resp.ok) {
        setSubmissions((prev) => prev.filter((item) => item.id !== id));
        void loadOwnerDashboard(ownerToken);
      }
    } catch {
      setErrorMsg('Impossible de supprimer ce message.');
    }
  };

  const handleExportSubmissions = () => {
    const blob = new Blob([JSON.stringify(submissions, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ro-ai-retours-demandes-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredSubmissions = submissions.filter((item) => {
    if (inboxFilter === 'nouveau') return item.status === 'nouveau';
    if (inboxFilter === 'feedback') return item.kind === 'feedback';
    if (inboxFilter === 'pro_request') return item.kind === 'pro_request';
    return true;
  });

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (passcodeInput.trim().length < 8) {
      setErrorMsg('Choisissez un mot de passe d’au moins 8 caractères.');
      return;
    }
    if (passcodeInput.trim() !== confirmPasscode.trim()) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/owner/claim', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data?.error?.message ?? 'Impossible de configurer l’accès.');
        return;
      }
      setOwnerToken(data.token);
      setDraft(data.config as OwnerEditableConfig);
      onConfigUpdated(data.publicConfig as PublicAppConfig);
      setPasscodeInput('');
      setConfirmPasscode('');
      setStatusMsg('Votre espace propriétaire est désormais verrouillé et prêt.');
      void loadOwnerDashboard(data.token);
    } catch {
      setErrorMsg('Erreur réseau lors de la création de votre accès.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!passcodeInput.trim()) {
      setErrorMsg('Saisissez votre mot de passe propriétaire.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/owner/login', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data?.error?.message ?? 'Mot de passe incorrect.');
        return;
      }
      setOwnerToken(data.token);
      setDraft(data.config as OwnerEditableConfig);
      onConfigUpdated(data.publicConfig as PublicAppConfig);
      setPasscodeInput('');
      setStatusMsg('Accès propriétaire déverrouillé.');
      void loadOwnerDashboard(data.token);
    } catch {
      setErrorMsg('Erreur réseau lors de la connexion.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    const token = ownerToken;
    setOwnerToken(null);
    setDraft(null);
    setReadiness(null);
    setSubmissions([]);
    setStatusMsg(null);
    setErrorMsg(null);
    if (token) {
      try {
        await fetch('/api/owner/logout', {
          method: 'POST',
          headers: ownerHeaders(token),
        });
      } catch {
        // Ignore logout network error
      }
    }
  };

  const handleSave = async () => {
    if (!ownerToken || !draft) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/owner/config', {
        method: 'PUT',
        headers: ownerHeaders(ownerToken),
        body: JSON.stringify(draft),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (resp.status === 401) {
          setOwnerToken(null);
          setDraft(null);
        }
        setErrorMsg(data?.error?.message ?? 'Impossible d’enregistrer les changements.');
        return;
      }
      setDraft(data.config as OwnerEditableConfig);
      onConfigUpdated(data.publicConfig as PublicAppConfig);
      setStatusMsg('Tous vos changements sont enregistrés et actifs immédiatement.');
      void loadOwnerDashboard(ownerToken);
    } catch {
      setErrorMsg('Erreur réseau lors de l’enregistrement.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (!ownerToken) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (newPasscode.trim().length < 8) {
      setErrorMsg('Le nouveau mot de passe doit comporter au moins 8 caractères.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/owner/passcode', {
        method: 'POST',
        headers: ownerHeaders(ownerToken),
        body: JSON.stringify({ newPasscode: newPasscode.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data?.error?.message ?? 'Impossible de modifier le mot de passe.');
        return;
      }
      setNewPasscode('');
      setStatusMsg('Mot de passe propriétaire mis à jour.');
    } catch {
      setErrorMsg('Erreur réseau lors du changement de mot de passe.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportConfig = () => {
    if (!draft) return;
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draft.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'ro-ai'}-owner-config.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportConfig = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !draft) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<OwnerEditableConfig>;
        if (!parsed || typeof parsed !== 'object') {
          setErrorMsg('Fichier JSON invalide.');
          return;
        }
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                ...parsed,
                enabledTabs: {
                  ...prev.enabledTabs,
                  ...(parsed.enabledTabs ?? {}),
                },
                plans:
                  Array.isArray(parsed.plans) && parsed.plans.length === 3
                    ? (parsed.plans as OwnerEditableConfig['plans'])
                    : prev.plans,
              }
            : prev
        );
        setStatusMsg('Configuration importée. Cliquez sur « Enregistrer » pour l’appliquer.');
        setErrorMsg(null);
      } catch {
        setErrorMsg('Impossible de lire ce fichier JSON.');
      }
    };
    reader.readAsText(file);
  };

  const updatePlan = (index: 0 | 1 | 2, patch: Partial<OwnerEditableConfig['plans'][number]>) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextPlans = [...prev.plans] as OwnerEditableConfig['plans'];
      nextPlans[index] = { ...nextPlans[index], ...patch };
      return { ...prev, plans: nextPlans };
    });
  };

  return (
    <section
      aria-label="Espace Propriétaire et contrôle total"
      className="rounded-2xl border-2 border-[#0E6B43] dark:border-[#C9972C] bg-white dark:bg-[#111915] p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#0E6B43] dark:text-[#D4A534]">
            <Shield className="w-4 h-4" />
            <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
              05. Espace Propriétaire — Contrôle total
            </h3>
          </div>
          <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
            Modifiez librement le nom, le slogan, les consignes prioritaires de l’IA, les modules actifs, vos tarifs et votre lien de paiement. Protégé par votre mot de passe.
          </p>
        </div>

        {ownerToken && (
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="min-h-[38px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#43564B] dark:text-[#A5B7AC] hover:text-[#0B1611] dark:hover:text-white inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Verrouiller</span>
          </button>
        )}
      </div>

      {!ownerToken || !draft ? (
        <form
          onSubmit={needsInitialClaim ? handleClaim : handleLogin}
          className="space-y-4 max-w-md"
        >
          <div className="rounded-xl bg-[#F4F8F5] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229] p-3.5 text-xs text-[#33463C] dark:text-[#B8C7BE] flex items-start gap-2.5">
            {needsInitialClaim ? (
              <KeyRound className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534] shrink-0 mt-0.5" />
            ) : (
              <Lock className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534] shrink-0 mt-0.5" />
            )}
            <span>
              {needsInitialClaim
                ? 'Première ouverture : définissez votre mot de passe propriétaire (min. 8 caractères). Une fois défini, personne d’autre ne pourra modifier votre application.'
                : appConfig.envKeyActive
                  ? 'Saisissez votre clé propriétaire configurée sur le serveur pour déverrouiller tous les réglages.'
                  : 'Saisissez votre mot de passe propriétaire pour modifier votre application.'}
            </span>
          </div>

          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {needsInitialClaim ? 'Créer votre mot de passe propriétaire' : 'Mot de passe propriétaire'}
            </span>
            <input
              type="password"
              value={passcodeInput}
              onChange={(e) => setPasscodeInput(e.target.value)}
              autoComplete={needsInitialClaim ? 'new-password' : 'current-password'}
              placeholder="••••••••"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-sm text-[#0B1611] dark:text-white"
            />
          </label>

          {needsInitialClaim && (
            <label className="block space-y-1.5 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Confirmer le mot de passe
              </span>
              <input
                type="password"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                autoComplete="new-password"
                placeholder="••••••••"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-sm text-[#0B1611] dark:text-white"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Unlock className="w-4 h-4 text-[#E6BC5A]" />
            <span>
              {needsInitialClaim
                ? 'Activer et verrouiller mon contrôle'
                : 'Déverrouiller mon espace'}
            </span>
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          {/* Identity & Banner */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1611] dark:text-white">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#0E6B43] dark:text-[#D4A534]" />
              <span>Identité & message d’annonce</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Nom de votre application
                </span>
                <input
                  type="text"
                  maxLength={40}
                  value={draft.appName}
                  onChange={(e) => setDraft({ ...draft, appName: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Email officiel propriétaire
                </span>
                <input
                  type="email"
                  maxLength={120}
                  value={draft.ownerEmail}
                  onChange={(e) => setDraft({ ...draft, ownerEmail: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Slogan officiel
                </span>
                <input
                  type="text"
                  maxLength={140}
                  value={draft.slogan}
                  onChange={(e) => setDraft({ ...draft, slogan: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Mention de propriété / Copyright
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.copyrightText}
                  onChange={(e) => setDraft({ ...draft, copyrightText: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Bannière d’annonce en haut de l’application (laisser vide pour masquer)
                </span>
                <input
                  type="text"
                  maxLength={240}
                  value={draft.announcement}
                  onChange={(e) => setDraft({ ...draft, announcement: e.target.value })}
                  placeholder="Ex. : Bienvenue sur ma plateforme ! Nouvelles offres disponibles."
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
                />
              </label>
            </div>
          </div>

          {/* Creator AI Directives */}
          <label className="block space-y-1.5 text-xs pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821]">
            <span className="block font-semibold text-[#0B1611] dark:text-white">
              Vos consignes prioritaires pour l’IA (vous décidez son style et ses règles)
            </span>
            <span className="block text-[#596D62] dark:text-[#96A99E]">
              Ces instructions s’appliquent côté serveur à chaque conversation (invisibles pour les visiteurs).
            </span>
            <textarea
              rows={4}
              maxLength={4000}
              value={draft.customAiInstructions}
              onChange={(e) =>
                setDraft({ ...draft, customAiInstructions: e.target.value })
              }
              placeholder="Ex. : Tu es un assistant dédié à mes clients et étudiants. Sois direct, bienveillant, et termine toujours tes réponses commerciales par une proposition d’action concrète."
              className="w-full p-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs leading-relaxed text-[#0B1611] dark:text-white"
            />
          </label>

          {/* Enabled Modules */}
          <div className="space-y-2.5 pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821]">
            <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
              Modules activés dans votre application
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {(
                [
                  { key: 'domaines', label: 'Onglet Domaines' },
                  { key: 'actualites', label: 'Onglet Actualités' },
                  { key: 'langues', label: 'Onglet Langues' },
                  { key: 'studio', label: 'Studio Visuel' },
                ] as const
              ).map((mod) => (
                <label
                  key={mod.key}
                  className="min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] flex items-center gap-2 cursor-pointer text-[#0B1611] dark:text-white"
                >
                  <input
                    type="checkbox"
                    checked={draft.enabledTabs[mod.key]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        enabledTabs: {
                          ...draft.enabledTabs,
                          [mod.key]: e.target.checked,
                        },
                      })
                    }
                    className="accent-[#0E6B43] w-4 h-4"
                  />
                  <span>{mod.label}</span>
                </label>
              ))}

              <label className="min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] flex items-center gap-2 cursor-pointer text-[#0B1611] dark:text-white">
                <input
                  type="checkbox"
                  checked={draft.enableVoiceMode}
                  onChange={(e) =>
                    setDraft({ ...draft, enableVoiceMode: e.target.checked })
                  }
                  className="accent-[#0E6B43] w-4 h-4"
                />
                <span>Mode vocal</span>
              </label>
            </div>
          </div>

          {/* Pricing & Payment Link */}
          <div className="space-y-3 pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821]">
            <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
              Vos 3 formules, prix et lien de paiement / contact libre
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {([0, 1, 2] as const).map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] p-3 space-y-2 text-xs"
                >
                  <input
                    type="text"
                    maxLength={80}
                    value={draft.plans[idx].label}
                    onChange={(e) => updatePlan(idx, { label: e.target.value })}
                    aria-label={`Titre formule ${idx + 1}`}
                    className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] bg-white dark:bg-[#111915] font-medium text-[#0B1611] dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.plans[idx].price}
                    onChange={(e) => updatePlan(idx, { price: e.target.value })}
                    aria-label={`Prix formule ${idx + 1}`}
                    className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] bg-white dark:bg-[#111915] font-semibold text-[#0E6B43] dark:text-[#D4A534]"
                  />
                  <textarea
                    rows={3}
                    value={draft.plans[idx].items.join('\n')}
                    onChange={(e) =>
                      updatePlan(idx, {
                        items: e.target.value.split('\n').slice(0, 6),
                      })
                    }
                    aria-label={`Avantages formule ${idx + 1} (une ligne par point)`}
                    placeholder="Un avantage par ligne"
                    className="w-full p-2 rounded-lg border border-[#DCE4DD] dark:border-[#223229] bg-white dark:bg-[#111915] text-[11px] text-[#0B1611] dark:text-white"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Texte du bouton d’action / paiement
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={draft.ctaLabel}
                  onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Lien de paiement ou contact (Stripe, CinetPay, PayDunya, WhatsApp, mailto…)
                </span>
                <input
                  type="text"
                  maxLength={500}
                  value={draft.ctaUrl}
                  onChange={(e) => setDraft({ ...draft, ctaUrl: e.target.value })}
                  placeholder="https://... ou mailto:..."
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
                />
              </label>
            </div>
          </div>

          {/* Save & Portability Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821]">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="min-h-[42px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4 text-[#E6BC5A]" />
              <span>Enregistrer mes décisions</span>
            </button>

            <button
              type="button"
              onClick={handleExportConfig}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F2F6F3] dark:hover:bg-[#17241D]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exporter la config</span>
            </button>

            <input
              ref={importFileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportConfig}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="min-h-[42px] px-3.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F2F6F3] dark:hover:bg-[#17241D]"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importer</span>
            </button>
          </div>

          {!appConfig.envKeyActive && (
            <form
              onSubmit={handleChangePasscode}
              className="flex flex-wrap items-end gap-2.5 pt-3 border-t border-[#EBF0EC] dark:border-[#1B2821]"
            >
              <label className="space-y-1 text-xs flex-1 min-w-[200px]">
                <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                  Changer mon mot de passe propriétaire (optionnel)
                </span>
                <input
                  type="password"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Nouveau mot de passe (min. 8 caractères)"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
                />
              </label>
              <button
                type="submit"
                disabled={busy || newPasscode.trim().length < 8}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#1E2E26] disabled:opacity-40 text-white text-xs font-medium"
              >
                Mettre à jour
              </button>
            </form>
          )}

          {/* Launch Readiness Checklist */}
          <div className="space-y-3 pt-4 border-t border-[#EBF0EC] dark:border-[#1B2821]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-[#0B1611] dark:text-white">
                  État de préparation au lancement
                </div>
                {readiness && (
                  <p className="text-[11px] text-[#596D62] dark:text-[#96A99E] tabular-nums">
                    {readiness.items.filter((i) => i.done).length}/{readiness.items.length} points prêts · {readiness.newSubmissionsCount} nouveau(x) message(s) · {readiness.proRequestsCount} demande(s) Pro
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={loadingInbox}
                onClick={() => ownerToken && void loadOwnerDashboard(ownerToken)}
                className="min-h-[36px] px-3 rounded-lg border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#F2F6F3] dark:hover:bg-[#17241D]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
            </div>

            {readiness && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {readiness.items.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] p-3 flex items-start gap-2.5 text-xs"
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0E6B43] dark:text-[#4CD094] shrink-0 mt-0.5" />
                    ) : (
                      <CircleDashed className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-medium text-[#0B1611] dark:text-white">
                        {item.label}{' '}
                        <span className="font-normal text-[#596D62] dark:text-[#96A99E]">
                          · {item.done ? 'Prêt' : 'À compléter'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#596D62] dark:text-[#96A99E] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Private Inbox: Feedback & Pro Requests */}
          <div className="space-y-3 pt-4 border-t border-[#EBF0EC] dark:border-[#1B2821]">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1611] dark:text-white">
                <Inbox className="w-4 h-4 text-[#0E6B43] dark:text-[#D4A534]" />
                <span>Boîte de réception — Retours & Demandes Pro</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229]">
                  {(
                    [
                      { id: 'all', label: 'Tout' },
                      { id: 'nouveau', label: 'Nouveaux' },
                      { id: 'feedback', label: 'Retours' },
                      { id: 'pro_request', label: 'Demandes Pro' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInboxFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                        inboxFilter === tab.id
                          ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                          : 'text-[#596D62] dark:text-[#96A99E] hover:text-[#0B1611] dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {submissions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportSubmissions}
                    className="min-h-[34px] px-2.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] text-[11px] font-medium text-[#0B1611] dark:text-white inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exporter</span>
                  </button>
                )}
              </div>
            </div>

            {filteredSubmissions.length === 0 ? (
              <p className="text-xs text-[#596D62] dark:text-[#96A99E] py-3">
                Aucun message dans cette vue pour le moment. Les avis utilisateurs et demandes d’accès Pro apparaîtront ici automatiquement.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredSubmissions.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#596D62] dark:text-[#96A99E]">
                        <span className="font-semibold text-[#0B1611] dark:text-white">
                          {item.kind === 'pro_request' ? 'Demande Pro' : 'Retour utilisateur'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.name}</span>
                        {item.plan && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.plan}</span>
                          </>
                        )}
                        {item.rating !== undefined && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{item.rating}/5</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>
                          {item.status === 'nouveau'
                            ? 'Nouveau'
                            : item.status === 'lu'
                              ? 'Lu'
                              : 'Traité'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(item.createdAt).toLocaleDateString('fr-FR')}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-[#1E2E26] dark:text-[#DAE4DE] whitespace-pre-wrap leading-relaxed">
                      {item.message}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#43564B] dark:text-[#A5B7AC]">
                        {item.contact ? `Contact : ${item.contact}` : 'Aucun contact laissé'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {item.status !== 'lu' && (
                          <button
                            type="button"
                            onClick={() => void handleUpdateSubmissionStatus(item.id, 'lu')}
                            className="min-h-[30px] px-2.5 rounded-lg border border-[#DCE4DD] dark:border-[#223229] text-[11px] font-medium text-[#0B1611] dark:text-white"
                          >
                            Marquer lu
                          </button>
                        )}
                        {item.status !== 'traite' && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateSubmissionStatus(item.id, 'traite')
                            }
                            className="min-h-[30px] px-2.5 rounded-lg bg-[#0E6B43] text-white text-[11px] font-medium"
                          >
                            Traité
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Supprimer ce message"
                          onClick={() => void handleDeleteSubmission(item.id)}
                          className="min-h-[30px] min-w-[30px] rounded-lg border border-[#DC2626]/30 text-[#B91C1C] dark:text-[#FCA5A5] inline-flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {statusMsg && (
        <p className="text-xs font-medium text-[#0E6B43] dark:text-[#4CD094] flex items-center gap-1.5">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
          {errorMsg}
        </p>
      )}
    </section>
  );
}
