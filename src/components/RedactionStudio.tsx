import { useState } from 'react';
import { ArrowRight, CheckCircle2, FilePenLine, Sparkles } from 'lucide-react';

interface RedactionStudioProps {
  disabled?: boolean;
  onLaunchPrompt: (prompt: string) => void;
}

type StudioTab = 'corriger' | 'modeles';

type ToneOption =
  | 'professionnel et administratif'
  | 'académique et soutenu'
  | 'chaleureux et respectueux'
  | 'clair, simple et direct';

type CorrectionGoal =
  | 'strict'
  | 'fluidifier'
  | 'formaliser';

interface DocumentTemplate {
  id: string;
  title: string;
  subtitle: string;
  recipientPlaceholder: string;
  contextPlaceholder: string;
  defaultTone: ToneOption;
}

const TONE_OPTIONS: Array<{ value: ToneOption; label: string }> = [
  { value: 'professionnel et administratif', label: 'Professionnel & administratif' },
  { value: 'académique et soutenu', label: 'Académique / Soutenu' },
  { value: 'chaleureux et respectueux', label: 'Chaleureux & respectueux' },
  { value: 'clair, simple et direct', label: 'Clair, simple & direct' },
];

const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'emploi',
    title: 'Demande d’emploi / Motivation',
    subtitle: 'Candidature spontanée ou réponse à une offre',
    recipientPlaceholder: 'Ex. : Directeur des Ressources Humaines, Entreprise X',
    contextPlaceholder: 'Ex. : Poste de comptable, 3 ans d’expérience, disponible immédiatement',
    defaultTone: 'professionnel et administratif',
  },
  {
    id: 'administratif',
    title: 'Courrier administratif officiel',
    subtitle: 'Mairie, ministère, université, direction ou stage',
    recipientPlaceholder: 'Ex. : Monsieur le Maire / Madame la Directrice',
    contextPlaceholder: 'Ex. : Demande de stage académique de 3 mois ou d’attestation',
    defaultTone: 'professionnel et administratif',
  },
  {
    id: 'client',
    title: 'Message client / WhatsApp pro',
    subtitle: 'Devis, suivi commande, relance courtoise ou excuse',
    recipientPlaceholder: 'Ex. : Client fidèle ou nouveau prospect',
    contextPlaceholder: 'Ex. : Relancer poliment pour un paiement ou confirmer une livraison',
    defaultTone: 'chaleureux et respectueux',
  },
  {
    id: 'compte_rendu',
    title: 'Compte rendu de réunion',
    subtitle: 'Entreprise, association, coopérative ou GIE',
    recipientPlaceholder: 'Ex. : Membres de l’association / Équipe projet',
    contextPlaceholder: 'Ex. : Réunion du 12 décembre sur le budget et les prochaines actions',
    defaultTone: 'clair, simple et direct',
  },
  {
    id: 'discours',
    title: 'Discours ou allocution',
    subtitle: 'Cérémonie, remerciement, mariage ou événement',
    recipientPlaceholder: 'Ex. : Invités, parents, collègues, autorités locales',
    contextPlaceholder: 'Ex. : Remerciement lors d’une cérémonie de remise de diplômes',
    defaultTone: 'chaleureux et respectueux',
  },
  {
    id: 'recommandation',
    title: 'Lettre de recommandation',
    subtitle: 'Appuyer un collaborateur, stagiaire ou étudiant',
    recipientPlaceholder: 'Ex. : Comité d’admission / Recruteur',
    contextPlaceholder: 'Ex. : Recommander Awa Diop après 2 ans comme assistante de gestion',
    defaultTone: 'académique et soutenu',
  },
];

