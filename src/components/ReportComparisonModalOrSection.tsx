import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
  GitCompare,
  Loader2,
  Minus,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { compareReports } from '../utils/comparisonEngine.ts';
import type { ComparisonTrend, ParsedHealthReport } from '../types/report.ts';

interface ReportComparisonSectionProps {
  currentReport: ParsedHealthReport;
  previousReport: ParsedHealthReport | null;
  onLoadSamplePrevious: () => void;
  onUploadPreviousFile: (file: File) => Promise<void>;
  onClearPrevious: () => void;
  isLoadingPrevious: boolean;
  previousError: string | null;
}

function TrendBadge({ trend }: { trend: ComparisonTrend }) {
  switch (trend) {
    case 'Improved':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
          <span>Improved</span>
        </span>
      );
    case 'Moved Out of Range':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
          <AlertCircle className="h-3.5 w-3.5 text-rose-700" aria-hidden="true" />
          <span>Moved Out of Range</span>
        </span>
      );
    case 'Increased':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
          <span>Increased</span>
        </span>
      );
    case 'Decreased':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
          <ArrowDownRight className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
          <span>Decreased</span>
        </span>
      );
    case 'Unchanged':
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
          <Minus className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>Unchanged</span>
        </span>
      );
  }
}

export function ReportComparisonSection({
  currentReport,
  previousReport,
  onLoadSamplePrevious,
  onUploadPreviousFile,
  onClearPrevious,
  isLoadingPrevious,
  previousError,
}: ReportComparisonSectionProps) {
  const prevFileInputRef = useRef<HTMLInputElement | null>(null);
  const [localFileName, setLocalFileName] = useState<string | null>(null);

  const comparisons = useMemo(() => {
    if (!previousReport) {
      return [];
    }
    return compareReports(currentReport, previousReport);
  }, [currentReport, previousReport]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setLocalFileName(file.name);
    await onUploadPreviousFile(file);
  };

  return (
    <section
      aria-label="Compare with a previous laboratory report"
      className="print-flat rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-teal-700">
            <GitCompare className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Compare Against Previous Report
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Track changes over time between two dated laboratory panels with matching test names and units.
            </p>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={prevFileInputRef}
            id="previous-report-upload"
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            onChange={(e) => void handleFileChange(e.target.files?.[0])}
            className="sr-only"
          />

          <label
            htmlFor="previous-report-upload"
            className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 ${
              isLoadingPrevious ? 'pointer-events-none opacity-60' : ''
            }`}
          >
            {isLoadingPrevious ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" aria-hidden="true" />
                <span>Reading {localFileName ?? 'report'}...</span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Previous Report</span>
              </>
            )}
          </label>

          <button
            type="button"
            disabled={isLoadingPrevious}
            onClick={onLoadSamplePrevious}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Sample Baseline (2026-06-10)</span>
          </button>

          {previousReport && (
            <button
              type="button"
              onClick={() => {
                setLocalFileName(null);
                if (prevFileInputRef.current) {
                  prevFileInputRef.current.value = '';
                }
                onClearPrevious();
              }}
              className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear Comparison
            </button>
          )}
        </div>
      </div>

      {previousError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <span>{previousError}</span>
        </div>
      )}

      {!previousReport ? (
        <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-6 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No previous report loaded for comparison yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Upload an earlier lab report PDF/image or click &ldquo;Load Sample Baseline (2026-06-10)&rdquo; to compare side by side.
          </p>
        </div>
      ) : comparisons.length === 0 ? (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-5 py-6 text-center">
          <p className="text-sm font-medium text-slate-800">
            No matching test names with compatible units were found between the two reports.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Previous report date: {previousReport.report_date} · Current report date:{' '}
            {currentReport.report_date}
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span>
              Previous Panel:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {previousReport.report_date}
              </strong>
            </span>
            <span aria-hidden="true">→</span>
            <span>
              Current Panel:{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {currentReport.report_date}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{comparisons.length} Matched Biomarkers</span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th scope="col" className="px-4 py-3">
                    Test Name
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Previous Value
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Current Value
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Unit
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Delta
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Trend
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {comparisons.map((row) => (
                  <tr key={row.test_name} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.test_name}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                      {row.previous_value}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {row.current_value}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {row.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-xs text-slate-700">
                      {row.delta !== null ? (
                        <>
                          {row.delta > 0 ? '+' : ''}
                          {row.delta}
                          {row.percent_change !== null && (
                            <span className="ml-1 text-slate-500">
                              ({row.percent_change > 0 ? '+' : ''}
                              {row.percent_change}%)
                            </span>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <TrendBadge trend={row.trend} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
