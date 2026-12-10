/**
 * @module utils/comparisonEngine
 * Pure deterministic comparison engine matching biomarkers across dated reports
 * by normalized test name and unit to compute deltas and directional trends.
 */
import type {
  BiomarkerItem,
  BiomarkerStatus,
  ComparisonItem,
  ComparisonTrend,
  ParsedHealthReport,
} from '../types/report.ts';

function normalizeTestName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeUnit(unit: string): string {
  return unit.toLowerCase().replace(/\s+/g, '').trim();
}

function isOutOfRange(status: BiomarkerStatus): boolean {
  return status === 'Above Range' || status === 'Below Range' || status === 'Borderline';
}

function classifyTrend(
  prev: BiomarkerItem,
  curr: BiomarkerItem,
  delta: number | null
): ComparisonTrend {
  if (isOutOfRange(prev.status) && curr.status === 'Within Range') {
    return 'Improved';
  }
  if (prev.status === 'Within Range' && isOutOfRange(curr.status)) {
    return 'Moved Out of Range';
  }
  if (delta === null || Math.abs(delta) < 1e-6) {
    return 'Unchanged';
  }
  return delta > 0 ? 'Increased' : 'Decreased';
}

function indexPreviousTestsByName(
  tests: BiomarkerItem[]
): Map<string, BiomarkerItem[]> {
  const map = new Map<string, BiomarkerItem[]>();
  for (const prevTest of tests) {
    const key = normalizeTestName(prevTest.test_name);
    const list = map.get(key) ?? [];
    list.push(prevTest);
    map.set(key, list);
  }
  return map;
}

function findCompatibleUnitMatch(
  currTest: BiomarkerItem,
  candidates: BiomarkerItem[] | undefined
): BiomarkerItem | undefined {
  if (!candidates || candidates.length === 0) {
    return undefined;
  }
  const currUnitNorm = normalizeUnit(currTest.unit);
  return candidates.find((candidate) => {
    const prevUnitNorm = normalizeUnit(candidate.unit);
    return (
      prevUnitNorm === currUnitNorm ||
      prevUnitNorm === '—' ||
      currUnitNorm === '—' ||
      prevUnitNorm === '' ||
      currUnitNorm === ''
    );
  });
}

function computeDeltaAndPercent(
  currNumeric: number | null,
  prevNumeric: number | null
): { delta: number | null; percentChange: number | null } {
  if (
    currNumeric === null ||
    prevNumeric === null ||
    !Number.isFinite(currNumeric) ||
    !Number.isFinite(prevNumeric)
  ) {
    return { delta: null, percentChange: null };
  }

  const rawDelta = Number((currNumeric - prevNumeric).toFixed(2));
  const delta = Number.isFinite(rawDelta) ? rawDelta : null;
  let percentChange: number | null = null;

  if (Math.abs(prevNumeric) > 1e-6) {
    const rawPct = Number(
      (((currNumeric - prevNumeric) / Math.abs(prevNumeric)) * 100).toFixed(1)
    );
    percentChange = Number.isFinite(rawPct) ? rawPct : null;
  }

  return { delta, percentChange };
}

export interface SkippedUnitMismatch {
  test_name: string;
  current_unit: string;
  previous_unit: string;
}

export interface ReportComparisonAnalysis {
  comparisons: ComparisonItem[];
  skippedMismatches: SkippedUnitMismatch[];
}

/**
 * Matches biomarkers across two dated health reports by normalized name and compatible unit,
 * returning both matched comparisons and any same-name biomarkers skipped due to unit mismatch.
 */
export function analyzeReportComparison(
  current: ParsedHealthReport,
  previous: ParsedHealthReport
): ReportComparisonAnalysis {
  const previousMap = indexPreviousTestsByName(previous.tests);
  const comparisons: ComparisonItem[] = [];
  const skippedMismatches: SkippedUnitMismatch[] = [];

  for (const currTest of current.tests) {
    const candidates = previousMap.get(normalizeTestName(currTest.test_name));
    if (!candidates || candidates.length === 0) {
      continue;
    }

    const matchedPrev = findCompatibleUnitMatch(currTest, candidates);
    if (!matchedPrev) {
      skippedMismatches.push({
        test_name: currTest.test_name,
        current_unit: currTest.unit,
        previous_unit: candidates[0].unit,
      });
      continue;
    }

    const { delta, percentChange } = computeDeltaAndPercent(
      currTest.numeric_value,
      matchedPrev.numeric_value
    );

    comparisons.push({
      test_name: currTest.test_name,
      unit: currTest.unit !== '—' ? currTest.unit : matchedPrev.unit,
      previous_value: matchedPrev.result,
      previous_numeric: matchedPrev.numeric_value,
      previous_status: matchedPrev.status,
      current_value: currTest.result,
      current_numeric: currTest.numeric_value,
      current_status: currTest.status,
      reference_range:
        currTest.reference_range !== 'Not specified'
          ? currTest.reference_range
          : matchedPrev.reference_range,
      delta,
      percent_change: percentChange,
      trend: classifyTrend(matchedPrev, currTest, delta),
    });
  }

  return { comparisons, skippedMismatches };
}

/**
 * Matches biomarkers across two dated health reports by normalized name and compatible unit.
 */
export function compareReports(
  current: ParsedHealthReport,
  previous: ParsedHealthReport
): ComparisonItem[] {
  return analyzeReportComparison(current, previous).comparisons;
}
