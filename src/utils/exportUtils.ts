/**
 * @module utils/exportUtils
 * Pure generators for downloadable plain-text (.txt) clinician summaries,
 * clipboard notes, and print-friendly handouts with optional PII redaction.
 */
import { IMMUTABLE_MEDICAL_DISCLAIMER } from '../constants/safety.ts';
import type { ComparisonItem, ParsedHealthReport } from '../types/report.ts';
import { redactPersonalIdentifiers } from './sanitizer.ts';

export interface ExportOptions {
  comparisons?: ComparisonItem[];
  previousDate?: string;
  redactPii?: boolean;
}

export function formatReportAsText(
  report: ParsedHealthReport,
  optionsOrComparisons?: ExportOptions | ComparisonItem[],
  legacyPreviousDate?: string
): string {
  const options: ExportOptions = Array.isArray(optionsOrComparisons)
    ? { comparisons: optionsOrComparisons, previousDate: legacyPreviousDate }
    : (optionsOrComparisons ?? {});

  const { comparisons, previousDate, redactPii = false } = options;
  const lines: string[] = [];

  lines.push('====================================================================');
  lines.push('MEDEASY — CLARITYLAB HEALTH REPORT SUMMARY');
  lines.push('====================================================================');
  lines.push(`Report Date: ${report.report_date}`);
  lines.push(`Language: ${report.language ?? 'English'}`);
  lines.push(`Audience Perspective: ${report.audience_mode === 'caregiver' ? 'Caregiver View' : 'Patient View'}`);
  if (report.source_label && !redactPii) {
    lines.push(`Source: ${report.source_label}`);
  } else if (redactPii) {
    lines.push('Source: [REDACTED]');
  }
  lines.push('');
  lines.push('IMPORTANT MEDICAL DISCLAIMER:');
  lines.push(IMMUTABLE_MEDICAL_DISCLAIMER);
  lines.push('');
  lines.push('--------------------------------------------------------------------');
  lines.push('PLAIN-LANGUAGE OVERVIEW');
  lines.push('--------------------------------------------------------------------');
  lines.push(report.concise_summary);
  lines.push('');
  lines.push('--------------------------------------------------------------------');
  lines.push('BIOMARKER RESULTS');
  lines.push('--------------------------------------------------------------------');

  for (const test of report.tests) {
    lines.push(
      `• ${test.test_name}: ${test.result} ${test.unit !== '—' ? test.unit : ''} [Status: ${test.status}] (Ref: ${test.reference_range})`
    );
    lines.push(`  Explanation: ${test.plain_explanation}`);
    lines.push('');
  }

  if (comparisons && comparisons.length > 0) {
    lines.push('--------------------------------------------------------------------');
    lines.push(
      `REPORT COMPARISON (${previousDate ?? 'Previous'} -> ${report.report_date})`
    );
    lines.push('--------------------------------------------------------------------');
    for (const item of comparisons) {
      const deltaStr =
        item.delta !== null
          ? `${item.delta > 0 ? '+' : ''}${item.delta}${item.percent_change !== null ? ` (${item.percent_change > 0 ? '+' : ''}${item.percent_change}%)` : ''}`
          : 'N/A';
      lines.push(
        `• ${item.test_name} (${item.unit}): ${item.previous_value} -> ${item.current_value} | Change: ${deltaStr} | Trend: ${item.trend}`
      );
    }
    lines.push('');
  }

  lines.push('--------------------------------------------------------------------');
  lines.push('QUESTIONS TO ASK YOUR HEALTHCARE PROFESSIONAL');
  lines.push('--------------------------------------------------------------------');
  report.doctor_questions.forEach((question, index) => {
    lines.push(`${index + 1}. ${question}`);
  });
  lines.push('');
  lines.push('Generated locally in your browser session via MedEasy.');

  const rawText = lines.join('\n');
  return redactPii ? redactPersonalIdentifiers(rawText) : rawText;
}

export function downloadSummaryText(
  report: ParsedHealthReport,
  optionsOrComparisons?: ExportOptions | ComparisonItem[],
  legacyPreviousDate?: string
): void {
  const content = formatReportAsText(report, optionsOrComparisons, legacyPreviousDate);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const safeDate =
    report.report_date && report.report_date !== 'Unknown'
      ? report.report_date.replace(/[^a-zA-Z0-9-_]/g, '-')
      : 'summary';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `MedEasy-Report-${safeDate}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function triggerPrintHandout(): void {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}
