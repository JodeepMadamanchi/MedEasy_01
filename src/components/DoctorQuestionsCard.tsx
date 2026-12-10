/**
 * @module components/DoctorQuestionsCard
 * Visit preparation card grouping neutral doctor questions into 3 categories
 * (Understanding Results, Follow-Up & Monitoring, Daily Habits), supporting
 * priority checkboxes, custom patient/caregiver notes, and 1-click clipboard copy.
 */
import { Check, Copy, MessageSquarePlus, Plus } from 'lucide-react';
import { type JSX, useMemo, useState } from 'react';
import { sanitizeTextInput } from '../utils/sanitizer.ts';

type QuestionCategory =
  | 'Understanding Results'
  | 'Follow-Up & Monitoring'
  | 'Daily Habits';

interface CategorizedQuestion {
  id: string;
  text: string;
  category: QuestionCategory;
  isCustom?: boolean;
}

interface DoctorQuestionsCardProps {
  questions: string[];
}

const CATEGORY_ORDER: readonly QuestionCategory[] = [
  'Understanding Results',
  'Follow-Up & Monitoring',
  'Daily Habits',
] as const;

const DAILY_HABITS_REGEX =
  /meal|fasting|habit|hydration|routine|activity|भोजन|ఆహారం|ಆಹಾರ|உணவு|ayuno/i;

const FOLLOW_UP_REGEX =
  /repeat|recheck|retest|follow-up|schedule|trend|months|महीनों|నెలల|ತಿಂಗಳ|மாதங்களில்|meses/i;

function classifyQuestionCategory(question: string, index: number): QuestionCategory {
  if (DAILY_HABITS_REGEX.test(question)) {
    return 'Daily Habits';
  }
  if (FOLLOW_UP_REGEX.test(question)) {
    return 'Follow-Up & Monitoring';
  }
  if (index === 1) {
    return 'Daily Habits';
  }
  return index >= 3 ? 'Follow-Up & Monitoring' : 'Understanding Results';
}

export function DoctorQuestionsCard({ questions }: DoctorQuestionsCardProps): JSX.Element {
  const [copied, setCopied] = useState(false);
  const [priorityIds, setPriorityIds] = useState<string[]>([]);
  const [customQuestions, setCustomQuestions] = useState<CategorizedQuestion[]>([]);
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftCategory, setDraftCategory] =
    useState<QuestionCategory>('Understanding Results');

  const categorizedItems = useMemo<CategorizedQuestion[]>(() => {
    const baseItems: CategorizedQuestion[] = questions.map((text, idx) => ({
      id: `ai-q-${idx}`,
      text,
      category: classifyQuestionCategory(text, idx),
    }));
    return [...baseItems, ...customQuestions];
  }, [customQuestions, questions]);

  const prioritySet = useMemo(() => new Set(priorityIds), [priorityIds]);

  const handleTogglePriority = (id: string): void => {
    setPriorityIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCustomQuestion = (e: React.FormEvent): void => {
    e.preventDefault();
    const cleaned = sanitizeTextInput(draftQuestion, 200);
    if (!cleaned) {
      return;
    }
    const nextId = `custom-q-${Date.now()}-${customQuestions.length}-${Math.random().toString(36).slice(2, 6)}`;
    setCustomQuestions((prev) => [
      ...prev,
      {
        id: nextId,
        text: cleaned,
        category: draftCategory,
        isCustom: true,
      },
    ]);
    setPriorityIds((prev) => [...prev, nextId]);
    setDraftQuestion('');
  };

  const handleCopyQuestions = async (): Promise<void> => {
    const selectedItems =
      priorityIds.length > 0
        ? categorizedItems.filter((item) => prioritySet.has(item.id))
        : categorizedItems;

    if (selectedItems.length === 0) {
      return;
    }

    const formatted = selectedItems
      .map((item, idx) => `${idx + 1}. [${item.category}] ${item.text}`)
      .join('\n');

    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = formatted;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <section
      role="region"
      aria-label="Doctor Questions"
      className="print-flat print-break-inside-avoid rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Questions for Your Healthcare Visit
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Check priority items or add your own notes to prepare for your doctor or clinician appointment.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyQuestions()}
          className="no-print inline-flex h-10 items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0 sm:self-auto"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span className="text-emerald-800">Copied Questions</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {priorityIds.length > 0
                  ? `Copy Priority (${priorityIds.length})`
                  : 'Copy Questions'}
              </span>
            </>
          )}
        </button>
      </div>

      <div className="mt-4 space-y-5">
        {CATEGORY_ORDER.map((category) => {
          const groupItems = categorizedItems.filter(
            (item) => item.category === category
          );
          if (groupItems.length === 0) {
            return null;
          }
          return (
            <div key={category} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                {category}
              </h3>
              <ul className="space-y-2">
                {groupItems.map((item) => {
                  const isChecked = prioritySet.has(item.id);
                  return (
                    <li
                      key={item.id}
                      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm leading-relaxed transition-colors ${
                        isChecked
                          ? 'border-blue-200 bg-blue-50/50 text-slate-900'
                          : 'border-slate-100 bg-slate-50/70 text-slate-800'
                      }`}
                    >
                      <input
                        id={`priority-${item.id}`}
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleTogglePriority(item.id)}
                        aria-label={`Prioritize question: ${item.text}`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-2 focus:ring-blue-700"
                      />
                      <label
                        htmlFor={`priority-${item.id}`}
                        className="flex-1 cursor-pointer select-text"
                      >
                        {item.text}
                        {item.isCustom && (
                          <span className="ml-2 inline-block rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-semibold text-blue-800">
                            Personal Note
                          </span>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleAddCustomQuestion}
        className="no-print mt-5 flex flex-col gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-center"
      >
        <label htmlFor="custom-doctor-question" className="sr-only">
          Add a custom question for your doctor
        </label>
        <input
          id="custom-doctor-question"
          type="text"
          value={draftQuestion}
          onChange={(e) => setDraftQuestion(e.target.value)}
          placeholder="Add your own question for your clinician..."
          className="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
        />
        <label htmlFor="custom-question-category" className="sr-only">
          Question category
        </label>
        <select
          id="custom-question-category"
          value={draftCategory}
          onChange={(e) => setDraftCategory(e.target.value as QuestionCategory)}
          className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
        >
          {CATEGORY_ORDER.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Question</span>
        </button>
      </form>
    </section>
  );
}
