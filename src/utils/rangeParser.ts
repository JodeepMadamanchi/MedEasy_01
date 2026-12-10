/**
 * @module utils/rangeParser
 * Pure clinical reference-range parser supporting interval ranges, inequality limits,
 * European comma decimals, scientific notation, embedded units, 5% borderline thresholds,
 * and NaN-safe 0-100% normalized gauge coordinates.
 */
import type { BiomarkerStatus } from '../types/report.ts';

export type RangeKind = 'interval' | 'upper_bound' | 'lower_bound' | 'unparseable';

export interface ParsedRange {
  kind: RangeKind;
  low: number | null;
  high: number | null;
  raw: string;
}

export interface RangeEvaluation {
  status: BiomarkerStatus;
  gaugePercent: number | null;
  normalZoneStartPercent: number;
  normalZoneEndPercent: number;
  parsedRange: ParsedRange;
}

const BORDERLINE_RATIO = 0.05;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function resolveFinalStatus(
  computed: BiomarkerStatus,
  explicitStatus?: BiomarkerStatus
): BiomarkerStatus {
  return explicitStatus && explicitStatus !== 'Unspecified' ? explicitStatus : computed;
}

/**
 * Normalizes European decimal commas and thousands commas into standard dot-decimal strings.
 */
export function normalizeLocaleNumericString(raw: string): string {
  return raw
    .trim()
    .replace(/\b0,(\d+)/g, '0.$1')
    .replace(/(\d+),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
}

/**
 * Extracts a numeric measurement from laboratory result text, returning null for qualitative values.
 */
export function extractNumericFromResult(resultStr: string): number | null {
  if (typeof resultStr !== 'string') {
    return null;
  }
  const normalized = normalizeLocaleNumericString(resultStr);
  if (!normalized) {
    return null;
  }

  const labSciMatch = normalized.match(/(-?\d+(?:\.\d+)?)\s*[x×*]\s*10\^/i);
  if (labSciMatch) {
    const mantissa = Number.parseFloat(labSciMatch[1]);
    return Number.isFinite(mantissa) ? mantissa : null;
  }

  const match = normalized.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/i);
  if (!match) {
    return null;
  }
  const parsed = Number.parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Parses interval ("70 - 99"), upper-bound ("< 100"), or lower-bound ("> 40") reference strings.
 */
export function parseReferenceRange(rawRange: string): ParsedRange {
  if (typeof rawRange !== 'string' || !rawRange.trim()) {
    return { kind: 'unparseable', low: null, high: null, raw: rawRange ?? '' };
  }

  const normalized = normalizeLocaleNumericString(rawRange.trim());

  const intervalMatch = normalized.match(
    /^(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)(?:\s*[a-zA-Z/%µμ×*].*)?$/i
  );
  if (intervalMatch) {
    const low = Number.parseFloat(intervalMatch[1]);
    const high = Number.parseFloat(intervalMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high) && high >= low) {
      return { kind: 'interval', low, high, raw: rawRange };
    }
  }

  const upperMatch = normalized.match(
    /^(?:<=?|≤|up\s+to|less\s+than|under|below)\s*(-?\d+(?:\.\d+)?)(?:\s*[a-zA-Z/%µμ×*].*)?$/i
  );
  if (upperMatch) {
    const high = Number.parseFloat(upperMatch[1]);
    if (Number.isFinite(high)) {
      return { kind: 'upper_bound', low: null, high, raw: rawRange };
    }
  }

  const lowerMatch = normalized.match(
    /^(?:>=?|≥|at\s+least|greater\s+than|above|over)\s*(-?\d+(?:\.\d+)?)(?:\s*[a-zA-Z/%µμ×*].*)?$/i
  );
  if (lowerMatch) {
    const low = Number.parseFloat(lowerMatch[1]);
    if (Number.isFinite(low)) {
      return { kind: 'lower_bound', low, high: null, raw: rawRange };
    }
  }

  return { kind: 'unparseable', low: null, high: null, raw: rawRange };
}

function classifyIntervalStatus(
  numericValue: number,
  low: number,
  high: number,
  span: number
): BiomarkerStatus {
  if (numericValue >= low && numericValue <= high) {
    return 'Within Range';
  }
  const fallbackMargin = Math.max(span * BORDERLINE_RATIO, 0.01);
  const lowMargin = low !== 0 ? Math.abs(low) * BORDERLINE_RATIO : fallbackMargin;
  const highMargin = high !== 0 ? Math.abs(high) * BORDERLINE_RATIO : fallbackMargin;

  if (numericValue < low) {
    return numericValue >= low - lowMargin ? 'Borderline' : 'Below Range';
  }
  return numericValue <= high + highMargin ? 'Borderline' : 'Above Range';
}

