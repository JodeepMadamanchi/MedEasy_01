import { Check, Copy, MessageSquarePlus } from 'lucide-react';
import { useState } from 'react';

interface DoctorQuestionsCardProps {
  questions: string[];
}

export function DoctorQuestionsCard({ questions }: DoctorQuestionsCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyQuestions = async () => {
    if (questions.length === 0) {
      return;
    }
    const formatted = questions.map((q, idx) => `${idx + 1}. ${q}`).join('\n');
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback copy via temporary textarea if clipboard permission is restricted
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
      aria-label="Questions to ask your healthcare professional"
      className="print-flat print-break-inside-avoid rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Questions for Your Healthcare Visit
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Neutral conversation starters to bring to your doctor or clinician.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyQuestions()}
          className="no-print inline-flex h-10 items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 whitespace-nowrap shrink-0 sm:self-auto"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span className="text-emerald-800">Copied Questions</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy Questions</span>
            </>
          )}
        </button>
      </div>

      <ol className="mt-4 space-y-3">
        {questions.map((question, idx) => (
          <li
            key={idx}
            className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm leading-relaxed text-slate-800"
          >
            <span className="font-mono tabular-nums text-xs font-semibold text-teal-700 mt-0.5 shrink-0">
              0{idx + 1}.
            </span>
            <span>{question}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
