import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
} from '../constants/safety.ts';
import type {
  BiomarkerItem,
  BiomarkerStatus,
  ManualLabRow,
  ParsedHealthReport,
  ReportAnalysisError,
  SupportedLanguage,
} from '../types/report.ts';

export class GeminiServiceError extends Error {
  public readonly code: ReportAnalysisError['code'];

  constructor(code: ReportAnalysisError['code'], message: string) {
    super(message);
    this.name = 'GeminiServiceError';
    this.code = code;
  }
}

export const REPORT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    is_valid_medical_report: { type: 'BOOLEAN' },
    validation_message: { type: 'STRING' },
    report_date: { type: 'STRING' },
    concise_summary: { type: 'STRING' },
    tests: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          test_name: { type: 'STRING' },
          result: { type: 'STRING' },
          numeric_value: { type: 'NUMBER' },
          unit: { type: 'STRING' },
          reference_range: { type: 'STRING' },
          status: { type: 'STRING' },
          plain_explanation: { type: 'STRING' },
        },
        required: [
          'test_name',
          'result',
          'numeric_value',
          'unit',
          'reference_range',
          'status',
          'plain_explanation',
        ],
      },
    },
    doctor_questions: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: [
    'is_valid_medical_report',
    'validation_message',
    'report_date',
    'concise_summary',
    'tests',
    'doctor_questions',
  ],
} as const;

function safeTrimString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

function normalizeBiomarkerStatus(rawStatus: unknown): BiomarkerStatus {
  const normalized = safeTrimString(rawStatus).toLowerCase();
  if (normalized === 'within range' || normalized === 'normal' || normalized === 'in range') {
    return 'Within Range';
  }
  if (normalized === 'above range' || normalized === 'high' || normalized === 'elevated') {
    return 'Above Range';
  }
  if (normalized === 'below range' || normalized === 'low') {
    return 'Below Range';
  }
  if (normalized === 'borderline' || normalized === 'borderline high' || normalized === 'borderline low') {
    return 'Borderline';
  }
  return 'Unspecified';
}

function normalizeNumericValue(rawNumeric: unknown, resultStr: string): number | null {
  if (typeof rawNumeric === 'number' && Number.isFinite(rawNumeric)) {
    // Only trust 0 if the result string actually represents zero
    if (rawNumeric === 0) {
      const cleaned = resultStr.replace(/[<>=\s,]/g, '');
      const parsedFromStr = Number.parseFloat(cleaned);
      if (Number.isFinite(parsedFromStr)) {
        return parsedFromStr;
      }
      return null;
    }
    return rawNumeric;
  }

  const match = resultStr.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!match) {
    return null;
  }
  const parsed = Number.parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeBiomarkerItem(rawItem: unknown): BiomarkerItem | null {
  if (typeof rawItem !== 'object' || rawItem === null) {
    return null;
  }
  const obj = rawItem as Record<string, unknown>;
  const testName = safeTrimString(obj.test_name);
  const result = safeTrimString(obj.result, '—');

  if (!testName) {
    return null;
  }

  return {
    test_name: testName,
    result,
    numeric_value: normalizeNumericValue(obj.numeric_value, result),
    unit: safeTrimString(obj.unit, '—'),
    reference_range: safeTrimString(obj.reference_range, 'Not specified'),
    status: normalizeBiomarkerStatus(obj.status),
    plain_explanation: safeTrimString(
      obj.plain_explanation,
      'This biomarker was listed on your report. Ask your clinician how this value fits your personal health history.'
    ),
  };
}

