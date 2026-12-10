/**
 * @module components/ReportInputSection
 * Four-mode accessible report intake workspace supporting:
 * 1) Drag-and-drop PDF/image uploads, 2) Raw lab text paste,
 * 3) Dynamic manual biomarker entry with quick-fill chips & unique ARIA labels, and
 * 4) 1-click sample report presets & instant side-by-side comparison.
 */
import {
  AlertCircle,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GitCompare,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { type JSX, useEffect, useRef, useState } from 'react';
import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
} from '../constants/safety.ts';
import type { ManualLabRow } from '../types/report.ts';
import {
  sanitizeFilename,
  sanitizeManualLabRow,
  sanitizeMultilineLabText,
  sanitizeTextInput,
} from '../utils/sanitizer.ts';

type InputTab = 'upload' | 'paste' | 'manual' | 'samples';

interface ReportInputSectionProps {
  onAnalyzeFile: (file: File) => Promise<void>;
  onAnalyzePastedText: (rawText: string, reportDate?: string) => Promise<void>;
  onAnalyzeManual: (rows: ManualLabRow[], reportDate: string) => Promise<void>;
  onLoadSampleCurrent: () => void;
  onLoadSamplePrevious: () => void;
  onLoadSampleThyroid: () => void;
  onLoadSampleAndCompare: () => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  hasCurrentReport: boolean;
}

interface QuickFillPreset {
  label: string;
  test_name: string;
  result: string;
  unit: string;
  reference_range: string;
}

const MANUAL_QUICK_FILL_PRESETS: readonly QuickFillPreset[] = [
  {
    label: '+ LDL',
    test_name: 'LDL Cholesterol',
    result: '138',
    unit: 'mg/dL',
    reference_range: '< 100',
  },
  {
    label: '+ Glucose',
    test_name: 'Fasting Blood Glucose',
    result: '108',
    unit: 'mg/dL',
    reference_range: '70 - 99',
  },
  {
    label: '+ TSH',
    test_name: 'TSH',
    result: '4.82',
    unit: 'mIU/L',
    reference_range: '0.40 - 4.50',
  },
  {
    label: '+ HbA1c',
    test_name: 'HbA1c',
    result: '5.9',
    unit: '%',
    reference_range: '< 5.7',
  },
  {
    label: '+ Vitamin D',
    test_name: 'Vitamin D (25-Hydroxy)',
    result: '24',
    unit: 'ng/mL',
    reference_range: '30 - 100',
  },
] as const;

const SAMPLE_PASTE_TEMPLATE = `Report Date: 2026-11-10
Hemoglobin: 14.1 g/dL (Ref: 13.0 - 17.0)
LDL Cholesterol: 134 mg/dL (Ref: < 100)
HbA1c: 5.8 % (Ref: < 5.7)
TSH: 2.35 mIU/L (Ref: 0.40 - 4.50)`;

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

function validateUploadCandidate(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasSupportedExtension =
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.json');
  const isAcceptedMime = (ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type);

  if (!isAcceptedMime && !(file.type === '' && hasSupportedExtension)) {
    return 'Unsupported file format. Please choose a PDF, PNG, JPEG, WebP, TXT, CSV, or JSON laboratory report.';
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return `File size (${formatFileSize(file.size)}) exceeds the 10 MB limit.`;
  }
  return null;
}

interface InputTabBarProps {
  activeTab: InputTab;
  onSelectTab: (tab: InputTab) => void;
}

const INPUT_TABS: ReadonlyArray<{
  id: InputTab;
  label: string;
  Icon: typeof Upload;
}> = [
  { id: 'upload', label: 'Upload PDF / Image', Icon: Upload },
  { id: 'paste', label: 'Paste Raw Lab Text', Icon: ClipboardPaste },
  { id: 'manual', label: 'Manual Test Entry', Icon: FileText },
  { id: 'samples', label: '1-Click Sample Reports', Icon: FileSpreadsheet },
];

