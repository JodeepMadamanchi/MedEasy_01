/**
 * @module components/RangeGaugeBar
 * Accessible inline SVG biomarker range gauge displaying the normal zone in emerald
 * and a color-coded marker dot indicating where the patient's measured value lands.
 */
import type { JSX } from 'react';
import type { BiomarkerStatus } from '../types/report.ts';
import { evaluateBiomarkerRange } from '../utils/rangeParser.ts';

interface RangeGaugeBarProps {
  numericValue: number | null;
  referenceRange: string;
  status: BiomarkerStatus;
  testName: string;
}

function getMarkerFillClass(status: BiomarkerStatus): string {
  switch (status) {
    case 'Within Range':
      return 'fill-emerald-600';
    case 'Above Range':
      return 'fill-rose-600';
    case 'Below Range':
      return 'fill-amber-600';
    case 'Borderline':
      return 'fill-orange-600';
    case 'Unspecified':
    default:
      return 'fill-slate-500';
  }
}

export function RangeGaugeBar({
  numericValue,
  referenceRange,
  status,
  testName,
}: RangeGaugeBarProps): JSX.Element | null {
  const evaluation = evaluateBiomarkerRange(numericValue, referenceRange, status);

  if (evaluation.gaugePercent === null || !Number.isFinite(evaluation.gaugePercent)) {
    return null;
  }

  const rawWidth = evaluation.normalZoneEndPercent - evaluation.normalZoneStartPercent;
  const normalWidth = Number.isFinite(rawWidth) ? Math.min(100, Math.max(0, rawWidth)) : 0;
  const markerFill = getMarkerFillClass(status);

  return (
    <div className="mt-1.5 w-32 max-w-full" title={`Reference zone: ${referenceRange}`}>
      <svg
        viewBox="0 0 100 14"
        className="h-3.5 w-full overflow-visible"
        role="img"
        aria-label={`${testName} range position: ${status}`}
      >
        {/* Full out-of-range track */}
        <rect
          x={0}
          y={4.5}
          width={100}
          height={5}
          rx={2.5}
          className="fill-slate-200"
        />
        {/* Normal zone in emerald */}
        <rect
          x={evaluation.normalZoneStartPercent}
          y={4.5}
          width={normalWidth}
          height={5}
          rx={2.5}
          className="fill-emerald-300"
        />
        {/* Normal zone boundary ticks */}
        {evaluation.normalZoneStartPercent > 0 && (
          <line
            x1={evaluation.normalZoneStartPercent}
            y1={3}
            x2={evaluation.normalZoneStartPercent}
            y2={11}
            className="stroke-emerald-600/60"
            strokeWidth={0.8}
          />
        )}
        {evaluation.normalZoneEndPercent < 100 && (
          <line
            x1={evaluation.normalZoneEndPercent}
            y1={3}
            x2={evaluation.normalZoneEndPercent}
            y2={11}
            className="stroke-emerald-600/60"
            strokeWidth={0.8}
          />
        )}
        {/* Patient measured value marker */}
        <circle
          cx={evaluation.gaugePercent}
          cy={7}
          r={4.2}
          className={`${markerFill} stroke-white`}
          strokeWidth={1.5}
        />
      </svg>
    </div>
  );
}
