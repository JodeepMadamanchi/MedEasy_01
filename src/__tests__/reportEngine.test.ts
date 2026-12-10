/**
 * @module __tests__/reportEngine.test
 * Automated unit and guardrail test suite covering biomarker normalization,
 * pasted lab text parsing, audience mode framing, 3 sample panels across
 * 6 languages, AnalysisResult union handling, and PII-redacted text exports.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MEDICAL_DISCLAIMER, SUPPORTED_LANGUAGES } from '../constants/safety.ts';
import {
  getSampleCurrentReport,
  getSamplePreviousReport,
  getSampleThyroidReport,
} from '../data/sampleReports.ts';
import {
  analyzeManualLabEntries,
  analyzePastedLabText,
  analyzeWithResult,
  buildDeterministicManualFallback,
  buildDeterministicPasteFallback,
  GEMINI_MODEL,
  GeminiServiceError,
  validateAndNormalizeReport,
} from '../services/geminiService.ts';
import { compareReports } from '../utils/comparisonEngine.ts';
import { formatReportAsText } from '../utils/exportUtils.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('1. Biomarker Normalization & Validation', () => {
  it('applies safe fallbacks for missing units, null reference ranges, and trims whitespace', () => {
    const rawPayload = {
      is_valid_medical_report: true,
      validation_message: '  Verified lab panel  ',
      report_date: '  2026-11-15  ',
      concise_summary: '  Your general panel values are summarized below.  ',
      tests: [
        {
          test_name: '  Hemoglobin  ',
          result: ' 14.2 ',
          numeric_value: 14.2,
          unit: '',
          reference_range: null,
          status: 'within range',
          plain_explanation: '',
        },
        {
          test_name: 'LDL Cholesterol',
          result: '138',
          numeric_value: 138,
          unit: 'mg/dL',
          reference_range: '< 100',
          status: 'Above Range',
          plain_explanation: 'Slightly elevated LDL.',
        },
      ],
      doctor_questions: ['  Should we retest in 3 months?  '],
    };

    const normalized = validateAndNormalizeReport(rawPayload, 'English', 'UnitTest', 'patient');

    expect(normalized.is_valid_medical_report).toBe(true);
    expect(normalized.report_date).toBe('2026-11-15');
    expect(normalized.audience_mode).toBe('patient');
    expect(normalized.tests[0]).toMatchObject({
      test_name: 'Hemoglobin',
      result: '14.2',
      unit: '—',
      reference_range: 'Not specified',
      status: 'Within Range',
    });
    expect(normalized.tests[1].status).toBe('Above Range');
  });

  it('defaults malformed or nullish inputs cleanly without throwing', () => {
    const normalized = validateAndNormalizeReport(null, 'English');
    expect(normalized.is_valid_medical_report).toBe(false);
    expect(normalized.tests).toEqual([]);
    expect(normalized.report_date).toBe('Unknown');
    expect(normalized.doctor_questions).toEqual([]);
  });

  it('uses gemini-3.5-flash-lite and falls back deterministically when fetch fails', async () => {
    expect(GEMINI_MODEL).toBe('gemini-3.5-flash-lite');

    vi.stubGlobal('window', globalThis);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Simulated network outage'))
    );

    const report = await analyzeManualLabEntries(
      [
        {
          id: 'row-1',
          test_name: 'LDL Cholesterol',
          result: '138',
          unit: 'mg/dL',
          reference_range: '< 100',
        },
        {
          id: 'row-2',
          test_name: 'Sodium',
          result: '140',
          unit: 'mmol/L',
          reference_range: '136 - 145',
        },
      ],
      'English',
      '2026-11-15',
      'caregiver'
    );

    expect(report.is_valid_medical_report).toBe(true);
    expect(report.audience_mode).toBe('caregiver');
    expect(report.concise_summary).toContain("loved one's");
    expect(report.tests[0].status).toBe('Above Range');
    expect(report.tests[1].status).toBe('Within Range');
  });

  it('enriches deterministic manual fallback explanations with glossary context', () => {
    const manual = buildDeterministicManualFallback(
      [
        {
          id: 'row-1',
          test_name: 'TSH',
          result: '4.82',
          unit: 'mIU/L',
          reference_range: '0.40 - 4.50',
        },
      ],
      'English',
      '2026-10-02',
      'patient'
    );

    expect(manual.tests[0].status).toBe('Above Range');
    expect(manual.tests[0].plain_explanation).toContain('pituitary signal hormone');
  });

  it('dynamically tailors doctor questions and summary to out-of-range manual entries offline', () => {
    const manual = buildDeterministicManualFallback(
      [
        {
          id: 'r1',
          test_name: 'HbA1c',
          result: '6.8',
          unit: '%',
          reference_range: '< 5.7',
        },
        {
          id: 'r2',
          test_name: 'Sodium',
          result: '140',
          unit: 'mmol/L',
          reference_range: '136 - 145',
        },
      ],
      'English',
      '2026-12-01',
      'patient'
    );

    expect(manual.concise_summary).toContain('HbA1c (6.8 %)');
    expect(manual.doctor_questions[0]).toContain('HbA1c (6.8 %)');
    expect(manual.doctor_questions[0]).toContain('above range');
  });
});

describe('2. Paste Text Parsing & Non-Medical Rejection', () => {
  it('parses colon-delimited and pipe-delimited lab rows with report date extraction', () => {
    const pasted = [
      'Report Date: 2026-11-10',
      'Hemoglobin: 14.1 g/dL (Ref: 13.0 - 17.0)',
      'LDL Cholesterol | 138 | mg/dL | < 100',
      'TSH: 4.82 mIU/L (0.40 - 4.50)',
    ].join('\n');

    const parsed = buildDeterministicPasteFallback(pasted, 'English', 'patient');
    expect(parsed.is_valid_medical_report).toBe(true);
    expect(parsed.report_date).toBe('2026-11-10');
    expect(parsed.tests).toHaveLength(3);
    expect(parsed.tests[0].status).toBe('Within Range');
    expect(parsed.tests[1].status).toBe('Above Range');
    expect(parsed.tests[2].status).toBe('Above Range');
  });

  it('rejects non-medical gibberish or receipt text cleanly without fabricating tests', async () => {
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Offline test environment'))
    );

    const result = await analyzeWithResult(() =>
      analyzePastedLabText(
        'Grocery Receipt: 2 Apples $3.00, 1 Coffee $4.50, Total $7.50',
        'English',
        'patient'
      )
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_A_MEDICAL_REPORT');
    }
  });

  it('returns discriminated AnalysisResult ok: true on successful analysis', async () => {
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Offline fallback'))
    );

    const result = await analyzeWithResult(() =>
      analyzePastedLabText('HbA1c: 5.9 % (Ref: < 5.7)', 'English', 'caregiver')
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.report.tests[0].status).toBe('Borderline');
      expect(result.report.audience_mode).toBe('caregiver');
    }
  });

  it('throws GeminiServiceError INVALID_INPUT for empty paste submission', async () => {
    await expect(
      analyzePastedLabText('   ', 'English', 'patient')
    ).rejects.toBeInstanceOf(GeminiServiceError);
  });
});

describe('3. Sample Presets Across Languages & Audience Modes', () => {
  it('provides 3 valid clinical sample reports across all 6 languages and both audience views', () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const patientCurrent = getSampleCurrentReport(lang, 'patient');
      const caregiverCurrent = getSampleCurrentReport(lang, 'caregiver');
      expect(patientCurrent.is_valid_medical_report).toBe(true);
      expect(patientCurrent.tests).toHaveLength(9);
      expect(caregiverCurrent.concise_summary).not.toBe(patientCurrent.concise_summary);
    }

    const previous = getSamplePreviousReport('English', 'patient');
    const thyroid = getSampleThyroidReport('English', 'caregiver');
    expect(previous.report_date).toBe('2026-06-10');
    expect(thyroid.report_date).toBe('2026-10-02');
    expect(thyroid.tests.map((t) => t.test_name)).toContain('TSH');
    expect(thyroid.tests.map((t) => t.test_name)).toContain('HbA1c');
  });
});

describe('4. Export Utility (formatReportAsText & PII Redaction)', () => {
  it('formats MedEasy summary with disclaimer, comparisons, and supports PII redaction', () => {
    const current = getSampleCurrentReport('English', 'caregiver');
    current.concise_summary =
      'Patient Name: Alex Morgan (alex@example.com). LDL Cholesterol is mildly elevated.';
    const previous = getSamplePreviousReport('English', 'caregiver');
    const comparisons = compareReports(current, previous);

    const plainText = formatReportAsText(current, {
      comparisons,
      previousDate: previous.report_date,
      redactPii: false,
    });
    expect(plainText).toContain('MEDEASY — CLARITYLAB');
    expect(plainText).toContain('Caregiver View');
    expect(plainText).toContain(MEDICAL_DISCLAIMER);
    expect(plainText).toContain('REPORT COMPARISON (2026-06-10 -> 2026-11-15)');
    expect(plainText).toContain('Alex Morgan');

    const redactedText = formatReportAsText(current, {
      comparisons,
      previousDate: previous.report_date,
      redactPii: true,
    });
    expect(redactedText).not.toContain('Alex Morgan');
    expect(redactedText).not.toContain('alex@example.com');
    expect(redactedText).toContain('Source: [REDACTED]');
    expect(redactedText).toContain('[REDACTED EMAIL]');
  });
});
