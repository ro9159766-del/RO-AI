import { useState, type FormEvent } from 'react';
import { Check, MessageSquareHeart, Send, Star } from 'lucide-react';
import type {
  FeedbackCategory,
  PublicAppConfig,
  SubmissionKind,
} from '../types/roai';
import { getApiHeaders } from '../utils/storage';

interface FeedbackProSectionProps {
  appConfig: PublicAppConfig;
  initialTab?: SubmissionKind;
}

const FEEDBACK_CATEGORIES: Array<{ value: FeedbackCategory; label: string }> = [
  { value: 'suggestion', label: 'Suggestion / amélioration' },
  { value: 'qualite_ia', label: 'Qualité ou erreur de réponse' },
  { value: 'bug', label: 'Problème technique' },
  { value: 'appreciation', label: 'Avis positif' },
];

export function FeedbackProSection({
  appConfig,
  initialTab = 'feedback',
}: FeedbackProSectionProps) {
  const [kind, setKind] = useState<SubmissionKind>(initialTab);
  const [category, setCategory] = useState<FeedbackCategory>('suggestion');
  const [rating, setRating] = useState<number>(5);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [plan, setPlan] = useState<string>(appConfig.plans[1]?.label ?? 'Pass Pro');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedMessage = message.trim();
    const trimmedContact = contact.trim();

    if (trimmedMessage.length < 10) {
      setErrorMsg('Merci d’écrire un message d’au moins 10 caractères.');
      return;
    }

    if (kind === 'pro_request' && !trimmedContact) {
      setErrorMsg('Indiquez votre e-mail ou numéro WhatsApp pour recevoir une réponse.');
      return;
    }

    setBusy(true);
    try {
      const resp = await fetch('/api/submissions', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          kind,
          category: kind === 'feedback' ? category : undefined,
          rating: kind === 'feedback' ? rating : undefined,
          name: name.trim(),
          contact: trimmedContact,
          plan: kind === 'pro_request' ? plan : undefined,
          message: trimmedMessage,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(
          data?.error?.message ?? 'Impossible d’envoyer votre message pour le moment.'
        );
        return;
      }

      setSuccessMsg(
        data?.message ??
          (kind === 'pro_request'
            ? 'Votre demande a bien été enregistrée.'
            : 'Merci pour votre retour !')
      );
      setMessage('');
      setName('');
      setContact('');
    } catch {
      setErrorMsg('Erreur réseau. Vérifiez votre connexion et réessayez.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="roai-feedback-section"
      aria-label="Retours utilisateurs et demandes Pro"
      className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#0E6B43] dark:text-[#D4A534]">
            <MessageSquareHeart className="w-4 h-4" />
            <h3 className="text-base font-display font-semibold text-[#0B1611] dark:text-white">
              Donner un avis ou demander un accès Pro
            </h3>
          </div>
          <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
            Vos retours arrivent directement dans la boîte de réception privée du propriétaire pour améliorer {appConfig.appName}.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229]">
          <button
            type="button"
            onClick={() => {
              setKind('feedback');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              kind === 'feedback'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#596D62] dark:text-[#96A99E] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            Retour / Avis
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('pro_request');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              kind === 'pro_request'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#596D62] dark:text-[#96A99E] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            Demande Pro / Partenariat
          </button>
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {kind === 'feedback' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Sujet de votre retour
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
              >
                {FEEDBACK_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1 text-xs">
              <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Note globale (optionnel)
              </span>
              <div className="flex items-center gap-1 min-h-[42px]">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Noter ${value} sur 5`}
                    onClick={() => setRating(value)}
                    className={`min-h-[38px] min-w-[38px] rounded-lg border inline-flex items-center justify-center transition-colors ${
                      value <= rating
                        ? 'border-[#C9972C] bg-[#C9972C]/15 text-[#9B7218] dark:text-[#E6BC5A]'
                        : 'border-[#DCE4DD] dark:border-[#223229] text-[#7E9286]'
                    }`}
                  >
                    <Star
                      className="w-4 h-4"
                      fill={value <= rating ? 'currentColor' : 'none'}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs text-[#596D62] dark:text-[#96A99E] tabular-nums">
                  {rating}/5
                </span>
              </div>
            </div>
          </div>
        ) : (
          <label className="block space-y-1 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              Formule souhaitée
            </span>
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            >
              {appConfig.plans.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} — {p.price}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="space-y-1 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              Votre nom (optionnel)
            </span>
            <input
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex. : Aminata, Moussa…"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
              {kind === 'pro_request'
                ? 'E-mail ou WhatsApp (requis)'
                : 'E-mail ou WhatsApp (optionnel)'}
            </span>
            <input
              type="text"
              maxLength={120}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              required={kind === 'pro_request'}
              placeholder="nom@exemple.com ou +226…"
              className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="block font-medium text-[#43564B] dark:text-[#A5B7AC]">
            {kind === 'pro_request'
              ? 'Décrivez votre besoin (usage, nombre de personnes, école/PME…)'
              : 'Votre message'}
          </span>
          <textarea
            rows={3}
            maxLength={1500}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              kind === 'pro_request'
                ? 'Ex. : Je souhaite activer le Pass Pro ou équiper mon école / équipe…'
                : 'Ex. : Ce qui vous a aidé, ce qui pourrait être plus clair ou une erreur constatée…'
            }
            className="w-full p-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs leading-relaxed text-[#0B1611] dark:text-white"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#596D62] dark:text-[#96A99E] tabular-nums">
            {message.trim().length}/1500 caractères
          </span>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-[#E6BC5A]" />
            <span>
              {busy
                ? 'Envoi…'
                : kind === 'pro_request'
                  ? 'Envoyer ma demande Pro'
                  : 'Envoyer mon retour'}
            </span>
          </button>
        </div>

        {successMsg && (
          <p className="text-xs font-medium text-[#0E6B43] dark:text-[#4CD094] flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </p>
        )}
        {errorMsg && (
          <p role="alert" className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">
            {errorMsg}
          </p>
        )}
      </form>
    </section>
  );
}
