/**
 * @module components/ResultsTable
 * Responsive biomarker results table (with mobile card layout), organ-system
 * Group by Panel / Flat Table toggle, interactive offline glossary popover,
 * status badges, range gauge bar, search, sorting, and 3-way range filtering.
 */
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Layers,
  Search,
  Table2,
  X,
} from 'lucide-react';
import { type JSX, useDeferredValue, useMemo, useState } from 'react';
import {
  classifyBiomarkerPanel,
  findMatchingGlossaryEntries,
  type GlossaryEntry,
  PANEL_CATEGORY_ORDER,
  tokenizeTextWithGlossary,
  type ClinicalPanelCategory,
} from '../constants/medicalGlossary.ts';
import type { BiomarkerItem, BiomarkerStatus } from '../types/report.ts';
import { RangeGaugeBar } from './RangeGaugeBar.tsx';

function ExplanationWithGlossary({
  explanation,
}: {
  explanation: string;
}): JSX.Element {
  const [activeEntry, setActiveEntry] = useState<GlossaryEntry | null>(null);
  const segments = useMemo(() => tokenizeTextWithGlossary(explanation), [explanation]);

  return (
    <div className="space-y-2">
      <p>
        {segments.map((segment, index) => {
          const entry = segment.entry;
          if (!entry) {
            return <span key={`${index}-plain`}>{segment.text}</span>;
          }
          const isSelected = activeEntry?.term === entry.term;
          return (
            <button
              key={`${index}-${entry.term}`}
              type="button"
              aria-expanded={isSelected}
              aria-label={`Define medical term ${entry.term}`}
              onClick={() =>
                setActiveEntry((prev) => (prev?.term === entry.term ? null : entry))
              }
              className="inline rounded border-b border-dotted border-blue-600 bg-blue-50/70 px-1 py-0.5 font-medium text-blue-800 transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              {segment.text}
            </button>
          );
        })}
      </p>
      {activeEntry && (
        <div
          role="note"
          aria-label={`Definition for ${activeEntry.term}`}
          className="no-print rounded-lg border border-blue-200 bg-blue-50/90 p-2.5 text-xs text-slate-800 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-blue-950">
              {activeEntry.term} — {activeEntry.fullName}
            </span>
            <button
              type="button"
              onClick={() => setActiveEntry(null)}
              aria-label={`Close definition for ${activeEntry.term}`}
              className="rounded p-0.5 text-blue-800 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 leading-relaxed text-slate-700">
            {activeEntry.plainDescription}
          </p>
        </div>
      )}
    </div>
  );
}

type FilterMode = 'all' | 'out_of_range' | 'within_range';
type SortMode = 'default' | 'status' | 'name_asc';

interface ResultsTableProps {
  tests: BiomarkerItem[];
  onLoadSampleCurrent?: () => void;
}

const STATUS_PRIORITY: Record<BiomarkerStatus, number> = {
  'Above Range': 0,
  'Below Range': 1,
  Borderline: 2,
  Unspecified: 3,
  'Within Range': 4,
};

