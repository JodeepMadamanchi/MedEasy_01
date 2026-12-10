/**
 * @module components/SummaryCard
 * Plain-language overview card displaying report date, biomarker counts,
 * Patient/Caregiver perspective badge, text-to-speech playback & speed controls
 * (0.85x Slow vs 1.0x Normal), and quick text/print export triggers.
 */
import {
  Download,
  Gauge,
  Loader2,
  Pause,
  Play,
  Printer,
  Square,
  User,
  Users,
  Volume2,
} from 'lucide-react';
import type { JSX } from 'react';
import type { SpeechRateOption } from '../hooks/useSpeechSynthesis.ts';
import type { AudienceMode, ParsedHealthReport } from '../types/report.ts';

interface SummaryCardProps {
  report: ParsedHealthReport;
  audienceMode: AudienceMode;
  isTranslating: boolean;
  speechSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  speechRate: SpeechRateOption;
  onSpeechRateChange: (rate: SpeechRateOption) => void;
  onToggleListen: () => void;
  onStopSpeech: () => void;
  onDownloadText: () => void;
  onPrintHandout: () => void;
}

function AudienceBadge({ audienceMode }: { audienceMode: AudienceMode }): JSX.Element {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-semibold text-blue-800">
      {audienceMode === 'caregiver' ? (
        <>
          <Users className="h-3 w-3" aria-hidden="true" />
          <span>Caregiver View</span>
        </>
      ) : (
        <>
          <User className="h-3 w-3" aria-hidden="true" />
          <span>Patient View</span>
        </>
      )}
    </span>
  );
}

function ListenButtonLabel({
  isSpeaking,
  isPaused,
}: {
  isSpeaking: boolean;
  isPaused: boolean;
}): JSX.Element {
  if (!isSpeaking) {
    return (
      <>
        <Volume2 className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
        <span>Listen to Summary</span>
      </>
    );
  }
  if (isPaused) {
    return (
      <>
        <Play className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Resume Audio</span>
      </>
    );
  }
  return (
    <>
      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Pause Audio</span>
    </>
  );
}

interface SpeechControlsProps {
  speechSupported: boolean;
  isTranslating: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  speechRate: SpeechRateOption;
  onSpeechRateChange: (rate: SpeechRateOption) => void;
  onToggleListen: () => void;
  onStopSpeech: () => void;
}

function SpeechControls({
  speechSupported,
  isTranslating,
  isSpeaking,
  isPaused,
  speechRate,
  onSpeechRateChange,
  onToggleListen,
  onStopSpeech,
}: SpeechControlsProps): JSX.Element {
  if (!speechSupported) {
    return (
      <span className="text-xs text-slate-600">
        Audio readout unavailable in this browser
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={onToggleListen}
        disabled={isTranslating}
        className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0 ${
          isSpeaking
            ? 'border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-100'
            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
        }`}
      >
        <ListenButtonLabel isSpeaking={isSpeaking} isPaused={isPaused} />
      </button>

      {isSpeaking && (
        <button
          type="button"
          onClick={onStopSpeech}
          aria-label="Stop reading summary"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
        >
          <Square className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      <div
        role="group"
        aria-label="Audio playback speed"
        className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 p-1"
      >
        <Gauge className="mx-1.5 h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
        <button
          type="button"
          aria-pressed={speechRate === 0.85}
          onClick={() => onSpeechRateChange(0.85)}
          className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
            speechRate === 0.85
              ? 'bg-white text-blue-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          0.85x Slow
        </button>
        <button
          type="button"
          aria-pressed={speechRate === 1.0}
          onClick={() => onSpeechRateChange(1.0)}
          className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 ${
            speechRate === 1.0
              ? 'bg-white text-blue-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          1.0x Normal
        </button>
      </div>
    </div>
  );
}

export function SummaryCard({
  report,
  audienceMode,
  isTranslating,
  speechSupported,
  isSpeaking,
  isPaused,
  speechRate,
  onSpeechRateChange,
  onToggleListen,
  onStopSpeech,
  onDownloadText,
  onPrintHandout,
}: SummaryCardProps): JSX.Element {
  const totalCount = report.tests.length;
  const withinRangeCount = report.tests.filter((t) => t.status === 'Within Range').length;
  const outOfRangeCount = report.tests.filter(
    (t) =>
      t.status === 'Above Range' ||
      t.status === 'Below Range' ||
      t.status === 'Borderline'
  ).length;

  const displayedSummary =
    audienceMode === 'caregiver' && report.caregiver_summary
      ? report.caregiver_summary
      : report.concise_summary;

  return (
    <section
      role="region"
      aria-label="Summary"
      className="print-flat print-break-inside-avoid rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
            <AudienceBadge audienceMode={audienceMode} />
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-medium text-slate-700">
              Report Date: {report.report_date || 'Unknown'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalCount} Biomarkers</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-emerald-700">
              {withinRangeCount} Within Range
            </span>
            {outOfRangeCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-medium text-rose-700">
                  {outOfRangeCount} Outside Reference Range
                </span>
              </>
            )}
            {report.source_label && (
              <>
                <span aria-hidden="true">·</span>
                <span className="max-w-xs truncate">{report.source_label}</span>
              </>
            )}
          </div>

          <h2 className="mt-2 font-display text-lg font-bold text-slate-900 sm:text-xl">
            Plain-Language Overview
          </h2>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <SpeechControls
            speechSupported={speechSupported}
            isTranslating={isTranslating}
            isSpeaking={isSpeaking}
            isPaused={isPaused}
            speechRate={speechRate}
            onSpeechRateChange={onSpeechRateChange}
            onToggleListen={onToggleListen}
            onStopSpeech={onStopSpeech}
          />

          <button
            type="button"
            onClick={onDownloadText}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .txt</span>
          </button>

          <button
            type="button"
            onClick={onPrintHandout}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Handout</span>
          </button>
        </div>
      </div>

      <div className="mt-4">
        {isTranslating ? (
          <div className="flex items-center gap-2.5 py-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-blue-700" aria-hidden="true" />
            <span>Translating summary and explanations into {report.language}...</span>
          </div>
        ) : (
          <p className="max-w-4xl text-sm leading-relaxed text-slate-700 sm:text-base">
            {displayedSummary}
          </p>
        )}
      </div>
    </section>
  );
}