export function validateAndNormalizeReport(
  raw: unknown,
  language: SupportedLanguage = 'English',
  sourceLabel?: string
): ParsedHealthReport {
  const record =
    typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};

  const isValid =
    typeof record.is_valid_medical_report === 'boolean'
      ? record.is_valid_medical_report
      : false;

  const rawTests = Array.isArray(record.tests) ? record.tests : [];
  const normalizedTests = rawTests
    .map(normalizeBiomarkerItem)
    .filter((item): item is BiomarkerItem => item !== null);

  const rawQuestions = Array.isArray(record.doctor_questions)
    ? record.doctor_questions
    : [];
  const normalizedQuestions = rawQuestions
    .map((q) => safeTrimString(q))
    .filter((q) => q.length > 0);

  const fallbackQuestions = isValid
    ? [
        'Which results on this report are most relevant to my current symptoms or health goals?',
        'Could factors like fasting timing, hydration, or recent activity have affected any values?',
        'Do any of these measurements warrant a follow-up test or repeat lab panel later?',
        'Are there reference ranges specific to my age or health profile that I should keep in mind?',
      ]
    : [];

  return {
    is_valid_medical_report: isValid,
    validation_message: safeTrimString(
      record.validation_message,
      isValid
        ? 'Laboratory report processed successfully.'
        : 'This input does not appear to be a medical laboratory report. Please upload a clear lab report PDF or image, or enter test results manually.'
    ),
    report_date: safeTrimString(record.report_date, 'Unknown'),
    concise_summary: safeTrimString(
      record.concise_summary,
      isValid
        ? 'Your laboratory results have been organized below. Please review each value alongside its reference range and discuss any out-of-range measurements with a qualified healthcare professional.'
        : 'Unable to summarize because the uploaded input was not recognized as a valid laboratory report.'
    ),
    tests: normalizedTests,
    doctor_questions:
      normalizedQuestions.length > 0 ? normalizedQuestions.slice(0, 5) : fallbackQuestions,
    source_label: sourceLabel,
    language,
  };
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new GeminiServiceError('INVALID_INPUT', 'Could not read the selected file.'));
        return;
      }
      const commaIndex = result.indexOf(',');
      const base64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
      resolve(base64);
    };
    reader.onerror = () => {
      reject(new GeminiServiceError('INVALID_INPUT', 'Failed to read file bytes from disk.'));
    };
    reader.readAsDataURL(file);
  });
}

async function callAnalyzeEndpoint(payload: Record<string, unknown>): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch('/api/analyze-report', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new GeminiServiceError(
      'NETWORK_ERROR',
      'Unable to reach the ClarityLab analysis server. Please check your connection and try again.'
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new GeminiServiceError(
      'MODEL_ERROR',
      'Received an unexpected response format from the analysis service.'
    );
  }

  if (!response.ok) {
    const code = safeTrimString(data.code, 'MODEL_ERROR') as ReportAnalysisError['code'];
    const message = safeTrimString(
      data.message,
      'An error occurred while analyzing the laboratory report.'
    );
    throw new GeminiServiceError(code, message);
  }

  return data.report;
}

export function validateUploadFile(file: File): void {
  if (!(ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new GeminiServiceError(
      'UNSUPPORTED_FILE_TYPE',
      'Unsupported file type. Please upload a PDF, PNG, JPEG, or WebP laboratory report.'
    );
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new GeminiServiceError(
      'FILE_TOO_LARGE',
      'File is larger than 10 MB. Please upload a smaller scan or PDF.'
    );
  }
}

export async function analyzeReportFile(
  file: File,
  language: SupportedLanguage
): Promise<ParsedHealthReport> {
  validateUploadFile(file);
  const base64 = await readFileAsBase64(file);

  const rawReport = await callAnalyzeEndpoint({
    mode: 'file',
    language,
    fileData: {
      base64,
      mimeType: file.type,
      fileName: file.name,
    },
  });

  const normalized = validateAndNormalizeReport(rawReport, language, file.name);
  if (!normalized.is_valid_medical_report) {
    throw new GeminiServiceError('NOT_A_MEDICAL_REPORT', normalized.validation_message);
  }
  return normalized;
}

export async function analyzeManualLabEntries(
  entries: ManualLabRow[],
  language: SupportedLanguage,
  reportDate?: string
): Promise<ParsedHealthReport> {
  const validRows = entries.filter(
    (row) => row.test_name.trim().length > 0 && row.result.trim().length > 0
  );

  if (validRows.length === 0) {
    throw new GeminiServiceError(
      'INVALID_INPUT',
      'Please enter at least one lab test name and result value before analyzing.'
    );
  }

  const rawReport = await callAnalyzeEndpoint({
    mode: 'manual',
    language,
    manualEntries: validRows,
    reportDate: reportDate?.trim() || 'Unknown',
  });

  const normalized = validateAndNormalizeReport(rawReport, language, 'Manual Entry');
  if (!normalized.is_valid_medical_report) {
    throw new GeminiServiceError('NOT_A_MEDICAL_REPORT', normalized.validation_message);
  }
  return normalized;
}

export async function translateParsedReport(
  report: ParsedHealthReport,
  targetLanguage: SupportedLanguage
): Promise<ParsedHealthReport> {
  const rawReport = await callAnalyzeEndpoint({
    mode: 'translate',
    language: targetLanguage,
    existingReport: report,
  });

  return validateAndNormalizeReport(rawReport, targetLanguage, report.source_label);
}
