/**
 * @module components/ExportAndPrivacyPanel
 * Dedicated clinician summary export and session privacy management panel featuring
 * .txt download, clipboard copy, print handout, PII identifier redaction toggle,
 * privacy policy modal trigger, and 1-click session data wipe.
 */
import {
  Check,
  Copy,
  Download,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { type JSX, useState } from 'react';
import { PRIVACY_POLICY_NOTICE } from '../constants/safety.ts';
import type { ComparisonItem, ParsedHealthReport } from '../types/report.ts';
import {
  downloadSummaryText,
  formatReportAsText,
  triggerPrintHandout,
} from '../utils/exportUtils.ts';

interface ExportAndPrivacyPanelProps {
  report: ParsedHealthReport;
  comparisons?: ComparisonItem[];
  previousDate?: string;
  redactPii: boolean;
  onToggleRedactPii: (redact: boolean) => void;
  onOpenPrivacyModal: () => void;
  onClearAllData: () => void;
}

export function ExportAndPrivacyPanel({
  report,
  comparisons,
  previousDate,
  redactPii,
  onToggleRedactPii,
  onOpenPrivacyModal,
  onClearAllData,
}: ExportAndPrivacyPanelProps): JSX.Element {
  const [copiedSummary, setCopiedSummary] = useState(false);

  const handleCopySummary = async (): Promise<void> => {
    const content = formatReportAsText(report, {
      comparisons,
      previousDate,
      redactPii,
    });
    try {
      await navigator.clipboard.writeText(content);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2400);
    }
  };

  return (
    <section
      role="region"
      aria-label="Privacy & Export"
      className="no-print rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
              <Download className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Clinician Summary &amp; Export
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Save or print a structured handout for your medical appointment, with optional personal identifier redaction.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <input
              id="redact-pii-checkbox"
              type="checkbox"
              checked={redactPii}
              onChange={(e) => onToggleRedactPii(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-2 focus:ring-blue-700"
            />
            <label
              htmlFor="redact-pii-checkbox"
              className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-800"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>
                Redact Personal Identifiers (names, dates of birth, IDs, emails, phone numbers) in exports
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                downloadSummaryText(report, {
                  comparisons,
                  previousDate,
                  redactPii,
                })
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download .txt Summary</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  <span className="text-emerald-800">Copied Full Summary</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Summary</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={triggerPrintHandout}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Clinician Handout</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between space-y-4 border-t border-slate-200 pt-5 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">
                Session Data &amp; Privacy Control
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              {PRIVACY_POLICY_NOTICE}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenPrivacyModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <Lock className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Inspect Privacy Details</span>
            </button>

            <button
              type="button"
              onClick={onClearAllData}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete Session Now</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
