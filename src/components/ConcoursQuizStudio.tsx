import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { DomainModeId, QuizQuestion } from '../types/roai';
import { getApiHeaders } from '../utils/storage';

interface ConcoursQuizStudioProps {
  mode: DomainModeId;
  languageHint?: string;
  disabled?: boolean;
  onLaunchPrompt: (prompt: string) => void;
}

const LEVEL_PRESETS: Record<'etudes' | 'concours', string[]> = {
  concours: [
    'Culture générale mondiale & Institutions (ONU, UA, UE, CEDEAO)',
    'IELTS / TOEFL / International Exams & Academic Reasoning',
    'Concours ENA / Administration générale',
    'Concours ENI / CAFOP (Enseignement)',
    'Concours Police, Douanes & Sécurité',
    'Concours Santé, Infirmiers & Médecine',
    'Tests psychotechniques & Logique numérique',
  ],
  etudes: [
    'BEPC / BFEM / Middle School',
    'Baccalauréat / High School / A-Levels',
    'Baccalauréat Scientifique / STEM (Maths, Physics, Biology)',
    'Économie, Commerce & Gestion',
    'Licence / Bachelor / Master (University)',
  ],
};

export function ConcoursQuizStudio({
  mode,
  languageHint = 'fr',
  disabled = false,
  onLaunchPrompt,
}: ConcoursQuizStudioProps) {
  const categoryKey: 'etudes' | 'concours' = mode === 'etudes' ? 'etudes' : 'concours';
  const levels = LEVEL_PRESETS[categoryKey];

  const [level, setLevel] = useState<string>(levels[0]);
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState<5 | 10>(5);
  const [timedMode, setTimedMode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    setLevel(LEVEL_PRESETS[categoryKey][0]);
  }, [categoryKey]);

  useEffect(() => {
    if (!timedMode || questions.length === 0 || submitted) return;
    if (secondsLeft <= 0) {
      setSubmitted(true);
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timedMode, questions.length, submitted, secondsLeft]);

  const handleGenerateQuiz = async () => {
    if (loading || disabled) return;
    setLoading(true);
    setErrorMsg(null);
    setQuestions([]);
    setAnswers({});
    setSubmitted(false);

    try {
      const resp = await fetch('/api/quiz', {
        method: 'POST',
        headers: getApiHeaders(true),
        body: JSON.stringify({
          level,
          topic: topic.trim() || `${level} — notions clés et méthodologie`,
          count,
          languageHint,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(
          data?.error?.message ?? 'Impossible de générer le QCM pour le moment.'
        );
        return;
      }
      const list = Array.isArray(data?.questions) ? (data.questions as QuizQuestion[]) : [];
      if (list.length === 0) {
        setErrorMsg('Aucune question valide reçue. Réessayez.');
        return;
      }
      setQuestions(list);
      if (timedMode) {
        setSecondsLeft(list.length * 45);
      }
    } catch {
      setErrorMsg('Erreur réseau lors de la création du quiz.');
    } finally {
      setLoading(false);
    }
  };

  const answeredCount = Object.keys(answers).length;
  const score = questions.reduce(
    (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleDeepDiveWrongAnswers = () => {
    const missed = questions.filter((q) => answers[q.id] !== q.correctIndex);
    const focus = missed.length > 0 ? missed : questions.slice(0, 2);
    const summaryLines = focus.map(
      (q, idx) =>
        `${idx + 1}. ${q.question} (Bonne réponse : ${q.options[q.correctIndex]})`
    );
    const prompt = [
      `Je viens de faire un QCM de niveau « ${level} » (score : ${score}/${questions.length}).`,
      'Explique-moi en détail les notions suivantes pour que je ne fasse plus d’erreur au concours/examen :',
      ...summaryLines,
    ].join('\n');
    onLaunchPrompt(prompt);
  };

  return (
    <section
      aria-label="Entraînement QCM Éducation & Concours"
      className="rounded-2xl border border-[#D8E2DA] dark:border-[#1E2E26] bg-white dark:bg-[#111915] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-[#EBF0EC] dark:border-[#1B2821] pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF3EF] dark:bg-[#17261F] text-[#0E6B43] dark:text-[#D4A534] flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-display font-semibold text-[#0B1611] dark:text-white">
              Entraînement QCM & Concours
            </h2>
            <p className="text-xs text-[#596D62] dark:text-[#96A99E]">
              Générez un quiz corrigé et chronométré pour tester vos connaissances.
            </p>
          </div>
        </div>

        {questions.length > 0 && timedMode && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2F6F3] dark:bg-[#0D1511] border border-[#DCE4DD] dark:border-[#223229] text-xs font-mono font-semibold text-[#0E6B43] dark:text-[#D4A534] tabular-nums self-start">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>
        )}
      </div>

      {/* Configurator */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <label className="space-y-1 text-xs sm:col-span-2">
          <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
            Examen ou concours cible
          </span>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            disabled={loading}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
          >
            {levels.map((lv) => (
              <option key={lv} value={lv}>
                {lv}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#43564B] dark:text-[#A5B7AC]">
            Nombre de questions
          </span>
          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value) === 10 ? 10 : 5)}
            disabled={loading}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs font-medium text-[#0B1611] dark:text-white"
          >
            <option value={5}>5 questions (rapide)</option>
            <option value={10}>10 questions (approfondi)</option>
          </select>
        </label>

        <div className="flex items-end">
          <label className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE4DD] dark:border-[#223229] bg-[#FAFBF9] dark:bg-[#0D1511] flex items-center justify-between gap-2 text-xs font-medium text-[#0B1611] dark:text-white cursor-pointer">
            <span>Chronomètre (45s/q)</span>
            <input
              type="checkbox"
              checked={timedMode}
              onChange={(e) => setTimedMode(e.target.checked)}
              disabled={loading}
              className="accent-[#0E6B43] w-4 h-4"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          disabled={loading}
          placeholder="Thème précis (optionnel : ex. Droit administratif, Suites numériques, CEDEAO, Biologie...)"
          className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#D4DFD7] dark:border-[#23342B] bg-[#FAFBF9] dark:bg-[#0D1511] text-xs sm:text-sm text-[#0B1611] dark:text-white placeholder:text-[#6E8075] dark:placeholder:text-[#7E9286] focus:outline-none focus:border-[#0E6B43] dark:focus:border-[#D4A534]"
        />
        <button
          type="button"
          onClick={() => void handleGenerateQuiz()}
          disabled={loading || disabled}
          className="min-h-[42px] px-4 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] hover:bg-[#0E6B43] dark:hover:bg-[#148554] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-[#E6BC5A]" />
              <span>Préparation…</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#D4A534]" />
              <span>{questions.length > 0 ? 'Nouveau QCM' : 'Lancer le QCM'}</span>
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] dark:bg-[#2A1215] px-3.5 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {questions.length > 0 && (
        <div className="space-y-4 pt-2 border-t border-[#EBF0EC] dark:border-[#1B2821]">
          {questions.map((q, qIdx) => {
            const picked = answers[q.id];
            return (
              <div
                key={q.id}
                className="rounded-xl border border-[#E4EBE5] dark:border-[#1F2E26] bg-[#FAFBF9] dark:bg-[#0D1511] p-3.5 space-y-2.5"
              >
                <div className="text-xs sm:text-sm font-semibold text-[#0B1611] dark:text-white leading-snug">
                  <span className="text-[#0E6B43] dark:text-[#D4A534] mr-1.5">
                    Q{qIdx + 1}.
                  </span>
                  {q.question}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = picked === optIdx;
                    const isCorrect = q.correctIndex === optIdx;
                    let btnClass =
                      'border-[#DCE4DD] dark:border-[#223229] bg-white dark:bg-[#131F19] text-[#15241C] dark:text-[#E2EAE5] hover:border-[#0E6B43] dark:hover:border-[#D4A534]';

                    if (submitted) {
                      if (isCorrect) {
                        btnClass =
                          'border-[#0E6B43] bg-[#E8F5EE] dark:bg-[#133023] text-[#0B4F32] dark:text-[#86EFAC] font-medium';
                      } else if (isPicked && !isCorrect) {
                        btnClass =
                          'border-[#DC2626] bg-[#FEF2F2] dark:bg-[#2A1215] text-[#991B1B] dark:text-[#FCA5A5]';
                      }
                    } else if (isPicked) {
                      btnClass =
                        'border-[#C9972C] bg-[#0B1611] text-white font-medium';
                    }

                    return (
                      <button
                        key={`${q.id}_${optIdx}`}
                        type="button"
                        disabled={submitted}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs transition-colors flex items-center justify-between gap-2 ${btnClass}`}
                      >
                        <span>
                          <strong className="mr-1.5">
                            {String.fromCharCode(65 + optIdx)}.
                          </strong>
                          {opt}
                        </span>
                        {submitted && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-[#0E6B43] dark:text-[#4CD094] shrink-0" />
                        )}
                        {submitted && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <p className="text-xs text-[#43564B] dark:text-[#A5B7AC] bg-white dark:bg-[#111915] border border-[#E4EBE5] dark:border-[#1E2D25] rounded-lg px-3 py-2 leading-relaxed">
                    <strong className="text-[#0E6B43] dark:text-[#D4A534]">
                      Explication :
                    </strong>{' '}
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            {!submitted ? (
              <>
                <span className="text-xs text-[#596D62] dark:text-[#96A99E]">
                  {answeredCount} / {questions.length} question(s) répondue(s)
                </span>
                <button
                  type="button"
                  disabled={answeredCount === 0}
                  onClick={() => setSubmitted(true)}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0E6B43] hover:bg-[#128051] disabled:bg-[#DCE4DD] dark:disabled:bg-[#1A2620] disabled:text-[#7C8F84] text-white text-xs font-medium transition-colors"
                >
                  Valider et corriger le QCM
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#0B1611] dark:text-white">
                  <span>
                    Score :{' '}
                    <span className="text-[#0E6B43] dark:text-[#D4A534]">
                      {score} / {questions.length}
                    </span>
                  </span>
                  <span className="text-xs font-normal text-[#596D62] dark:text-[#96A99E]">
                    ({Math.round((score / questions.length) * 100)} %)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleGenerateQuiz()}
                    disabled={loading}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#DCE4DD] dark:border-[#223229] text-xs font-medium text-[#0B1611] dark:text-white hover:bg-[#EEF3EF] dark:hover:bg-[#17241D] inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Refaire une série</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeepDiveWrongAnswers}
                    disabled={disabled}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#0B1611] dark:bg-[#0E6B43] text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A534]" />
                    <span>Approfondir avec RO AI</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