function InputTabBar({ activeTab, onSelectTab }: InputTabBarProps): JSX.Element {
  return (
    <div className="mt-5 overflow-x-auto">
      <div
        role="tablist"
        aria-label="Report input method"
        className="inline-flex rounded-lg bg-slate-100 p-1"
      >
        {INPUT_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            aria-controls={`panel-${id}`}
            onClick={() => onSelectTab(id)}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 whitespace-nowrap shrink-0 ${
              activeTab === id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface SelectedFilePreviewProps {
  file: File;
  previewUrl: string | null;
  isAnalyzing: boolean;
  onRemove: () => void;
  onAnalyze: () => void;
}

function SelectedFilePreview({
  file,
  previewUrl,
  isAnalyzing,
  onRemove,
  onAnalyze,
}: SelectedFilePreviewProps): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center gap-3 min-w-0">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Selected lab report preview"
            className="h-12 w-12 shrink-0 rounded-md border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-blue-700">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">
            {sanitizeFilename(file.name)}
          </p>
          <p className="text-xs font-mono tabular-nums text-slate-600">
            {formatFileSize(file.size)} · {file.type}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onRemove}
          disabled={isAnalyzing}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Remove</span>
        </button>
        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-60"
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
  );
}

export function ReportInputSection({
  onAnalyzeFile,
  onAnalyzePastedText,
  onAnalyzeManual,
  onLoadSampleCurrent,
  onLoadSamplePrevious,
  onLoadSampleThyroid,
  onLoadSampleAndCompare,
  isAnalyzing,
  errorMessage,
  onClearError,
  hasCurrentReport,
}: ReportInputSectionProps): JSX.Element {
  const [activeTab, setActiveTab] = useState<InputTab>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);

  const [pastedText, setPastedText] = useState<string>('');
  const [pasteDate, setPasteDate] = useState<string>('');

  const [manualDate, setManualDate] = useState<string>('2026-11-15');
  const [manualRows, setManualRows] = useState<ManualLabRow[]>(() => [
    createEmptyRow(0),
    createEmptyRow(1),
  ]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const revokeActivePreview = (): void => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const handleFileSelection = (file: File | undefined): void => {
    setLocalValidationError(null);
    onClearError();
    if (!file) {
      return;
    }

    const validationError = validateUploadCandidate(file);
    if (validationError) {
      revokeActivePreview();
      setPreviewUrl(null);
      setSelectedFile(null);
      setLocalValidationError(validationError);
      return;
    }

    revokeActivePreview();
    const nextUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
    setSelectedFile(file);
  };

  const handleRemoveFile = (): void => {
    revokeActivePreview();
    setPreviewUrl(null);
    setSelectedFile(null);
    setLocalValidationError(null);
    onClearError();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadSubmit = async (): Promise<void> => {
    if (!selectedFile || isAnalyzing) {
      return;
    }
    setLocalValidationError(null);
    await onAnalyzeFile(selectedFile);
  };

  const handlePasteSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (isAnalyzing) {
      return;
    }
    const sanitized = sanitizeMultilineLabText(pastedText);
    if (!sanitized) {
      setLocalValidationError(
        'Please paste laboratory test lines (for example: "LDL Cholesterol: 138 mg/dL (Ref: < 100)") before analyzing.'
      );
      return;
    }
    setLocalValidationError(null);
    await onAnalyzePastedText(
      sanitized,
      pasteDate.trim() ? sanitizeTextInput(pasteDate, 32) : undefined
    );
  };

  const handleRowChange = (
    id: string,
    field: keyof Omit<ManualLabRow, 'id'>,
    value: string
  ): void => {
    setLocalValidationError(null);
    onClearError();
    setManualRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleQuickFillPreset = (preset: QuickFillPreset): void => {
    setLocalValidationError(null);
    onClearError();
    setManualRows((prev) => {
      const emptyIndex = prev.findIndex(
        (r) => !r.test_name.trim() && !r.result.trim()
      );
      if (emptyIndex >= 0) {
        return prev.map((row, idx) =>
          idx === emptyIndex
            ? {
                ...row,
                test_name: preset.test_name,
                result: preset.result,
                unit: preset.unit,
                reference_range: preset.reference_range,
              }
            : row
        );
      }
      return [
        ...prev,
        {
          id: `row-${Date.now()}-${prev.length}-${Math.random().toString(36).slice(2, 6)}`,
          test_name: preset.test_name,
          result: preset.result,
          unit: preset.unit,
          reference_range: preset.reference_range,
        },
      ];
    });
  };

  const handleAddRow = (): void => {
    setManualRows((prev) => [...prev, createEmptyRow(prev.length)]);
  };

  const handleRemoveRow = (id: string): void => {
    setManualRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleManualSubmit = async (e: React.FormEvent): Promise<void> => {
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

    const sanitizedRows = filledRows.map((row) => sanitizeManualLabRow(row));
    const incompleteRow = sanitizedRows.find(
      (row) => !row.test_name.trim() || !row.result.trim()
    );
    if (incompleteRow) {
      setLocalValidationError(
        'Each entered row must include both a Test Name and a Result Value.'
      );
      return;
    }

    setLocalValidationError(null);
    await onAnalyzeManual(sanitizedRows, sanitizeTextInput(manualDate, 32));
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
            Upload a PDF or photo, paste portal lab text, enter measurements manually, or test immediately with realistic sample panels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onLoadSampleCurrent}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {hasCurrentReport ? 'Reload Sample Current Report' : 'Load Sample Current Report'}
            </span>
          </button>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onLoadSampleAndCompare}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Load Sample &amp; Compare Both Dates</span>
          </button>
        </div>
      </div>

      <InputTabBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setLocalValidationError(null);
        }}
      />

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
            className="rounded p-1 text-rose-700 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {activeTab === 'upload' && (
        <div
          id="panel-upload"
          role="tabpanel"
          aria-labelledby="tab-upload"
          className="mt-5 space-y-4"
        >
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
                ? 'border-blue-600 bg-blue-50/50'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
            }`}
          >
            <input
              ref={fileInputRef}
              id="report-file-upload"
              type="file"
              accept=".pdf,.txt,.csv,.json,image/png,image/jpeg,image/webp"
              onChange={(e) => handleFileSelection(e.target.files?.[0])}
              className="sr-only"
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-700">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-900">
              Drag and drop your lab report here, or{' '}
              <label
                htmlFor="report-file-upload"
                className="cursor-pointer font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-800"
              >
                browse files
              </label>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Supports PDF, PNG, JPEG, WebP, TXT, CSV, and JSON up to 10 MB · Processed transiently in-session
            </p>
          </div>

          {selectedFile && (
            <SelectedFilePreview
              file={selectedFile}
              previewUrl={previewUrl}
              isAnalyzing={isAnalyzing}
              onRemove={handleRemoveFile}
              onAnalyze={() => void handleUploadSubmit()}
            />
          )}
        </div>
      )}

      {activeTab === 'paste' && (
        <form
          id="panel-paste"
          role="tabpanel"
          aria-labelledby="tab-paste"
          onSubmit={(e) => void handlePasteSubmit(e)}
          className="mt-5 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label
                htmlFor="paste-lab-date"
                className="block text-xs font-medium text-slate-700"
              >
                Report Date (optional)
              </label>
              <input
                id="paste-lab-date"
                type="date"
                value={pasteDate}
                onChange={(e) => setPasteDate(e.target.value)}
                className="mt-1 h-10 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setLocalValidationError(null);
                onClearError();
                setPastedText(SAMPLE_PASTE_TEMPLATE);
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-blue-700" aria-hidden="true" />
              <span>Insert Example Lab Text</span>
            </button>
          </div>

          <div>
            <label
              htmlFor="paste-lab-textarea"
              className="block text-xs font-medium text-slate-700"
            >
              Paste patient portal text or copied lab rows
            </label>
            <textarea
              id="paste-lab-textarea"
              rows={6}
              value={pastedText}
              onChange={(e) => {
                setLocalValidationError(null);
                onClearError();
                setPastedText(e.target.value);
              }}
              placeholder={
                'Example:\nHemoglobin: 14.2 g/dL (Ref: 13.0 - 17.0)\nLDL Cholesterol: 138 mg/dL (Ref: < 100)\nTSH: 4.82 mIU/L (Ref: 0.40 - 4.50)'
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isAnalyzing}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-60"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Parsing Lab Text...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Analyze Pasted Text</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'manual' && (
        <form
          id="panel-manual"
          role="tabpanel"
          aria-labelledby="tab-manual"
          onSubmit={(e) => void handleManualSubmit(e)}
          className="mt-5 space-y-4"
        >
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
                className="mt-1 h-10 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-slate-600">Quick-fill:</span>
              {MANUAL_QUICK_FILL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleQuickFillPreset(preset)}
                  className="inline-flex h-8 items-center rounded-md border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                >
                  {preset.label}
                </button>
              ))}

              <button
                type="button"
                onClick={handleAddRow}
                className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Test Row</span>
              </button>
            </div>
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
                    aria-label={`Test name for row ${idx + 1}`}
                    placeholder="e.g., LDL Cholesterol"
                    value={row.test_name}
                    onChange={(e) => handleRowChange(row.id, 'test_name', e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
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
                    aria-label={`Result value for row ${idx + 1}`}
                    placeholder="e.g., 138"
                    value={row.result}
                    onChange={(e) => handleRowChange(row.id, 'result', e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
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
                    aria-label={`Unit for row ${idx + 1}`}
                    placeholder="e.g., mg/dL"
                    value={row.unit}
                    onChange={(e) => handleRowChange(row.id, 'unit', e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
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
                    aria-label={`Reference range for row ${idx + 1}`}
                    placeholder="e.g., < 100"
                    value={row.reference_range}
                    onChange={(e) =>
                      handleRowChange(row.id, 'reference_range', e.target.value)
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 placeholder:text-slate-600 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                  />
                </div>

                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    disabled={manualRows.length === 1}
                    onClick={() => handleRemoveRow(row.id)}
                    aria-label={`Remove row ${idx + 1}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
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
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-700 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-60"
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

      {activeTab === 'samples' && (
        <div
          id="panel-samples"
          role="tabpanel"
          aria-labelledby="tab-samples"
          className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="font-mono text-xs font-semibold text-blue-700">2026-11-15</p>
              <h2 className="mt-1 text-sm font-bold text-slate-900">
                Current Blood &amp; Lipid Panel
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                9 biomarkers mixing normal CBC/kidney/electrolytes with mildly elevated LDL and glucose plus lower Vitamin D.
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadSampleCurrent}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Load Current Blood &amp; Lipid Panel
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="font-mono text-xs font-semibold text-slate-600">2026-06-10</p>
              <h2 className="mt-1 text-sm font-bold text-slate-900">
                Previous Baseline Panel
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Matching baseline measurements for side-by-side trend comparison against the November 2026 panel.
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadSamplePrevious}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Load Previous Baseline Panel
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div>
              <p className="font-mono text-xs font-semibold text-blue-700">2026-10-02</p>
              <h2 className="mt-1 text-sm font-bold text-slate-900">
                Thyroid &amp; Metabolic Checkup
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Focused endocrine &amp; liver panel featuring TSH, Free T4, HbA1c, ALT, and Vitamin B12.
              </p>
            </div>
            <button
              type="button"
              onClick={onLoadSampleThyroid}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Load Thyroid &amp; Metabolic Checkup
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
