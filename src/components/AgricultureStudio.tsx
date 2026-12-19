import { useState } from 'react';
import { ArrowRight, Leaf, Sparkles, Sprout } from 'lucide-react';

interface AgricultureStudioProps {
  disabled?: boolean;
  onLaunchPrompt: (prompt: string) => void;
}

type AgroTab = 'cultures' | 'elevage';

const CLIMATE_ZONES = [
  'Zone sahélienne (saison sèche longue)',
  'Zone soudanienne / savane',
  'Zone tropicale humide / forestière',
  'Zone côtière ou péri-urbaine (maraîchage)',
];

const CROPS = [
  'Maïs',
  'Mil / Sorgho',
  'Riz (irrigué ou pluvial)',
  'Tomate / Maraîchage',
  'Oignon',
  'Manioc / Igname',
  'Arachide / Niébé',
  'Cacao / Café / Anacarde',
];

const LIVESTOCK_TYPES = [
  'Aviculture (poulets de chair / pondeuses / poulets locaux)',
  'Petits ruminants (moutons / chèvres)',
  'Bovins (embouche / lait)',
  'Pisciculture (Tilapia / Silure)',
  'Porcins',
];

export function AgricultureStudio({
  disabled = false,
  onLaunchPrompt,
}: AgricultureStudioProps) {
  const [tab, setTab] = useState<AgroTab>('cultures');
  const [zone, setZone] = useState(CLIMATE_ZONES[1]);
  const [crop, setCrop] = useState(CROPS[0]);
  const [cropNeed, setCropNeed] = useState(
    'Itinéraire technique complet, calendrier de semis et fertilisation organique'
  );

  const [animal, setAnimal] = useState(LIVESTOCK_TYPES[0]);
  const [livestockNeed, setLivestockNeed] = useState(
    'Alimentation économique locale, hygiène du bâtiment et programme de prophylaxie'
  );
  const [notes, setNotes] = useState('');

  const handleLaunch = () => {
    if (disabled) return;
    const extra = notes.trim() ? `\nPrécisions terrain : ${notes.trim()}` : '';
    if (tab === 'cultures') {
      const prompt = [
        `Conseil agronomique pour la culture : ${crop}.`,
        `Zone climatique : ${zone}.`,
        `Objectif prioritaire : ${cropNeed}.${extra}`,
        'Donne des recommandations concrètes, progressives et adaptées aux réalités africaines (sol, eau, fertilisation organique/compost et vigilance phytosanitaire).',
      ].join('\n');
      onLaunchPrompt(prompt);
    } else {
      const prompt = [
        `Conseil en élevage pour : ${animal}.`,
        `Zone climatique : ${zone}.`,
        `Objectif prioritaire : ${livestockNeed}.${extra}`,
        'Détaille les bonnes pratiques de logement, alimentation avec sous-produits locaux, hygiène/biosécurité et rappelle la consultation d’un vétérinaire ou technicien local pour les vaccins ou traitements.',
      ].join('\n');
      onLaunchPrompt(prompt);
    }
    setNotes('');
  };

  return (
    <section
      aria-label="Guide Agriculture et Élevage"
      className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF3EF] dark:bg-[#17261F] text-[#0E6B43] dark:text-[#D4A534] flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-display font-semibold text-[#0B1611] dark:text-white">
              Guide Pratique Agriculture & Élevage
            </h2>
            <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
              Fiches par zone climatique ou diagnostic sur photo de plante/élevage.
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] self-start">
          <button
            type="button"
            onClick={() => setTab('cultures')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === 'cultures'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3]'
            }`}
          >
            <Leaf className="w-3.5 h-3.5" />
            <span>Cultures & Sols</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('elevage')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              tab === 'elevage'
                ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                : 'text-[#4C6054] dark:text-[#9BB0A3]'
            }`}
          >
            <Sprout className="w-3.5 h-3.5" />
            <span>Élevage & Santé</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
            Zone agro-climatique
          </span>
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
          >
            {CLIMATE_ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </label>

        {tab === 'cultures' ? (
          <>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Culture principale
              </span>
              <select
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Besoin technique
              </span>
              <select
                value={cropNeed}
                onChange={(e) => setCropNeed(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                <option value="Itinéraire technique complet, calendrier de semis et fertilisation organique">
                  Calendrier & itinéraire technique
                </option>
                <option value="Compostage, amendement organique et conservation de l'eau">
                  Fertilité des sols & compost
                </option>
                <option value="Prévention des maladies, ravageurs et protection intégrée">
                  Protection des cultures & ravageurs
                </option>
                <option value="Récolte, séchage et conservation post-récolte sans perte">
                  Récolte & stockage post-récolte
                </option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Filière d’élevage
              </span>
              <select
                value={animal}
                onChange={(e) => setAnimal(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                {LIVESTOCK_TYPES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                Aspect recherché
              </span>
              <select
                value={livestockNeed}
                onChange={(e) => setLivestockNeed(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
              >
                <option value="Alimentation économique locale, hygiène du bâtiment et programme de prophylaxie">
                  Démarrage, alimentation & hygiène
                </option>
                <option value="Signes d'alerte sanitaires, biosécurité et prévention des mortalités">
                  Biosécurité & prévention sanitaire
                </option>
                <option value="Optimisation de la reproduction, croissance et rentabilité">
                  Rentabilité & conduite d’élevage
                </option>
              </select>
            </label>
          </>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Précisions (superficie, effectif, symptôme observé, saison...) — ou joignez une photo ci-dessous"
          className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs sm:text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286]"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={handleLaunch}
          className="min-h-[42px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
          <span>Obtenir la fiche conseil</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
}
