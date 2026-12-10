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

function isWithinRange(status: BiomarkerStatus): boolean {
  return status === 'Within Range';
}

function isOutOfRange(status: BiomarkerStatus): boolean {
  return status === 'Above Range' || status === 'Below Range' || status === 'Borderline';
}

function classifyTrend(
  prev: BiomarkerItem,
  curr: BiomarkerItem,
  delta: number | null
): ComparisonTrend {
  // Status transition takes clinical priority when clear
  if (isOutOfRange(prev.status) && isWithinRange(curr.status)) {
    return 'Improved';
  }
  if (isWithinRange(prev.status) && isOutOfRange(curr.status)) {
    return 'Moved Out of Range';
  }

  if (delta === null || Math.abs(delta) < 1e-6) {
    if (prev.result.trim().toLowerCase() === curr.result.trim().toLowerCase()) {
      return 'Unchanged';
    }
    return 'Unchanged';
  }

  return delta > 0 ? 'Increased' : 'Decreased';
}

export function compareReports(
  current: ParsedHealthReport,
  previous: ParsedHealthReport
): ComparisonItem[] {
  const previousMap = new Map<string, BiomarkerItem[]>();

  for (const prevTest of previous.tests) {
    const key = normalizeTestName(prevTest.test_name);
    const list = previousMap.get(key) ?? [];
    list.push(prevTest);
    previousMap.set(key, list);
  }

  const comparisons: ComparisonItem[] = [];

  for (const currTest of current.tests) {
    const key = normalizeTestName(currTest.test_name);
    const candidates = previousMap.get(key);
    if (!candidates || candidates.length === 0) {
      continue;
    }

    const currUnitNorm = normalizeUnit(currTest.unit);
    const matchedPrev = candidates.find((c) => {
      const prevUnitNorm = normalizeUnit(c.unit);
      return (
        prevUnitNorm === currUnitNorm ||
        prevUnitNorm === '—' ||
        currUnitNorm === '—' ||
        prevUnitNorm === '' ||
        currUnitNorm === ''
      );
    });

    if (!matchedPrev) {
      continue;
    }

    let delta: number | null = null;
    let percentChange: number | null = null;

    if (
      currTest.numeric_value !== null &&
      matchedPrev.numeric_value !== null &&
      Number.isFinite(currTest.numeric_value) &&
      Number.isFinite(matchedPrev.numeric_value)
    ) {
      delta = Number((currTest.numeric_value - matchedPrev.numeric_value).toFixed(2));
      if (Math.abs(matchedPrev.numeric_value) > 1e-6) {
        percentChange = Number(
          (((currTest.numeric_value - matchedPrev.numeric_value) /
            Math.abs(matchedPrev.numeric_value)) *
            100).toFixed(1)
        );
      }
    }

    const trend = classifyTrend(matchedPrev, currTest, delta);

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
      trend,
    });
  }

  return comparisons;
}
