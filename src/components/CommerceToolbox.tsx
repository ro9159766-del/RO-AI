import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  Copy,
  MessageSquare,
  Plus,
  Sparkles,
  Store,
  Trash2,
  Wallet,
} from 'lucide-react';
import { CURRENCIES, formatCurrencyAmount, getUiStrings } from '../data/i18n';
import type { CashbookEntry, CurrencyCode, UiLanguageCode } from '../types/roai';

interface CommerceToolboxProps {
  disabled?: boolean;
  currency: CurrencyCode;
  uiLanguage: UiLanguageCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onLaunchPrompt: (prompt: string) => void;
}

type CommerceTab = 'calcul' | 'caisse' | 'whatsapp';

const CASHBOOK_KEY = 'ro_ai_cashbook_v1';

function loadCashbook(): CashbookEntry[] {
  try {
    const raw = localStorage.getItem(CASHBOOK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CashbookEntry[]) : [];
  } catch {
    return [];
  }
}

const WHATSAPP_PRESETS = [
  {
    id: 'confirmation',
    titleFr: 'Confirmation de commande',
    titleEn: 'Order confirmation',
    buildText: (shop: string, client: string, detail: string, currency: CurrencyCode, uiLang: UiLanguageCode) =>
      uiLang === 'en'
        ? `Hello ${client || '[Customer Name]'}, thank you for ordering from ${shop || '[Your Store]'}! Your order (${detail || `[Items / Total in ${currency}]`}) is being prepared and will ship shortly. Have a great day!`
        : `Bonjour ${client || '[Nom du client]'}, merci pour votre commande chez ${shop || '[Votre boutique]'} ! Votre colis (${detail || `[Articles / Montant ${currency}]`}) est en cours de préparation. Nous vous confirmons la livraison très bientôt. Bonne journée !`,
  },
  {
    id: 'relance',
    titleFr: 'Relance paiement courtoise',
    titleEn: 'Polite payment follow-up',
    buildText: (shop: string, client: string, detail: string, currency: CurrencyCode, uiLang: UiLanguageCode) =>
      uiLang === 'en'
        ? `Hi ${client || '[Customer Name]'}, hope you're doing well. Just a gentle reminder regarding ${detail || `[Invoice / Order in ${currency}]`} with ${shop || '[Your Store]'}. You can settle by card, bank transfer, or mobile payment at your convenience. Thank you!`
        : `Bonjour ${client || '[Nom du client]'}, j'espère que vous allez bien. Sauf erreur de ma part, le règlement concernant ${detail || `[Facture / Montant ${currency}]`} reste en attente chez ${shop || '[Votre boutique]'}. Vous pouvez régler par carte, virement ou Mobile Money à votre convenance. Merci d'avance !`,
  },
  {
    id: 'promo',
    titleFr: 'Annonce arrivage / promotion',
    titleEn: 'New arrival / Promo',
    buildText: (shop: string, _client: string, detail: string, currency: CurrencyCode, uiLang: UiLanguageCode) =>
      uiLang === 'en'
        ? `New arrival at ${shop || '[Your Store]'}! Enjoy our special offer: ${detail || `[Product + Price in ${currency}]`}. Limited stock—reply directly to reserve yours.`
        : `Nouvel arrivage chez ${shop || '[Votre boutique]'} ! Profitez de notre offre spéciale : ${detail || `[Produit + Prix en ${currency}]`}. Stock limité, répondez directement à ce message pour réserver votre article.`,
  },
];

