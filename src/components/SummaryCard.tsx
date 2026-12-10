import {
  Download,
  Loader2,
  Pause,
  Play,
  Printer,
  Square,
  Volume2,
} from 'lucide-react';
import type { ParsedHealthReport } from '../types/report.ts';

interface SummaryCardProps {
  report: ParsedHealthReport;
  isTranslating: boolean;
  speechSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  onToggleListen: () => void;
  onStopSpeech: () => void;
  onDownloadText: () => void;
  onPrintHandout: () => void;
}

export function SummaryCard({
  report,
  isTranslating,
  speechSupported,
  isSpeaking,
  isPaused,
  onToggleListen,
  onStopSpeech,
  onDownloadText,
  onPrintHandout,
}: SummaryCardProps) {
  const totalCount = report.tests.length;
  const withinRangeCount = report.tests.filter((t) => t.status === 'Within Range').length;
  const outOfRangeCount = report.tests.filter(
    (t) =>
      t.status === 'Above Range' ||
      t.status === 'Below Range' ||
      t.status === 'Borderline'
  ).length;

  return (
    <section
      aria-label="Plain-language report summary"
      className="print-flat print-break-inside-avoid rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className="font-mono tabular-nums font-medium text-slate-700">
              Report Date: {report.report_date || 'Unknown'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalCount} Biomarkers</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-emerald-700 font-medium">
              {withinRangeCount} Within Range
            </span>
            {outOfRangeCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums text-rose-700 font-medium">
                  {outOfRangeCount} Outside Reference Range
                </span>
              </>
            )}
            {report.source_label && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-xs">{report.source_label}</span>
              </>
            )}
          </div>

          <h2 className="mt-2 font-display text-lg font-bold text-slate-900 sm:text-xl">
            Plain-Language Overview
          </h2>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          {speechSupported ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleListen}
                disabled={isTranslating}
                className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  isSpeaking
                    ? 'border-teal-600 bg-teal-50 text-teal-800 hover:bg-teal-100'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isSpeaking ? (
                  isPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resume Audio</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause Audio</span>
                    </>
                  )
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                    <span>Listen to Summary</span>
                  </>
                )}
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeech}
                  aria-label="Stop reading summary"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-500">
              Audio readout unavailable in this browser
            </span>
          )}

          <button
            type="button"
            onClick={onDownloadText}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export .txt</span>
          </button>

          <button
            type="button"
            onClick={onPrintHandout}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print Handout</span>
          </button>
        </div>
      </div>

      <div className="mt-4">
        {isTranslating ? (
          <div className="flex items-center gap-2.5 py-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
            <span>Translating summary and explanations into {report.language}...</span>
          </div>
        ) : (
          <p className="max-w-4xl text-sm leading-relaxed text-slate-700 sm:text-base">
            {report.concise_summary}
          </p>
        )}
      </div>
    </section>
  );
}
