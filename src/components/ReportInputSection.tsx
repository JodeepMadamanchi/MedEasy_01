import {
  AlertCircle,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
} from '../constants/safety.ts';
import type { ManualLabRow } from '../types/report.ts';

type InputTab = 'upload' | 'manual';

interface ReportInputSectionProps {
  onAnalyzeFile: (file: File) => Promise<void>;
  onAnalyzeManual: (rows: ManualLabRow[], reportDate: string) => Promise<void>;
  onLoadSampleCurrent: () => void;
  onLoadSamplePrevious: () => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  resetSignal: number;
  hasCurrentReport: boolean;
  hasPreviousReport: boolean;
}

function createEmptyRow(index: number): ManualLabRow {
  return {
    id: `row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    test_name: '',
    result: '',
    unit: '',
    reference_range: '',
  };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ReportInputSection({
  onAnalyzeFile,
  onAnalyzeManual,
  onLoadSampleCurrent,
  onLoadSamplePrevious,
  isAnalyzing,
  errorMessage,
  onClearError,
  resetSignal,
  hasCurrentReport,
  hasPreviousReport,
}: ReportInputSectionProps) {
  const [activeTab, setActiveTab] = useState<InputTab>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);

  const [manualDate, setManualDate] = useState<string>('2026-11-15');
  const [manualRows, setManualRows] = useState<ManualLabRow[]>(() => [
    createEmptyRow(0),
    createEmptyRow(1),
  ]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Reset local file & manual entry state whenever parent triggers a full session clear
  useEffect(() => {
    if (resetSignal === 0) {
      return;
    }
    setSelectedFile(null);
    setLocalValidationError(null);
    setManualRows([createEmptyRow(0), createEmptyRow(1)]);
    setManualDate('2026-11-15');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [resetSignal]);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const handleFileSelection = (file: File | undefined) => {
    setLocalValidationError(null);
    onClearError();
    if (!file) {
      return;
    }

    if (!(ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
      setSelectedFile(null);
      setLocalValidationError(
        'Unsupported file format. Please choose a PDF, PNG, JPEG, or WebP laboratory report.'
      );
      return;
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      setSelectedFile(null);
      setLocalValidationError(
        `File size (${formatFileSize(file.size)}) exceeds the 10 MB limit.`
      );
      return;
    }

    setSelectedFile(file);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setLocalValidationError(null);
    onClearError();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile || isAnalyzing) {
      return;
    }
    setLocalValidationError(null);
    await onAnalyzeFile(selectedFile);
  };

  const handleRowChange = (
    id: string,
    field: keyof Omit<ManualLabRow, 'id'>,
    value: string
  ) => {
    setLocalValidationError(null);
    onClearError();
    setManualRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleAddRow = () => {
    setManualRows((prev) => [...prev, createEmptyRow(prev.length)]);
  };

  const handleRemoveRow = (id: string) => {
    setManualRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAnalyzing) {
      return;
    }
    const filledRows = manualRows.filter(
      (row) => row.test_name.trim().length > 0 || row.result.trim().length > 0
    );

    if (filledRows.length === 0) {
      setLocalValidationError(
        'Please enter at least one laboratory test name and measured result.'
      );
      return;
    }

    const incompleteRow = filledRows.find(
      (row) => !row.test_name.trim() || !row.result.trim()
    );
    if (incompleteRow) {
      setLocalValidationError(
        'Each entered row must include both a Test Name and a Result Value.'
      );
      return;
    }

    setLocalValidationError(null);
    await onAnalyzeManual(filledRows, manualDate);
  };

  const activeError = localValidationError ?? errorMessage;

  return (
    <section
      aria-label="Laboratory report input"
      className="no-print rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl text-balance">
            Understand Your Laboratory Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload a lab report PDF or photo, enter measurements manually, or test immediately with realistic sample panels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onLoadSampleCurrent}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {hasCurrentReport ? 'Reload Sample Current Report' : 'Load Sample Current Report'}
            </span>
          </button>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onLoadSamplePrevious}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {hasPreviousReport
                ? 'Reload Sample Previous Report'
                : 'Load Sample Previous Report (For Comparison)'}
            </span>
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="mt-5 flex items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Report input method"
          className="inline-flex rounded-lg bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'upload'}
            onClick={() => {
              setActiveTab('upload');
              setLocalValidationError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'upload'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Report (PDF / Image)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'manual'}
            onClick={() => {
              setActiveTab('manual');
              setLocalValidationError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'manual'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Manual Lab Entry</span>
          </button>
        </div>
      </div>

      {activeError && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <p className="leading-relaxed">{activeError}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLocalValidationError(null);
              onClearError();
            }}
            aria-label="Dismiss error message"
            className="rounded p-1 text-rose-700 hover:bg-rose-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {activeTab === 'upload' ? (
        <div className="mt-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              handleFileSelection(e.dataTransfer.files[0]);
            }}
            className={`relative flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors ${
              isDragOver
                ? 'border-teal-600 bg-teal-50/50'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
            }`}
          >
            <input
              ref={fileInputRef}
              id="report-file-upload"
              type="file"
              accept=".pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => handleFileSelection(e.target.files?.[0])}
              className="sr-only"
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-teal-700">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-900">
              Drag and drop your lab report here, or{' '}
              <label
                htmlFor="report-file-upload"
                className="cursor-pointer font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-800"
              >
                browse files
              </label>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports PDF, PNG, JPEG, and WebP up to 10 MB · Processed transiently in-session
            </p>
          </div>

          {selectedFile && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Selected lab report preview"
                    className="h-12 w-12 rounded-md border border-slate-200 object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-teal-700">
                    <FileText className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-slate-500">
                    {formatFileSize(selectedFile.size)} · {selectedFile.type}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  disabled={isAnalyzing}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleUploadSubmit()}
                  disabled={isAnalyzing}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-60"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Interpreting Report...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>Analyze Report</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={(e) => void handleManualSubmit(e)} className="mt-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <label
                htmlFor="manual-report-date"
                className="block text-xs font-medium text-slate-700"
              >
                Report Date (optional)
              </label>
              <input
                id="manual-report-date"
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="mt-1 h-10 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Test Row</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {manualRows.map((row, idx) => (
              <div
                key={row.id}
                className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-4">
                  <label
                    htmlFor={`test-name-${row.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Test Name {idx === 0 ? '*' : ''}
                  </label>
                  <input
                    id={`test-name-${row.id}`}
                    type="text"
                    placeholder="e.g., LDL Cholesterol"
                    value={row.test_name}
                    onChange={(e) => handleRowChange(row.id, 'test_name', e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`test-result-${row.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Result Value {idx === 0 ? '*' : ''}
                  </label>
                  <input
                    id={`test-result-${row.id}`}
                    type="text"
                    placeholder="e.g., 138"
                    value={row.result}
                    onChange={(e) => handleRowChange(row.id, 'result', e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`test-unit-${row.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Unit
                  </label>
                  <input
                    id={`test-unit-${row.id}`}
                    type="text"
                    placeholder="e.g., mg/dL"
                    value={row.unit}
                    onChange={(e) => handleRowChange(row.id, 'unit', e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`test-range-${row.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Reference Range
                  </label>
                  <input
                    id={`test-range-${row.id}`}
                    type="text"
                    placeholder="e.g., < 100"
                    value={row.reference_range}
                    onChange={(e) =>
                      handleRowChange(row.id, 'reference_range', e.target.value)
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={manualRows.length === 1}
                    onClick={() => handleRemoveRow(row.id)}
                    aria-label={`Remove row ${idx + 1}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isAnalyzing}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-60"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Analyzing Entries...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Explain Lab Values</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