function computeIntervalGaugePercent(
  numericValue: number,
  low: number,
  high: number,
  span: number
): number {
  const effectiveSpan = span > 0 ? span : Math.max(Math.abs(low) * 0.2, 1);
  const halfMargin = Math.max(effectiveSpan * 0.5, 1e-6);

  if (numericValue < low) {
    return 25 * (1 - (low - numericValue) / halfMargin);
  }
  if (numericValue > high) {
    return 75 + 25 * ((numericValue - high) / halfMargin);
  }
  return span > 0 ? 25 + ((numericValue - low) / span) * 50 : 50;
}

function evaluateIntervalRange(
  numericValue: number,
  parsedRange: ParsedRange,
  explicitStatus?: BiomarkerStatus
): RangeEvaluation {
  const low = parsedRange.low ?? 0;
  const high = parsedRange.high ?? 0;
  const span = high - low;
  const status = classifyIntervalStatus(numericValue, low, high, span);
  const gaugePercent = computeIntervalGaugePercent(numericValue, low, high, span);

  return {
    status: resolveFinalStatus(status, explicitStatus),
    gaugePercent: Number(clamp(gaugePercent, 4, 96).toFixed(1)),
    normalZoneStartPercent: 25,
    normalZoneEndPercent: 75,
    parsedRange,
  };
}

function evaluateUpperBoundRange(
  numericValue: number,
  rawRange: string,
  parsedRange: ParsedRange,
  explicitStatus?: BiomarkerStatus
): RangeEvaluation {
  const high = parsedRange.high ?? 0;
  const cutoffMargin = Math.max(Math.abs(high) * BORDERLINE_RATIO, 0.01);
  const isInclusive = /^\s*(?:<=|≤|up\s+to)/i.test(rawRange);

  let status: BiomarkerStatus = 'Above Range';
  if (isInclusive ? numericValue <= high : numericValue < high) {
    status = 'Within Range';
  } else if (numericValue <= high + cutoffMargin) {
    status = 'Borderline';
  }

  const baselineMin = high > 0 ? 0 : high - 10;
  const upperSpan = Math.max(Math.abs(high) * 0.5, 1e-3);
  const gaugePercent =
    numericValue <= high
      ? ((numericValue - baselineMin) / Math.max(high - baselineMin, 1e-3)) * 65
      : 65 + ((numericValue - high) / upperSpan) * 35;

  return {
    status: resolveFinalStatus(status, explicitStatus),
    gaugePercent: Number(clamp(gaugePercent, 4, 96).toFixed(1)),
    normalZoneStartPercent: 0,
    normalZoneEndPercent: 65,
    parsedRange,
  };
}

function evaluateLowerBoundRange(
  numericValue: number,
  rawRange: string,
  parsedRange: ParsedRange,
  explicitStatus?: BiomarkerStatus
): RangeEvaluation {
  const low = parsedRange.low ?? 0;
  const cutoffMargin = Math.max(Math.abs(low) * BORDERLINE_RATIO, 0.01);
  const isInclusive = /^\s*(?:>=|≥|at\s+least)/i.test(rawRange);

  let status: BiomarkerStatus = 'Below Range';
  if (isInclusive ? numericValue >= low : numericValue > low) {
    status = 'Within Range';
  } else if (numericValue >= low - cutoffMargin) {
    status = 'Borderline';
  }

  const lowerFloor = low > 0 ? 0 : low - 10;
  const upperNormalSpan = Math.max(Math.abs(low), 10);
  const gaugePercent =
    numericValue < low
      ? ((numericValue - lowerFloor) / Math.max(low - lowerFloor, 1e-3)) * 35
      : 35 + ((numericValue - low) / upperNormalSpan) * 65;

  return {
    status: resolveFinalStatus(status, explicitStatus),
    gaugePercent: Number(clamp(gaugePercent, 4, 96).toFixed(1)),
    normalZoneStartPercent: 35,
    normalZoneEndPercent: 100,
    parsedRange,
  };
}

/**
 * Classifies biomarker status and computes normalized 0-100% gauge coordinates against a reference range.
 */
export function evaluateBiomarkerRange(
  numericValue: number | null,
  rawRange: string,
  explicitStatus?: BiomarkerStatus
): RangeEvaluation {
  const parsedRange = parseReferenceRange(rawRange);

  if (
    numericValue === null ||
    !Number.isFinite(numericValue) ||
    parsedRange.kind === 'unparseable'
  ) {
    return {
      status: explicitStatus ?? 'Unspecified',
      gaugePercent: null,
      normalZoneStartPercent: 25,
      normalZoneEndPercent: 75,
      parsedRange,
    };
  }

  if (parsedRange.kind === 'interval') {
    return evaluateIntervalRange(numericValue, parsedRange, explicitStatus);
  }
  if (parsedRange.kind === 'upper_bound') {
    return evaluateUpperBoundRange(numericValue, rawRange, parsedRange, explicitStatus);
  }
  return evaluateLowerBoundRange(numericValue, rawRange, parsedRange, explicitStatus);
}
