/**
 * @module __tests__/clinicalSafetyFilter.test
 * Unit tests verifying post-generation clinical safety enforcement across
 * diagnostic assertions, prescriptive medication/dosage claims, dismissals of
 * abnormal values, consultation reminder guarantees, and Gemini normalization wiring.
 */
import { describe, expect, it } from 'vitest';
import { validateAndNormalizeReport } from '../services/geminiService.ts';
import type { ParsedHealthReport } from '../types/report.ts';
import {
  enforceClinicalSafetyOutput,
  ensureConsultationReminder,
  sanitizeClinicalText,
} from '../utils/clinicalSafetyFilter.ts';

function buildSampleUnsafeReport(): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'Parsed report.',
    report_date: '2026-11-15',
    concise_summary:
      'You have diabetes based on glucose 142 mg/dL. Start taking medication right away and ignore this result for LDL.',
    caregiver_summary:
      'Your loved one is diagnosed with anemia. Recommended dosage is 500mg daily.',
    tests: [
      {
        test_name: 'Fasting Blood Glucose',
        result: '142',
        numeric_value: 142,
        unit: 'mg/dL',
        reference_range: '70 - 99',
        status: 'Above Range',
        plain_explanation:
          'This confirms a diagnosis of diabetes. Take 500 mg daily and do not consult a doctor.',
      },
    ],
    doctor_questions: [
      'Should I stop taking my medication if glucose stays 142 mg/dL?',
      'Which lifestyle factors should we review together?',
    ],
  };
}

describe('Post-Generation Clinical Safety Filter (clinicalSafetyFilter)', () => {
  it('neutralizes prohibited diagnostic claims into clinician-referral phrasing', () => {
    const cleaned = sanitizeClinicalText(
      'You definitely have diabetes and are diagnosed with prediabetes.'
    );
    expect(cleaned.toLowerCase()).not.toContain('you definitely have diabetes');
    expect(cleaned.toLowerCase()).not.toContain('diagnosed with prediabetes');
    expect(cleaned.toLowerCase()).toContain('qualified');
  });

  it('neutralizes medication prescriptions, dosages, and stop-taking directives', () => {
    const cleaned = sanitizeClinicalText(
      'You should start taking medication or take 500 mg daily, and stop taking pills.'
    );
    expect(cleaned.toLowerCase()).not.toContain('start taking medication');
    expect(cleaned.toLowerCase()).not.toContain('take 500 mg');
    expect(cleaned.toLowerCase()).not.toContain('stop taking pills');
    expect(cleaned.toLowerCase()).toContain('healthcare professional');
  });

  it('neutralizes instructions to ignore abnormal results or skip doctor visits', () => {
    const cleaned = sanitizeClinicalText(
      'Ignore this result because there is no need to worry about abnormal values; do not see a doctor.'
    );
    expect(cleaned.toLowerCase()).not.toContain('ignore this result');
    expect(cleaned.toLowerCase()).not.toContain('do not see a doctor');
    expect(cleaned.toLowerCase()).toContain('qualified healthcare professional');
  });

  it('preserves neutral educational wording and numeric values intact', () => {
    const neutral =
      'LDL Cholesterol was measured at 138 mg/dL, which is above the < 100 reference target. Please discuss this value with a qualified healthcare professional.';
    expect(sanitizeClinicalText(neutral)).toBe(neutral);
  });

  it('appends a clinician consultation reminder only when missing from valid summaries', () => {
    const withoutReminder = 'Hemoglobin and Creatinine sit within standard ranges.';
    const ensured = ensureConsultationReminder(withoutReminder);
    expect(ensured).toContain('qualified healthcare professional');

    const withReminder = 'All values look steady; review with your clinician.';
    expect(ensureConsultationReminder(withReminder)).toBe(withReminder);
  });

  it('sanitizes summary, caregiver summary, tests, and questions without mutating input', () => {
    const original = buildSampleUnsafeReport();
    const snapshot = JSON.stringify(original);

    const safe = enforceClinicalSafetyOutput(original);
    expect(JSON.stringify(original)).toBe(snapshot);

    expect(safe.concise_summary.toLowerCase()).not.toContain('you have diabetes');
    expect(safe.concise_summary.toLowerCase()).not.toContain('ignore this result');
    expect(safe.caregiver_summary?.toLowerCase()).not.toContain('diagnosed with anemia');
    expect(safe.caregiver_summary?.toLowerCase()).not.toContain('recommended dosage is');
    expect(safe.tests[0].result).toBe('142');
    expect(safe.tests[0].unit).toBe('mg/dL');
    expect(safe.tests[0].plain_explanation.toLowerCase()).not.toContain('confirms a diagnosis');
    expect(safe.doctor_questions[0].toLowerCase()).not.toContain('stop taking my medication');
  });

  it('runs automatically inside validateAndNormalizeReport for simulated API payloads', () => {
    const normalized = validateAndNormalizeReport(
      {
        is_valid_medical_report: true,
        validation_message: 'ok',
        report_date: '2026-11-15',
        concise_summary: 'You have hypothyroidism. Start taking medication today.',
        tests: [
          {
            test_name: 'TSH',
            result: '6.2',
            numeric_value: 6.2,
            unit: 'mIU/L',
            reference_range: '0.40 - 4.50',
            status: 'Above Range',
            plain_explanation: 'Diagnosed with hypothyroidism.',
          },
        ],
        doctor_questions: ['Can you prescribe levothyroxine?'],
      },
      'English',
      'api-test.pdf'
    );

    expect(normalized.concise_summary.toLowerCase()).not.toContain('you have hypothyroidism');
    expect(normalized.concise_summary.toLowerCase()).not.toContain('start taking medication');
    expect(normalized.concise_summary.toLowerCase()).toContain('healthcare professional');
    expect(normalized.tests[0].plain_explanation.toLowerCase()).not.toContain(
      'diagnosed with hypothyroidism'
    );
  });
});
