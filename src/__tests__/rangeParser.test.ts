/**
 * @module __tests__/rangeParser.test
 * Comprehensive unit tests for clinical reference range parsing, 5% borderline
 * cutoff thresholds, European comma decimals, scientific notation, inequality
 * limits, zero-span NaN guards, and 0-100% normalized gauge coordinates.
 */
import { describe, expect, it } from 'vitest';
import {
  evaluateBiomarkerRange,
  extractNumericFromResult,
  normalizeLocaleNumericString,
  parseReferenceRange,
} from '../utils/rangeParser.ts';

describe('Clinical Range Parser (rangeParser)', () => {
  it('parses standard interval ranges and classifies within, borderline, above, and below', () => {
    const parsed = parseReferenceRange('70 - 99');
    expect(parsed).toEqual({
      kind: 'interval',
      low: 70,
      high: 99,
      raw: '70 - 99',
    });

    const normalEval = evaluateBiomarkerRange(85, '70 - 99');
    expect(normalEval.status).toBe('Within Range');
    expect(normalEval.gaugePercent).toBeGreaterThanOrEqual(25);
    expect(normalEval.gaugePercent).toBeLessThanOrEqual(75);
    expect(normalEval.normalZoneStartPercent).toBe(25);
    expect(normalEval.normalZoneEndPercent).toBe(75);

    const borderlineHigh = evaluateBiomarkerRange(101, '70 - 99');
    expect(borderlineHigh.status).toBe('Borderline');
    expect(borderlineHigh.gaugePercent).toBeGreaterThan(75);

    const borderlineLow = evaluateBiomarkerRange(68, '70 - 99');
    expect(borderlineLow.status).toBe('Borderline');
    expect(borderlineLow.gaugePercent).toBeLessThan(25);

    expect(evaluateBiomarkerRange(115, '70 - 99').status).toBe('Above Range');
    expect(evaluateBiomarkerRange(55, '70 - 99').status).toBe('Below Range');
  });

  it('parses en-dash, em-dash, and "to" interval separators', () => {
    expect(evaluateBiomarkerRange(14.2, '13.5–17.5').status).toBe('Within Range');
    expect(evaluateBiomarkerRange(14.2, '13.5—17.5').status).toBe('Within Range');
    expect(evaluateBiomarkerRange(82, '70 to 99').status).toBe('Within Range');
  });

  it('parses upper-bound limits (< X, <= X, Up to X, under X) and borderline thresholds', () => {
    expect(parseReferenceRange('< 100')).toMatchObject({ kind: 'upper_bound', high: 100 });
    expect(parseReferenceRange('<= 200')).toMatchObject({ kind: 'upper_bound', high: 200 });
    expect(parseReferenceRange('Up to 40')).toMatchObject({ kind: 'upper_bound', high: 40 });
    expect(parseReferenceRange('under 150')).toMatchObject({ kind: 'upper_bound', high: 150 });

    expect(evaluateBiomarkerRange(82, '< 100').status).toBe('Within Range');
    expect(evaluateBiomarkerRange(103, '< 100').status).toBe('Borderline');
    expect(evaluateBiomarkerRange(138, '< 100').status).toBe('Above Range');
    expect(evaluateBiomarkerRange(40, 'Up to 40').status).toBe('Within Range');
    expect(evaluateBiomarkerRange(100, '< 100').status).toBe('Borderline');
  });

  it('parses lower-bound limits (> X, >= X, at least X) and borderline thresholds', () => {
    expect(parseReferenceRange('> 40')).toMatchObject({ kind: 'lower_bound', low: 40 });
    expect(parseReferenceRange('>= 60')).toMatchObject({ kind: 'lower_bound', low: 60 });
    expect(parseReferenceRange('at least 40')).toMatchObject({ kind: 'lower_bound', low: 40 });

    expect(evaluateBiomarkerRange(52, '> 40').status).toBe('Within Range');
    expect(evaluateBiomarkerRange(39, '> 40').status).toBe('Borderline');
    expect(evaluateBiomarkerRange(25, '> 40').status).toBe('Below Range');
    expect(evaluateBiomarkerRange(60, '>= 60').status).toBe('Within Range');
  });

  it('handles unparseable text ranges and empty strings gracefully', () => {
    expect(parseReferenceRange('Negative')).toMatchObject({ kind: 'unparseable' });
    expect(parseReferenceRange('Not specified')).toMatchObject({ kind: 'unparseable' });
    expect(parseReferenceRange('')).toMatchObject({ kind: 'unparseable' });

    const textEval = evaluateBiomarkerRange(null, 'Negative');
    expect(textEval.status).toBe('Unspecified');
    expect(textEval.gaugePercent).toBeNull();
  });

  it('extracts numbers from unit-suffixed strings and returns null for qualitative results', () => {
    expect(extractNumericFromResult('14.2 g/dL')).toBe(14.2);
    expect(extractNumericFromResult('<0.05')).toBe(0.05);
    expect(extractNumericFromResult('>=60')).toBe(60);
    expect(extractNumericFromResult('Non-Reactive')).toBeNull();
    expect(extractNumericFromResult('Trace')).toBeNull();
    expect(extractNumericFromResult('Negative')).toBeNull();
  });

  it('normalizes European comma decimals and thousands separators accurately', () => {
    expect(normalizeLocaleNumericString('5,4')).toBe('5.4');
    expect(normalizeLocaleNumericString('0,05')).toBe('0.05');
    expect(normalizeLocaleNumericString('1,500')).toBe('1500');

    const euroEval = evaluateBiomarkerRange(
      extractNumericFromResult('5,4'),
      '3,5 - 5,5 mmol/L'
    );
    expect(euroEval.status).toBe('Within Range');
    expect(Number.isFinite(euroEval.gaugePercent)).toBe(true);
  });

  it('handles scientific notation and embedded units in ranges', () => {
    expect(extractNumericFromResult('4.5 x 10^3/uL')).toBe(4.5);
    expect(
      evaluateBiomarkerRange(
        extractNumericFromResult('4.5 x 10^3/uL'),
        '4.0 - 11.0 x 10^3/uL'
      ).status
    ).toBe('Within Range');
    expect(evaluateBiomarkerRange(85, '70 - 99 mg/dL').status).toBe('Within Range');
  });

  it('guards against division-by-zero when interval min equals max', () => {
    const zeroSpanEval = evaluateBiomarkerRange(10, '10 - 10');
    expect(zeroSpanEval.status).toBe('Within Range');
    expect(zeroSpanEval.gaugePercent).toBe(50);
    expect(Number.isNaN(zeroSpanEval.gaugePercent)).toBe(false);
  });

  it('respects explicit non-Unspecified statuses when provided', () => {
    const overridden = evaluateBiomarkerRange(98, '70 - 99', 'Borderline');
    expect(overridden.status).toBe('Borderline');
    const unspecifiedFallback = evaluateBiomarkerRange(98, '70 - 99', 'Unspecified');
    expect(unspecifiedFallback.status).toBe('Within Range');
  });

  it('clamps extreme outlier gauge positions safely within [4, 96]', () => {
    const extremeHigh = evaluateBiomarkerRange(9999, '70 - 99');
    const extremeLow = evaluateBiomarkerRange(-500, '70 - 99');
    expect(extremeHigh.gaugePercent).toBe(96);
    expect(extremeLow.gaugePercent).toBe(4);
  });
});
