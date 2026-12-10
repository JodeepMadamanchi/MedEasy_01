import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  HelpCircle,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { BiomarkerItem, BiomarkerStatus } from '../types/report.ts';

type FilterMode = 'all' | 'out_of_range';

interface ResultsTableProps {
  tests: BiomarkerItem[];
}

function StatusBadge({ status }: { status: BiomarkerStatus }) {
  switch (status) {
    case 'Within Range':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>Within Range</span>
        </span>
      );
    case 'Above Range':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800 whitespace-nowrap">
          <ArrowUpCircle className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
          <span>Above Range</span>
        </span>
      );
    case 'Below Range':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
          <ArrowDownCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span>Below Range</span>
        </span>
      );
    case 'Borderline':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-800 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-orange-700" aria-hidden="true" />
          <span>Borderline</span>
        </span>
      );
    case 'Unspecified':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
          <HelpCircle className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
          <span>Unspecified</span>
        </span>
      );
  }
}

function isOutOfRangeStatus(status: BiomarkerStatus): boolean {
  return status === 'Above Range' || status === 'Below Range' || status === 'Borderline';
}

export function ResultsTable({ tests }: ResultsTableProps) {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const outOfRangeCount = useMemo(
    () => tests.filter((t) => isOutOfRangeStatus(t.status)).length,
    [tests]
  );

  const filteredTests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tests.filter((item) => {
      if (filterMode === 'out_of_range' && !isOutOfRangeStatus(item.status)) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        item.test_name.toLowerCase().includes(query) ||
        item.plain_explanation.toLowerCase().includes(query) ||
        item.status.toLowerCase().includes(query)
      );
    });
  }, [filterMode, searchQuery, tests]);

  return (
    <section
      aria-label="Detailed biomarker breakdown"
      className="print-flat rounded-xl border border-slate-200 bg-white"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Biomarker Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Measured results compared against the laboratory reference range on your report.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter tests by range status"
            className="inline-flex rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Tests ({tests.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('out_of_range')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filterMode === 'out_of_range'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Out of Range Only ({outOfRangeCount})
            </button>
          </div>

          <div className="relative">
            <label htmlFor="biomarker-search" className="sr-only">
              Search biomarkers
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="biomarker-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tests..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20 sm:w-52"
            />
          </div>
        </div>
      </div>

      {filteredTests.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No tests match your current filter or search query.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterMode('all');
              setSearchQuery('');
            }}
            className="mt-2 text-xs font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-800"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th scope="col" className="px-6 py-3.5">
                    Test Name
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    Result
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Unit
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Reference Range
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3.5">
                    Plain-Language Explanation
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredTests.map((item, idx) => (
                  <tr
                    key={`${item.test_name}-${idx}`}
                    className="transition-colors hover:bg-slate-50/70 print-break-inside-avoid"
                  >
                    <td className="px-6 py-4 align-top font-semibold text-slate-900">
                      {item.test_name}
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900">
                      {item.result}
                    </td>
                    <td className="px-4 py-4 align-top font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.unit}
                    </td>
                    <td className="px-4 py-4 align-top font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {item.reference_range}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-6 py-4 align-top text-sm leading-relaxed text-slate-600 max-w-md">
                      {item.plain_explanation}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Fallback */}
          <div className="divide-y divide-slate-200 md:hidden">
            {filteredTests.map((item, idx) => (
              <article
                key={`${item.test_name}-mobile-${idx}`}
                className="space-y-2.5 p-4 print-break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {item.test_name}
                  </h3>
                  <StatusBadge status={item.status} />
                </div>

                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
                  <div>
                    <span className="text-slate-500">Result: </span>
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                      {item.result}
                    </span>{' '}
                    <span className="font-mono text-slate-600">{item.unit}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Ref: </span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {item.reference_range}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-600">
                  {item.plain_explanation}
                </p>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