export function RedactionStudio({
  disabled = false,
  onLaunchPrompt,
}: RedactionStudioProps) {
  const [tab, setTab] = useState<StudioTab>('corriger');
  const [draftText, setDraftText] = useState('');
  const [tone, setTone] = useState<ToneOption>('professionnel et administratif');
  const [goal, setGoal] = useState<CorrectionGoal>('fluidifier');

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    DOCUMENT_TEMPLATES[0].id
  );
  const [recipient, setRecipient] = useState('');
  const [context, setContext] = useState('');

  const activeTemplate =
    DOCUMENT_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
    DOCUMENT_TEMPLATES[0];

  const handleSelectTemplate = (tpl: DocumentTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTone(tpl.defaultTone);
  };

  const handleCorrectSubmit = () => {
    const cleaned = draftText.trim();
    if (!cleaned || disabled) return;

    const goalInstruction =
      goal === 'strict'
        ? 'Corrige uniquement les fautes d’orthographe, de grammaire, de conjugaison et de ponctuation sans changer mon style ni mes phrases.'
        : goal === 'formaliser'
          ? `Corrige toutes les fautes et reformule le texte dans un registre ${tone}, soigné et convaincant.`
          : `Corrige toutes les fautes et améliore la fluidité tout en gardant un ton ${tone}.`;

    const prompt = [
      goalInstruction,
      'Présente d’abord la « Version corrigée » complète et prête à être copiée, puis liste brièvement les « Principales corrections expliquées ».',
      '',
      'Texte à corriger :',
      cleaned,
    ].join('\n');

    setDraftText('');
    onLaunchPrompt(prompt);
  };

  const handleTemplateSubmit = () => {
    if (disabled) return;
    const recipientText = recipient.trim() || '[À préciser]';
    const contextText =
      context.trim() || 'Fournis une structure complète avec des champs [À compléter] clairs.';

    const prompt = [
      `Rédige un modèle complet de : ${activeTemplate.title} (${activeTemplate.subtitle}).`,
      `Ton souhaité : ${tone}.`,
      `Destinataire : ${recipientText}.`,
      `Informations et contexte : ${contextText}.`,
      'Respecte les conventions de correspondance francophone en Afrique, sans inventer de noms, adresses ou chiffres manquants (utilise des crochets [À compléter : ...] si nécessaire).',
    ].join('\n');

    setRecipient('');
    setContext('');
    onLaunchPrompt(prompt);
  };

  return (
    <section
      aria-label="Atelier Rédaction et Correction"
      className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF3EF] dark:bg-[#17261F] text-[#0E6B43] dark:text-[#D4A534] flex items-center justify-center shrink-0">
            <FilePenLine className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-display font-semibold text-[#0B1611] dark:text-white">
              Atelier Rédaction & Correction
            </h2>
            <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
              Corrigez un texte avec explications ou rédigez un document prêt à l’emploi.
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] self-start">
          <button
            type="button"
            onClick={() => setTab('corriger')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'corriger'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            Corriger un texte
          </button>
          <button
            type="button"
            onClick={() => setTab('modeles')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'modeles'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
            }`}
          >
            Modèles de documents
          </button>
        </div>
      </div>

      {tab === 'corriger' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Objectif
              </span>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as CorrectionGoal)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                <option value="strict">Corriger uniquement les fautes</option>
                <option value="fluidifier">Corriger et améliorer la fluidité</option>
                <option value="formaliser">Corriger et reformuler avec soin</option>
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Ton souhaité
              </span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as ToneOption)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <textarea
            rows={4}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Collez ici votre lettre, message, devoir ou paragraphe à corriger..."
            className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 py-2.5 text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
          />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <p className="text-[11px] text-[#5E7166] dark:text-[#8FA397]">
              Astuce : vous pouvez aussi joindre un PDF ou une photo d’un courrier avec le trombone ci-dessous.
            </p>
            <button
              type="button"
              disabled={!draftText.trim() || disabled}
              onClick={handleCorrectSubmit}
              className="min-h-[42px] px-4 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] disabled:text-[#7C8F84] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4 text-[#E6BC5A]" />
              <span>Corriger avec RO AI</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {DOCUMENT_TEMPLATES.map((tpl) => {
              const selected = tpl.id === selectedTemplateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    selected
                      ? 'bg-[#0B1611] text-white border-[#C9972C]'
                      : 'bg-[#FAFBF9] dark:bg-[#0D1511] border-[#E0E7E1] dark:border-[#1E2D25] hover:border-[#0E6B43] dark:hover:border-[#D4A534]'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      selected ? 'text-[#E6BC5A]' : 'text-[#0B1611] dark:text-white'
                    }`}
                  >
                    {tpl.title}
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 line-clamp-1 ${
                      selected
                        ? 'text-[#C2D0C8]'
                        : 'text-[#617469] dark:text-[#8FA397]'
                    }`}
                  >
                    {tpl.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Destinataire (optionnel)
              </span>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder={activeTemplate.recipientPlaceholder}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Ton du document
              </span>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as ToneOption)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
              Objet ou détails à inclure (optionnel)
            </span>
            <textarea
              rows={2}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder={activeTemplate.contextPlaceholder}
              className="w-full rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] px-3.5 py-2 text-xs sm:text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={disabled}
              onClick={handleTemplateSubmit}
              className="min-h-[42px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
              <span>Rédiger le document</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