function StatusBadge({ status }: { status: BiomarkerStatus }): JSX.Element {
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

function groupTestsByPanel(
  items: BiomarkerItem[]
): Array<{ panel: ClinicalPanelCategory; items: BiomarkerItem[] }> {
  const buckets = new Map<ClinicalPanelCategory, BiomarkerItem[]>();
  for (const item of items) {
    const panel = classifyBiomarkerPanel(item.test_name);
    const list = buckets.get(panel) ?? [];
    list.push(item);
    buckets.set(panel, list);
  }
  return PANEL_CATEGORY_ORDER.filter((panel) => (buckets.get(panel)?.length ?? 0) > 0).map(
    (panel) => ({ panel, items: buckets.get(panel) ?? [] })
  );
}

interface BiomarkerRowsTableProps {
  items: BiomarkerItem[];
  keyPrefix: string;
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  openGlossaryKey: string | null;
  onToggleGlossary: (key: string) => void;
  onCloseGlossary: () => void;
}

function BiomarkerDesktopTable({
  items,
  keyPrefix,
  sortMode,
  onSortChange,
  openGlossaryKey,
  onToggleGlossary,
  onCloseGlossary,
}: BiomarkerRowsTableProps): JSX.Element {
  return (
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-700">
            <th
              scope="col"
              aria-sort={sortMode === 'name_asc' ? 'ascending' : 'none'}
              className="px-6 py-3.5"
            >
              <button
                type="button"
                onClick={() => onSortChange(sortMode === 'name_asc' ? 'default' : 'name_asc')}
                className="inline-flex items-center gap-1 rounded font-semibold text-slate-700 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <span>Test Name</span>
                <ArrowUpDown className="h-3 w-3 text-slate-600" aria-hidden="true" />
              </button>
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
            <th
              scope="col"
              aria-sort={sortMode === 'status' ? 'ascending' : 'none'}
              className="px-4 py-3.5"
            >
              <button
                type="button"
                onClick={() => onSortChange(sortMode === 'status' ? 'default' : 'status')}
                className="inline-flex items-center gap-1 rounded font-semibold text-slate-700 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <span>Status</span>
                <ArrowUpDown className="h-3 w-3 text-slate-600" aria-hidden="true" />
              </button>
            </th>
            <th scope="col" className="px-6 py-3.5">
              Plain-Language Explanation
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-sm">
          {items.map((item, idx) => {
            const rowKey = `${keyPrefix}-${item.test_name}-${idx}`;
            const glossaryEntries = findMatchingGlossaryEntries(item.test_name, item.unit);
            const isGlossaryOpen = openGlossaryKey === rowKey;

            return (
              <tr
                key={rowKey}
                className="transition-colors hover:bg-slate-50/70 print-break-inside-avoid"
              >
                <td className="px-6 py-4 align-top font-semibold text-slate-900">
                  <div className="flex items-start gap-2">
                    <span>{item.test_name}</span>
                    {glossaryEntries.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={isGlossaryOpen}
                        aria-label={`Glossary info for ${item.test_name}`}
                        onClick={() => onToggleGlossary(rowKey)}
                        className="no-print mt-0.5 inline-flex h-6 items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 text-[11px] font-semibold text-blue-800 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                      >
                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                        <span>Glossary</span>
                      </button>
                    )}
                  </div>

                  {isGlossaryOpen && glossaryEntries.length > 0 && (
                    <div
                      role="region"
                      aria-label={`Glossary definitions for ${item.test_name}`}
                      className="no-print mt-2.5 max-w-xs rounded-lg border border-blue-200 bg-blue-50/80 p-3 text-xs font-normal text-slate-700 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-blue-200/70 pb-1.5">
                        <span className="font-semibold text-blue-900">Medical Glossary</span>
                        <button
                          type="button"
                          onClick={onCloseGlossary}
                          aria-label={`Close glossary for ${item.test_name}`}
                          className="rounded p-0.5 text-blue-800 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <ul className="mt-2 space-y-2">
                        {glossaryEntries.map((entry) => (
                          <li key={entry.term}>
                            <p className="font-semibold text-slate-900">
                              {entry.term} — {entry.fullName}
                            </p>
                            <p className="mt-0.5 leading-relaxed text-slate-700">
                              {entry.plainDescription}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </td>
                <td className="px-4 py-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900">
                  {item.result}
                </td>
                <td className="px-4 py-4 align-top font-mono text-xs text-slate-700 whitespace-nowrap">
                  {item.unit}
                </td>
                <td className="px-4 py-4 align-top font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                  <div>{item.reference_range}</div>
                  <RangeGaugeBar
                    numericValue={item.numeric_value}
                    referenceRange={item.reference_range}
                    status={item.status}
                    testName={item.test_name}
                  />
                </td>
                <td className="px-4 py-4 align-top">
                  <StatusBadge status={item.status} />
                </td>
                <td className="max-w-md px-6 py-4 align-top text-sm leading-relaxed text-slate-700">
                  <ExplanationWithGlossary explanation={item.plain_explanation} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BiomarkerMobileCards({
  items,
  keyPrefix,
  openGlossaryKey,
  onToggleGlossary,
}: Omit<BiomarkerRowsTableProps, 'onCloseGlossary' | 'sortMode' | 'onSortChange'>): JSX.Element {
  return (
    <div className="divide-y divide-slate-200 md:hidden">
      {items.map((item, idx) => {
        const rowKey = `mobile-${keyPrefix}-${item.test_name}-${idx}`;
        const glossaryEntries = findMatchingGlossaryEntries(item.test_name, item.unit);
        const isGlossaryOpen = openGlossaryKey === rowKey;

        return (
          <article key={rowKey} className="space-y-2.5 p-4 print-break-inside-avoid">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{item.test_name}</h3>
                {glossaryEntries.length > 0 && (
                  <button
                    type="button"
                    aria-expanded={isGlossaryOpen}
                    aria-label={`Glossary info for ${item.test_name} mobile`}
                    onClick={() => onToggleGlossary(rowKey)}
                    className="no-print inline-flex h-6 items-center gap-1 rounded border border-blue-200 bg-blue-50 px-1.5 text-[11px] font-semibold text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                  >
                    <BookOpen className="h-3 w-3" aria-hidden="true" />
                    <span>Glossary</span>
                  </button>
                )}
              </div>
              <StatusBadge status={item.status} />
            </div>

            {isGlossaryOpen && glossaryEntries.length > 0 && (
              <div className="no-print rounded-lg border border-blue-200 bg-blue-50/80 p-3 text-xs text-slate-700">
                {glossaryEntries.map((entry) => (
                  <div key={entry.term} className="mb-1.5 last:mb-0">
                    <span className="font-semibold text-slate-900">
                      {entry.term} ({entry.fullName}):{' '}
                    </span>
                    <span>{entry.plainDescription}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs">
              <div>
                <span className="text-slate-600">Result: </span>
                <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                  {item.result}
                </span>{' '}
                <span className="font-mono text-slate-600">{item.unit}</span>
              </div>
              <div>
                <span className="text-slate-600">Ref: </span>
                <span className="font-mono tabular-nums text-slate-700">
                  {item.reference_range}
                </span>
              </div>
            </div>

            <RangeGaugeBar
              numericValue={item.numeric_value}
              referenceRange={item.reference_range}
              status={item.status}
              testName={item.test_name}
            />

            <div className="text-xs leading-relaxed text-slate-700">
              <ExplanationWithGlossary explanation={item.plain_explanation} />
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function ResultsTable({ tests, onLoadSampleCurrent }: ResultsTableProps): JSX.Element {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [groupByPanel, setGroupByPanel] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [openGlossaryKey, setOpenGlossaryKey] = useState<string | null>(null);

  const outOfRangeCount = useMemo(
    () => tests.filter((t) => isOutOfRangeStatus(t.status)).length,
    [tests]
  );

  const withinRangeCount = useMemo(
    () => tests.filter((t) => t.status === 'Within Range').length,
    [tests]
  );

  const filteredTests = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const filtered = tests.filter((item) => {
      if (filterMode === 'out_of_range' && !isOutOfRangeStatus(item.status)) {
        return false;
      }
      if (filterMode === 'within_range' && item.status !== 'Within Range') {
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

    if (sortMode === 'status') {
      return [...filtered].sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status]);
    }
    if (sortMode === 'name_asc') {
      return [...filtered].sort((a, b) => a.test_name.localeCompare(b.test_name));
    }
    return filtered;
  }, [deferredSearchQuery, filterMode, sortMode, tests]);

  const panelGroups = useMemo(() => groupTestsByPanel(filteredTests), [filteredTests]);

  const toggleGlossary = (key: string): void => {
    setOpenGlossaryKey((prev) => (prev === key ? null : key));
  };

  return (
    <section
      role="region"
      aria-label="Biomarker Results"
      className="print-flat rounded-xl border border-slate-200 bg-white"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 p-5 xl:flex-row xl:items-center xl:justify-between sm:px-6">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Biomarker Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Measured results compared against the laboratory reference range, with offline medical term definitions.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter tests by range status"
            className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              aria-pressed={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0 ${
                filterMode === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Tests ({tests.length})
            </button>
            <button
              type="button"
              aria-pressed={filterMode === 'out_of_range'}
              onClick={() => setFilterMode('out_of_range')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0 ${
                filterMode === 'out_of_range'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Out of Range Only ({outOfRangeCount})
            </button>
            <button
              type="button"
              aria-pressed={filterMode === 'within_range'}
              onClick={() => setFilterMode('within_range')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0 ${
                filterMode === 'within_range'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Within Range ({withinRangeCount})
            </button>
          </div>

          <div
            role="group"
            aria-label="Table layout view"
            className="inline-flex rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              aria-pressed={!groupByPanel}
              onClick={() => setGroupByPanel(false)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap ${
                !groupByPanel
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Flat Table</span>
            </button>
            <button
              type="button"
              aria-pressed={groupByPanel}
              onClick={() => setGroupByPanel(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap ${
                groupByPanel
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Group by Panel</span>
            </button>
          </div>

          <div className="relative flex items-center">
            <label htmlFor="biomarker-sort" className="sr-only">
              Sort biomarkers
            </label>
            <ArrowUpDown
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-600"
              aria-hidden="true"
            />
            <select
              id="biomarker-sort"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="h-10 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs font-medium text-slate-800 focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              <option value="default">Sort: Report Order</option>
              <option value="status">Sort: Out of Range First</option>
              <option value="name_asc">Sort: Name (A–Z)</option>
            </select>
          </div>

          <div className="relative">
            <label htmlFor="biomarker-search" className="sr-only">
              Search biomarkers
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600"
              aria-hidden="true"
            />
            <input
              id="biomarker-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tests..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20 sm:w-44"
            />
          </div>
        </div>
      </div>

      {tests.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No laboratory biomarkers were detected in this report.
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
            Try uploading a clearer scan or entering individual test rows manually, or load a sample panel to explore the dashboard.
          </p>
          {onLoadSampleCurrent && (
            <button
              type="button"
              onClick={onLoadSampleCurrent}
              className="mt-4 inline-flex h-10 items-center rounded-lg bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Load Sample Current Report
            </button>
          )}
        </div>
      ) : filteredTests.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No tests match your current filter or search query.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterMode('all');
              setSortMode('default');
              setSearchQuery('');
            }}
            className="mt-2 rounded text-xs font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            Reset filters
          </button>
        </div>
      ) : groupByPanel ? (
        <div className="divide-y divide-slate-200">
          {panelGroups.map(({ panel, items }) => (
            <div key={panel} className="space-y-0">
              <div className="flex items-center justify-between border-b border-slate-200 bg-blue-50/60 px-6 py-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                  {panel}
                </h3>
                <span className="text-xs font-semibold text-slate-700 tabular-nums">
                  {items.length} {items.length === 1 ? 'Test' : 'Tests'}
                </span>
              </div>
              <BiomarkerDesktopTable
                items={items}
                keyPrefix={panel}
                sortMode={sortMode}
                onSortChange={setSortMode}
                openGlossaryKey={openGlossaryKey}
                onToggleGlossary={toggleGlossary}
                onCloseGlossary={() => setOpenGlossaryKey(null)}
              />
              <BiomarkerMobileCards
                items={items}
                keyPrefix={panel}
                openGlossaryKey={openGlossaryKey}
                onToggleGlossary={toggleGlossary}
              />
            </div>
          ))}
        </div>
      ) : (
        <>
          <BiomarkerDesktopTable
            items={filteredTests}
            keyPrefix="flat"
            sortMode={sortMode}
            onSortChange={setSortMode}
            openGlossaryKey={openGlossaryKey}
            onToggleGlossary={toggleGlossary}
            onCloseGlossary={() => setOpenGlossaryKey(null)}
          />
          <BiomarkerMobileCards
            items={filteredTests}
            keyPrefix="flat"
            openGlossaryKey={openGlossaryKey}
            onToggleGlossary={toggleGlossary}
          />
        </>
      )}
    </section>
  );
}
