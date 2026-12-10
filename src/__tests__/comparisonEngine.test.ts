/**
 * @module __tests__/comparisonEngine.test
 * Unit tests for deterministic longitudinal comparison across dated reports,
 * unit mismatch rejection, delta & percent rounding, parenthetical test name
 * normalization, zero-baseline guards, and trend classification.
 */
import { describe, expect, it } from 'vitest';
import {
  getSampleCurrentReport,
  getSamplePreviousReport,
} from '../data/sampleReports.ts';
import type { ParsedHealthReport } from '../types/report.ts';
import { analyzeReportComparison, compareReports } from '../utils/comparisonEngine.ts';

function buildReport(
  date: string,
  tests: ParsedHealthReport['tests']
): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'ok',
    report_date: date,
    concise_summary: 'Summary.',
    doctor_questions: ['Q1'],
    tests,
  };
}

describe('Longitudinal Comparison Engine (compareReports)', () => {
  it('matches normalized test names and compatible units across dated sample panels', () => {
    const current = getSampleCurrentReport('English');
    const previous = getSamplePreviousReport('English');
    const results = compareReports(current, previous);

    expect(results).toHaveLength(9);

    const byName = new Map(results.map((item) => [item.test_name, item]));

    expect(byName.get('Creatinine')).toMatchObject({
      previous_value: '1.35',
      current_value: '0.94',
      unit: 'mg/dL',
      delta: -0.41,
      trend: 'Improved',
    });

    expect(byName.get('Fasting Blood Glucose')).toMatchObject({
      previous_value: '95',
      current_value: '108',
      delta: 13,
      trend: 'Moved Out of Range',
    });

    expect(byName.get('LDL Cholesterol')).toMatchObject({
      previous_value: '152',
      current_value: '138',
      delta: -14,
      trend: 'Decreased',
    });

    expect(byName.get('Platelets')).toMatchObject({
      previous_value: '235',
      current_value: '248',
      delta: 13,
      trend: 'Increased',
    });

    expect(byName.get('Hemoglobin')).toMatchObject({
      delta: 0,
      percent_change: 0,
      trend: 'Unchanged',
    });
  });

  it('rejects false comparisons when units differ (e.g., mg/dL vs mmol/L)', () => {
    const current = buildReport('2026-11-15', [
      {
        test_name: 'Fasting Blood Glucose',
        result: '5.8',
        numeric_value: 5.8,
        unit: 'mmol/L',
        reference_range: '3.9 - 5.5',
        status: 'Above Range',
        plain_explanation: 'SI unit measurement.',
      },
    ]);

    const previous = buildReport('2026-06-10', [
      {
        test_name: 'Fasting Blood Glucose',
        result: '96',
        numeric_value: 96,
        unit: 'mg/dL',
        reference_range: '70 - 99',
        status: 'Within Range',
        plain_explanation: 'US conventional unit.',
      },
    ]);

    expect(compareReports(current, previous)).toEqual([]);

    const analysis = analyzeReportComparison(current, previous);
    expect(analysis.comparisons).toEqual([]);
    expect(analysis.skippedMismatches).toEqual([
      {
        test_name: 'Fasting Blood Glucose',
        current_unit: 'mmol/L',
        previous_unit: 'mg/dL',
      },
    ]);
  });

  it('guards against division-by-zero when previous is 0 and handles qualitative results without NaN', () => {
    const current = buildReport('2026-11-15', [
      {
        test_name: 'Blasts',
        result: '1.2',
        numeric_value: 1.2,
        unit: '%',
        reference_range: '0 - 2',
        status: 'Within Range',
        plain_explanation: 'Measured.',
      },
      {
        test_name: 'Urine Ketones',
        result: 'Trace',
        numeric_value: null,
        unit: '—',
        reference_range: 'Negative',
        status: 'Borderline',
        plain_explanation: 'Qualitative.',
      },
    ]);

    const previous = buildReport('2026-06-10', [
      {
        test_name: 'Blasts',
        result: '0',
        numeric_value: 0,
        unit: '%',
        reference_range: '0 - 2',
        status: 'Within Range',
        plain_explanation: 'Zero baseline.',
      },
      {
        test_name: 'Urine Ketones',
        result: 'Negative',
        numeric_value: null,
        unit: '—',
        reference_range: 'Negative',
        status: 'Within Range',
        plain_explanation: 'Qualitative.',
      },
    ]);

    const comparisons = compareReports(current, previous);
    expect(comparisons).toHaveLength(2);
    expect(comparisons[0]).toMatchObject({
      test_name: 'Blasts',
      delta: 1.2,
      percent_change: null,
      trend: 'Increased',
    });
    expect(comparisons[1]).toMatchObject({
      test_name: 'Urine Ketones',
      delta: null,
      percent_change: null,
      trend: 'Moved Out of Range',
    });
  });

  it('matches tests across casing and parenthetical qualifiers', () => {
    const current = buildReport('2026-11-15', [
      {
        test_name: 'Vitamin D (25-Hydroxy)',
        result: '34',
        numeric_value: 34,
        unit: 'ng/mL',
        reference_range: '30 - 100',
        status: 'Within Range',
        plain_explanation: 'Improved.',
      },
    ]);
    const previous = buildReport('2026-06-10', [
      {
        test_name: 'vitamin d',
        result: '21',
        numeric_value: 21,
        unit: 'NG/ML',
        reference_range: '30 - 100',
        status: 'Below Range',
        plain_explanation: 'Earlier low.',
      },
    ]);

    const comparisons = compareReports(current, previous);
    expect(comparisons).toHaveLength(1);
    expect(comparisons[0]).toMatchObject({
      delta: 13,
      trend: 'Improved',
    });
  });

  it('allows matching when one side omits a unit ("—")', () => {
    const current = buildReport('2026-11-15', [
      {
        test_name: 'TSH',
        result: '2.4',
        numeric_value: 2.4,
        unit: 'mIU/L',
        reference_range: '0.40 - 4.50',
        status: 'Within Range',
        plain_explanation: 'Normal.',
      },
    ]);
    const previous = buildReport('2026-06-10', [
      {
        test_name: 'TSH',
        result: '4.9',
        numeric_value: 4.9,
        unit: '—',
        reference_range: '0.40 - 4.50',
        status: 'Above Range',
        plain_explanation: 'Previously elevated.',
      },
    ]);

    const comparisons = compareReports(current, previous);
    expect(comparisons).toHaveLength(1);
    expect(comparisons[0].unit).toBe('mIU/L');
    expect(comparisons[0].trend).toBe('Improved');
  });

  it('returns an empty array cleanly when either report has no biomarkers', () => {
    const current = getSampleCurrentReport('English');
    const emptyPrev = buildReport('2026-06-10', []);
    expect(compareReports(current, emptyPrev)).toEqual([]);
    expect(compareReports(emptyPrev, current)).toEqual([]);
  });

  it('computes rounded deltas and percentage changes accurately', () => {
    const current = buildReport('2026-11-15', [
      {
        test_name: 'TSH',
        result: '3.00',
        numeric_value: 3.0,
        unit: 'mIU/L',
        reference_range: '0.40 - 4.50',
        status: 'Within Range',
        plain_explanation: 'Normal.',
      },
    ]);
    const previous = buildReport('2026-06-10', [
      {
        test_name: 'TSH',
        result: '2.00',
        numeric_value: 2.0,
        unit: 'mIU/L',
        reference_range: '0.40 - 4.50',
        status: 'Within Range',
        plain_explanation: 'Normal.',
      },
    ]);

    const [row] = compareReports(current, previous);
    expect(row.delta).toBe(1);
    expect(row.percent_change).toBe(50);
    expect(row.trend).toBe('Increased');
  });

  it('classifies Borderline to Within Range transitions as Improved', () => {
    const current = buildReport('2026-11-15', [
      {
        test_name: 'HbA1c',
        result: '5.5',
        numeric_value: 5.5,
        unit: '%',
        reference_range: '< 5.7',
        status: 'Within Range',
        plain_explanation: 'Normal.',
      },
    ]);
    const previous = buildReport('2026-06-10', [
      {
        test_name: 'HbA1c',
        result: '5.8',
        numeric_value: 5.8,
        unit: '%',
        reference_range: '< 5.7',
        status: 'Borderline',
        plain_explanation: 'Borderline.',
      },
    ]);

    const [row] = compareReports(current, previous);
    expect(row.trend).toBe('Improved');
  });
});
