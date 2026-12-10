/**
 * @module components/Header
 * Persistent MedEasy clinical header featuring brand mark, safety indicator,
 * Patient/Caregiver audience toggle, 6-language selector, privacy modal trigger,
 * and prominent one-click session data deletion button.
 */
import { Eye, Globe, Lock, ShieldAlert, Trash2, User, Users } from 'lucide-react';
import type { JSX } from 'react';
import { SUPPORTED_LANGUAGES } from '../constants/safety.ts';
import type { AudienceMode, SupportedLanguage } from '../types/report.ts';

interface HeaderProps {
  language: SupportedLanguage;
  onLanguageChange: (language: SupportedLanguage) => void;
  audienceMode: AudienceMode;
  onAudienceModeChange: (mode: AudienceMode) => void;
  highContrastMode: boolean;
  onToggleHighContrastMode: () => void;
  onOpenPrivacyModal: () => void;
  onClearAllData: () => void;
  hasActiveData: boolean;
  isTranslating: boolean;
}

export function Header({
  language,
  onLanguageChange,
  audienceMode,
  onAudienceModeChange,
  highContrastMode,
  onToggleHighContrastMode,
  onOpenPrivacyModal,
  onClearAllData,
  hasActiveData,
  isTranslating,
}: HeaderProps): JSX.Element {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-xs font-bold tracking-tight text-white shadow-xs"
            >
              ME
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
                MedEasy
              </span>
              <span className="hidden text-xs font-medium text-slate-600 sm:inline whitespace-nowrap">
                ClarityLab
              </span>
            </div>
          </div>

          <span className="hidden h-4 w-px bg-slate-200 lg:inline-block" aria-hidden="true" />

          <div
            className="hidden items-center gap-1.5 text-xs font-medium text-amber-800 lg:flex whitespace-nowrap"
            title="Educational tool only — not medical advice"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Educational Only · Not Medical Advice</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div
            role="group"
            aria-label="Reading perspective"
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 p-1"
          >
            <button
              type="button"
              aria-pressed={audienceMode === 'patient'}
              onClick={() => onAudienceModeChange('patient')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap ${
                audienceMode === 'patient'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Patient View</span>
            </button>
            <button
              type="button"
              aria-pressed={audienceMode === 'caregiver'}
              onClick={() => onAudienceModeChange('caregiver')}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap ${
                audienceMode === 'caregiver'
                  ? 'bg-white text-blue-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Caregiver View</span>
            </button>
          </div>

          <div className="relative flex items-center">
            <label htmlFor="medeasy-language-select" className="sr-only">
              Report explanation language
            </label>
            <Globe
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-600"
              aria-hidden="true"
            />
            <select
              id="medeasy-language-select"
              value={language}
              disabled={isTranslating}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              className="h-10 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 disabled:opacity-60"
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
            aria-pressed={highContrastMode}
            onClick={onToggleHighContrastMode}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0 ${
              highContrastMode
                ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Large Text / High Contrast</span>
            <span className="md:hidden">High Contrast</span>
          </button>

          <button
            type="button"
            onClick={onOpenPrivacyModal}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0"
          >
            <Lock className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
            <span className="hidden sm:inline">Privacy &amp; Data Handling</span>
            <span className="sm:hidden">Privacy</span>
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
            <span>Clear &amp; Delete All Data</span>
          </button>
        </div>
      </div>
    </header>
  );
}
