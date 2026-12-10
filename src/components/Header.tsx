import { Globe, Lock, ShieldAlert, Trash2 } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../constants/safety.ts';
import type { SupportedLanguage } from '../types/report.ts';

interface HeaderProps {
  language: SupportedLanguage;
  onLanguageChange: (language: SupportedLanguage) => void;
  onOpenPrivacyModal: () => void;
  onClearAllData: () => void;
  hasActiveData: boolean;
  isTranslating: boolean;
}

export function Header({
  language,
  onLanguageChange,
  onOpenPrivacyModal,
  onClearAllData,
  hasActiveData,
  isTranslating,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white"
            >
              CL
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              ClarityLab
            </span>
          </div>

          <span className="hidden h-4 w-px bg-slate-200 md:inline-block" aria-hidden="true" />

          <div
            className="hidden items-center gap-1.5 text-xs font-medium text-amber-800 md:flex whitespace-nowrap"
            title="Educational tool only — not medical advice"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Educational Only · Not Medical Advice</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="relative flex items-center">
            <label htmlFor="clarity-language-select" className="sr-only">
              Report explanation language
            </label>
            <Globe
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500"
              aria-hidden="true"
            />
            <select
              id="clarity-language-select"
              value={language}
              disabled={isTranslating}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              className="h-10 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:opacity-60"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onOpenPrivacyModal}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span className="hidden sm:inline">Privacy</span>
          </button>

          <button
            type="button"
            onClick={onClearAllData}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 whitespace-nowrap shrink-0 ${
              hasActiveData
                ? 'bg-rose-700 text-white hover:bg-rose-800'
                : 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear & Delete All Data</span>
          </button>
        </div>
      </div>
    </header>
  );
}