export function CommerceToolbox({
  disabled = false,
  currency,
  uiLanguage,
  onChangeCurrency,
  onLaunchPrompt,
}: CommerceToolboxProps) {
  const strings = getUiStrings(uiLanguage).commerce;
  const [tab, setTab] = useState<CommerceTab>('calcul');

  // Calculator state
  const [productName, setProductName] = useState('');
  const [purchasePrice, setPurchasePrice] = useState(
    currency === 'FCFA' || currency === 'NGN' ? '22500' : '250'
  );
  const [extraFees, setExtraFees] = useState(
    currency === 'FCFA' || currency === 'NGN' ? '1500' : '25'
  );
  const [quantity, setQuantity] = useState('50');
  const [marginPct, setMarginPct] = useState('25');

  // Cashbook state
  const [entries, setEntries] = useState<CashbookEntry[]>(() => loadCashbook());
  const [entryType, setEntryType] = useState<'entree' | 'sortie'>('entree');
  const [entryLabel, setEntryLabel] = useState('');
  const [entryAmount, setEntryAmount] = useState('');

  // WhatsApp templates state
  const [waPresetId, setWaPresetId] = useState(WHATSAPP_PRESETS[0].id);
  const [shopName, setShopName] = useState('');
  const [clientName, setClientName] = useState('');
  const [waDetail, setWaDetail] = useState('');
  const [copiedWa, setCopiedWa] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CASHBOOK_KEY, JSON.stringify(entries.slice(0, 60)));
    } catch {
      // Ignore storage errors
    }
  }, [entries]);

  const fmt = (val: number) => formatCurrencyAmount(val, currency, uiLanguage);

  const calc = useMemo(() => {
    const buy = Math.max(0, Number(purchasePrice) || 0);
    const fees = Math.max(0, Number(extraFees) || 0);
    const qty = Math.max(1, Number(quantity) || 1);
    const margin = Math.max(0, Number(marginPct) || 0);

    const totalCost = buy + fees;
    const unitCost = totalCost / qty;
    const unitSell = unitCost * (1 + margin / 100);
    const totalRevenue = unitSell * qty;
    const totalProfit = totalRevenue - totalCost;
    const unitProfit = unitSell - unitCost;
    return { totalCost, unitCost, unitSell, totalRevenue, totalProfit, unitProfit, qty };
  }, [purchasePrice, extraFees, quantity, marginPct]);

  const cashTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const item of entries) {
      if (item.type === 'entree') totalIn += item.amount;
      else totalOut += item.amount;
    }
    return { totalIn, totalOut, balance: totalIn - totalOut };
  }, [entries]);

  const handleAddCashEntry = () => {
    const cleanLabel = entryLabel.trim();
    const num = Number(entryAmount);
    if (!cleanLabel || !Number.isFinite(num) || num <= 0) return;

    setEntries((prev) => [
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: entryType,
        label: cleanLabel,
        amount: Math.round(num * 100) / 100,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setEntryLabel('');
    setEntryAmount('');
  };

  const handleAnalyzeCalculation = () => {
    if (disabled) return;
    const label = productName.trim() || 'my product batch';
    const prompt = [
      `Analyse la rentabilité de ${label} en ${currency} (réponds dans la langue active : ${uiLanguage}) :`,
      `- Achat du lot : ${fmt(Number(purchasePrice) || 0)}`,
      `- Frais annexes (transport, douane, emballage) : ${fmt(Number(extraFees) || 0)}`,
      `- Quantité : ${calc.qty}`,
      `- Coût unitaire : ${fmt(calc.unitCost)}`,
      `- Prix de vente conseillé (+${marginPct}%) : ${fmt(calc.unitSell)} / unité`,
      `- Bénéfice net estimé : ${fmt(calc.totalProfit)}`,
      `Dis-moi si cette marge est saine, comment fixer un prix psychologique pertinent en ${currency}, et comment augmenter les ventes.`,
    ].join('\n');
    onLaunchPrompt(prompt);
  };

  const handleAnalyzeCashbook = () => {
    if (disabled || entries.length === 0) return;
    const lines = entries
      .slice(0, 15)
      .map(
        (e) =>
          `- ${e.type === 'entree' ? 'Inflow (+)' : 'Expense (-)'} : ${e.label} — ${fmt(e.amount)}`
      );
    const prompt = [
      `Voici mon relevé récent de trésorerie en ${currency} :`,
      `- Entrées : ${fmt(cashTotals.totalIn)}`,
      `- Dépenses : ${fmt(cashTotals.totalOut)}`,
      `- Solde net : ${fmt(cashTotals.balance)}`,
      'Opérations :',
      ...lines,
      'Fais une analyse claire de ma trésorerie, identifie des pistes d’optimisation et donne-moi 3 conseils pratiques pour la semaine.',
    ].join('\n');
    onLaunchPrompt(prompt);
  };

  const activeWaPreset =
    WHATSAPP_PRESETS.find((p) => p.id === waPresetId) ?? WHATSAPP_PRESETS[0];
  const waPreviewText = activeWaPreset.buildText(
    shopName,
    clientName,
    waDetail,
    currency,
    uiLanguage
  );

  const handleCopyWa = async () => {
    try {
      await navigator.clipboard.writeText(waPreviewText);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <section
      aria-label={strings.title}
      className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF3EF] dark:bg-[#17261F] text-[#0E6B43] dark:text-[#D4A534] flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-display font-semibold text-[#0B1611] dark:text-white">
              {strings.title}
            </h2>
            <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
              {strings.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <label className="sr-only" htmlFor="ro-commerce-currency">
            {strings.currencyLabel}
          </label>
          <select
            id="ro-commerce-currency"
            value={currency}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
            className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-semibold text-[#0E6B43] dark:text-[#D4A534]"
          >
            {CURRENCIES.map((cur) => (
              <option key={cur.code} value={cur.code}>
                {cur.code} ({cur.symbol})
              </option>
            ))}
          </select>

          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24]">
            {(
              [
                { id: 'calcul', label: strings.tabCalc, icon: Calculator },
                { id: 'caisse', label: strings.tabCash, icon: Wallet },
                { id: 'whatsapp', label: strings.tabWa, icon: MessageSquare },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0B1611] dark:bg-[#0E6B43] text-white'
                      : 'text-[#4C6054] dark:text-[#9BB0A3] hover:text-[#0B1611] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tab === 'calcul' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <label className="space-y-1 text-xs sm:col-span-2 lg:col-span-1">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                {strings.product}
              </span>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder={strings.productPlaceholder}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                {strings.buyPrice} ({currency})
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                {strings.extraFees}
              </span>
              <input
                type="number"
                min="0"
                step="any"
                value={extraFees}
                onChange={(e) => setExtraFees(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                {strings.quantity}
              </span>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
                {strings.targetMargin}
              </span>
              <input
                type="number"
                min="0"
                value={marginPct}
                onChange={(e) => setMarginPct(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[#F4F8F5] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] p-3">
              <div className="text-[11px] text-[#596D62] dark:text-[#96A99E]">
                {strings.unitCost}
              </div>
              <div className="text-sm font-display font-bold text-[#0B1611] dark:text-white tabular-nums mt-0.5">
                {fmt(calc.unitCost)}
              </div>
            </div>
            <div className="rounded-xl bg-[#E8F5EE] dark:bg-[#13291F] border border-[#0E6B43]/30 p-3">
              <div className="text-[11px] text-[#0E6B43] dark:text-[#86EFAC]">
                {strings.sellPrice}
              </div>
              <div className="text-sm font-display font-bold text-[#0B4F32] dark:text-white tabular-nums mt-0.5">
                {fmt(calc.unitSell)}
              </div>
            </div>
            <div className="rounded-xl bg-[#F4F8F5] dark:bg-[#0D1511] border border-[#E2E8E3] dark:border-[#1D2B24] p-3">
              <div className="text-[11px] text-[#596D62] dark:text-[#96A99E]">
                {strings.unitProfit}
              </div>
              <div className="text-sm font-display font-bold text-[#0E6B43] dark:text-[#D4A534] tabular-nums mt-0.5">
                {fmt(calc.unitProfit)}
              </div>
            </div>
            <div className="rounded-xl bg-[#0B1611] text-white border border-[#C9972C]/50 p-3">
              <div className="text-[11px] text-[#E6BC5A]">{strings.totalProfit}</div>
              <div className="text-sm font-display font-bold tabular-nums mt-0.5">
                {fmt(calc.totalProfit)}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={disabled}
              onClick={handleAnalyzeCalculation}
              className="min-h-[40px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
              <span>{strings.askRoAi}</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'caisse' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#E8F5EE] dark:bg-[#13291F] border border-[#0E6B43]/25 p-3">
              <div className="text-[11px] text-[#0E6B43] dark:text-[#86EFAC]">
                {strings.inflows}
              </div>
              <div className="text-xs sm:text-sm font-display font-bold text-[#0B4F32] dark:text-white tabular-nums mt-0.5">
                {fmt(cashTotals.totalIn)}
              </div>
            </div>
            <div className="rounded-xl bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#DC2626]/25 p-3">
              <div className="text-[11px] text-[#991B1B] dark:text-[#FCA5A5]">
                {strings.outflows}
              </div>
              <div className="text-xs sm:text-sm font-display font-bold text-[#991B1B] dark:text-white tabular-nums mt-0.5">
                {fmt(cashTotals.totalOut)}
              </div>
            </div>
            <div className="rounded-xl bg-[#0B1611] text-white border border-[#C9972C]/50 p-3">
              <div className="text-[11px] text-[#E6BC5A]">{strings.balance}</div>
              <div className="text-xs sm:text-sm font-display font-bold tabular-nums mt-0.5">
                {fmt(cashTotals.balance)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <select
              value={entryType}
              onChange={(e) =>
                setEntryType(e.target.value === 'sortie' ? 'sortie' : 'entree')
              }
              className="sm:col-span-3 min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
            >
              <option value="entree">{strings.inOption}</option>
              <option value="sortie">{strings.outOption}</option>
            </select>
            <input
              type="text"
              value={entryLabel}
              onChange={(e) => setEntryLabel(e.target.value)}
              placeholder={strings.labelPlaceholder}
              className="sm:col-span-5 min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            />
            <input
              type="number"
              min="0.01"
              step="any"
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              placeholder={`${strings.amountPlaceholder} (${currency})`}
              className="sm:col-span-2 min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white tabular-nums"
            />
            <button
              type="button"
              onClick={handleAddCashEntry}
              disabled={!entryLabel.trim() || !(Number(entryAmount) > 0)}
              className="sm:col-span-2 min-h-[40px] px-3 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] text-white text-xs font-medium inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{strings.add}</span>
            </button>
          </div>

          {entries.length > 0 ? (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {entries.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAFBF9] dark:bg-[#0D1511] border border-[#E4EBE5] dark:border-[#1E2D25] text-xs"
                >
                  <div className="min-w-0">
                    <span
                      className={`font-semibold mr-2 ${
                        item.type === 'entree'
                          ? 'text-[#0E6B43] dark:text-[#4CD094]'
                          : 'text-[#DC2626] dark:text-[#F87171]'
                      }`}
                    >
                      {item.type === 'entree' ? '+' : '-'}
                    </span>
                    <span className="text-[#0B1611] dark:text-white truncate">
                      {item.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-semibold tabular-nums text-[#0B1611] dark:text-white">
                      {fmt(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEntries((prev) => prev.filter((e) => e.id !== item.id))
                      }
                      aria-label="Delete"
                      className="text-[#7E9286] hover:text-[#DC2626] p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#617469] dark:text-[#8FA397]">
              {strings.emptyCash}
            </p>
          )}

          {entries.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={disabled}
                onClick={handleAnalyzeCashbook}
                className="min-h-[40px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
                <span>{strings.cashAnalysisBtn}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'whatsapp' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {WHATSAPP_PRESETS.map((preset) => {
              const selected = preset.id === waPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setWaPresetId(preset.id)}
                  className={`p-2.5 rounded-xl border text-left text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-[#0B1611] text-[#E6BC5A] border-[#C9972C]'
                      : 'bg-[#FAFBF9] dark:bg-[#0D1511] border-[#DCE4DD] dark:border-[#223229] text-[#0B1611] dark:text-white'
                  }`}
                >
                  {uiLanguage === 'en' ? preset.titleEn : preset.titleFr}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder={uiLanguage === 'en' ? 'Your store name' : 'Nom de votre boutique'}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            />
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder={uiLanguage === 'en' ? 'Customer name (opt.)' : 'Prénom du client (opt.)'}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            />
            <input
              type="text"
              value={waDetail}
              onChange={(e) => setWaDetail(e.target.value)}
              placeholder={`${uiLanguage === 'en' ? 'Product / amount' : 'Produit / montant'} (${currency})`}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs text-[#0B1611] dark:text-white"
            />
          </div>

          <div className="rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] p-3 text-xs sm:text-sm text-[#15241C] dark:text-[#E2EAE5] leading-relaxed">
            {waPreviewText}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleCopyWa()}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
            >
              {copiedWa ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#0E6B43]" />
                  <span>{strings.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{strings.copyBtn}</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                onLaunchPrompt(
                  `Améliore et propose 2 variantes percutantes pour ce message client WhatsApp Business :\n\n« ${waPreviewText} »`
                )
              }
              className="min-h-[40px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
              <span>{strings.variantsBtn}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
