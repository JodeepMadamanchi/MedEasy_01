/**
 * @module services/geminiService
 * Encapsulated Gemini report analysis client (gemini-3.5-flash-lite) featuring strict
 * runtime JSON normalization, post-generation clinical safety enforcement, dual env
 * detection, input sanitization, paste text parsing, and dynamic range fallbacks.
 */
import { lookupGlossaryEntry } from '../constants/medicalGlossary.ts';
import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
} from '../constants/safety.ts';
import {
  getSampleCurrentReport,
  getSamplePreviousReport,
  getSampleThyroidReport,
} from '../data/sampleReports.ts';
import type {
  AnalysisResult,
  AudienceMode,
  BiomarkerItem,
  BiomarkerStatus,
  ManualLabRow,
  ParsedHealthReport,
  ReportAnalysisError,
  SupportedLanguage,
} from '../types/report.ts';
import { enforceClinicalSafetyOutput } from '../utils/clinicalSafetyFilter.ts';
import {
  evaluateBiomarkerRange,
  extractNumericFromResult,
} from '../utils/rangeParser.ts';
import {
  extractBiomarkersFromText,
  extractReadableTextFromBuffer,
  extractReportDateFromText,
} from '../utils/rawTextParser.ts';
import {
  sanitizeFilename,
  sanitizeManualLabRow,
  sanitizeMultilineLabText,
  sanitizeTextInput,
} from '../utils/sanitizer.ts';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite' as const;
const API_REQUEST_TIMEOUT_MS = 25000;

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

/**
 * Safely resolves a configured Gemini API key across Vite browser and Node test runtimes.
 */
export function resolveConfiguredApiKey(): string | undefined {
  const viteEnvKey =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)
      : undefined;

  if (typeof viteEnvKey === 'string' && viteEnvKey.trim().length > 0) {
    return viteEnvKey.trim();
  }

  const nodeEnvKey =
    typeof process !== 'undefined' && process.env
      ? process.env.GEMINI_API_KEY
      : undefined;

  if (typeof nodeEnvKey === 'string' && nodeEnvKey.trim().length > 0) {
    return nodeEnvKey.trim();
  }

  return undefined;
}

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
  if (
    normalized === 'borderline' ||
    normalized === 'borderline high' ||
    normalized === 'borderline low'
  ) {
    return 'Borderline';
  }
  return 'Unspecified';
}

function normalizeNumericValue(rawNumeric: unknown, resultStr: string): number | null {
  if (typeof rawNumeric === 'number' && Number.isFinite(rawNumeric)) {
    return rawNumeric === 0 ? extractNumericFromResult(resultStr) : rawNumeric;
  }
  return extractNumericFromResult(resultStr);
}

function normalizeBiomarkerItem(rawItem: unknown): BiomarkerItem | null {
  if (typeof rawItem !== 'object' || rawItem === null) {
    return null;
  }
  const obj = rawItem as Record<string, unknown>;
  const testName = sanitizeTextInput(safeTrimString(obj.test_name), 120);
  const result = sanitizeTextInput(safeTrimString(obj.result, '—'), 60) || '—';

  if (!testName) {
    return null;
  }

  return {
    test_name: testName,
    result,
    numeric_value: normalizeNumericValue(obj.numeric_value, result),
    unit: sanitizeTextInput(safeTrimString(obj.unit, '—'), 32) || '—',
    reference_range:
      sanitizeTextInput(safeTrimString(obj.reference_range, 'Not specified'), 64) ||
      'Not specified',
    status: normalizeBiomarkerStatus(obj.status),
    plain_explanation: safeTrimString(
      obj.plain_explanation,
      'This biomarker was listed on your report. Ask your clinician how this value fits your personal health history.'
    ),
  };
}

function buildFallbackQuestionsForValidReport(tests: BiomarkerItem[]): string[] {
  const flaggedTests = tests.filter(
    (t) =>
      t.status === 'Above Range' ||
      t.status === 'Below Range' ||
      t.status === 'Borderline'
  );

  const questions: string[] = [];
  for (const flagged of flaggedTests.slice(0, 3)) {
    const unitPart = flagged.unit !== '—' ? ` ${flagged.unit}` : '';
    questions.push(
      `My ${flagged.test_name} (${flagged.result}${unitPart}) was ${flagged.status.toLowerCase()} relative to ${flagged.reference_range}—what clinical context should we consider?`
    );
  }

  const firstNames = tests
    .slice(0, 2)
    .map((t) => t.test_name)
    .join(' and ');

  if (questions.length === 0) {
    questions.push(
      `How do these ${firstNames || 'laboratory'} measurements fit into overall health and baseline trends?`
    );
  }

  questions.push(
    'Could factors like fasting timing, hydration, or recent daily habits have influenced any of these values?',
    'Do any of these measurements warrant a follow-up test or repeat lab panel in the coming months?',
    'Are there age- or profile-specific target ranges we should keep in mind at future visits?'
  );

  return questions.slice(0, 6);
}

function resolveDefaultMessages(isValid: boolean): {
  validation: string;
  summary: string;
} {
  if (isValid) {
    return {
      validation: 'Laboratory report processed successfully.',
      summary:
        'The laboratory results have been organized below. Please review each value alongside its reference range and discuss any out-of-range measurements with a qualified healthcare professional.',
    };
  }
  return {
    validation:
      'This input does not appear to be a medical laboratory report. Please upload a clear lab report PDF or image, paste structured lab text, or enter test results manually.',
    summary:
      'Unable to summarize because the uploaded input was not recognized as a valid laboratory report.',
  };
}

/**
 * Validates, normalizes, and runs post-generation clinical safety filtering on any report object.
 */
export function validateAndNormalizeReport(
  raw: unknown,
  language: SupportedLanguage = 'English',
  sourceLabel?: string,
  audienceMode: AudienceMode = 'patient'
): ParsedHealthReport {
  const record =
    typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const isValid = record.is_valid_medical_report === true;

  const normalizedTests = (Array.isArray(record.tests) ? record.tests : [])
    .map(normalizeBiomarkerItem)
    .filter((item): item is BiomarkerItem => item !== null);

  const normalizedQuestions = (
    Array.isArray(record.doctor_questions) ? record.doctor_questions : []
  )
    .map((q) => safeTrimString(q))
    .filter(Boolean);

  const defaults = resolveDefaultMessages(isValid);
  const questions =
    normalizedQuestions.length > 0
      ? normalizedQuestions.slice(0, 6)
      : isValid
        ? buildFallbackQuestionsForValidReport(normalizedTests)
        : [];

  const normalized: ParsedHealthReport = {
    is_valid_medical_report: isValid,
    validation_message: safeTrimString(record.validation_message, defaults.validation),
    report_date: safeTrimString(record.report_date, 'Unknown'),
    concise_summary: safeTrimString(record.concise_summary, defaults.summary),
    tests: normalizedTests,
    doctor_questions: questions,
    source_label: sourceLabel ? sanitizeFilename(sourceLabel) : undefined,
    language,
    audience_mode: audienceMode,
  };

  return enforceClinicalSafetyOutput(normalized);
}

function buildDeterministicExplanation(
  testName: string,
  result: string,
  unit: string,
  referenceRange: string,
  status: BiomarkerStatus
): string {
  const valueWithUnit = unit !== '—' ? `${result} ${unit}` : result;
  const glossary = lookupGlossaryEntry(testName);
  const glossaryPrefix = glossary ? `${glossary.plainDescription} ` : '';

  switch (status) {
    case 'Within Range':
      return `${glossaryPrefix}${testName} was measured at ${valueWithUnit}, which falls within the listed reference range (${referenceRange}). A clinician can confirm how this fits overall health history.`;
    case 'Above Range':
      return `${glossaryPrefix}${testName} was measured at ${valueWithUnit}, which is above the listed reference range (${referenceRange}). Please review this value with a qualified healthcare professional for proper clinical context.`;
    case 'Below Range':
      return `${glossaryPrefix}${testName} was measured at ${valueWithUnit}, which is below the listed reference range (${referenceRange}). Please discuss this measurement with a qualified healthcare professional.`;
    case 'Borderline':
      return `${glossaryPrefix}${testName} was measured at ${valueWithUnit}, sitting right near the boundary of the reference range (${referenceRange}). A qualified healthcare professional can advise whether follow-up testing is helpful.`;
    case 'Unspecified':
    default:
      return `${glossaryPrefix}${testName} was recorded as ${valueWithUnit}. Because no standard numeric reference range was specified, please ask a healthcare professional how to interpret this result.`;
  }
}

function evaluateRowToBiomarker(row: ManualLabRow): BiomarkerItem {
  const unit = row.unit || '—';
  const referenceRange = row.reference_range || 'Not specified';
  const numericValue = extractNumericFromResult(row.result);
  const evaluation = evaluateBiomarkerRange(numericValue, referenceRange);

  return {
    test_name: row.test_name,
    result: row.result,
    numeric_value: numericValue,
    unit,
    reference_range: referenceRange,
    status: evaluation.status,
    plain_explanation: buildDeterministicExplanation(
      row.test_name,
      row.result,
      unit,
      referenceRange,
      evaluation.status
    ),
  };
}

function buildSummaryForTests(
  tests: BiomarkerItem[],
  audienceMode: AudienceMode,
  introLabel: string
): string {
  const withinCount = tests.filter((t) => t.status === 'Within Range').length;
  const borderlineCount = tests.filter((t) => t.status === 'Borderline').length;
  const flaggedTests = tests.filter(
    (t) => t.status === 'Above Range' || t.status === 'Below Range'
  );
  const subjectPhrase =
    audienceMode === 'caregiver' ? "Reviewing your loved one's panel: " : '';
  const flaggedHint =
    flaggedTests.length > 0
      ? ` Notable out-of-range markers include ${flaggedTests
          .slice(0, 3)
          .map((t) => `${t.test_name} (${t.result}${t.unit !== '—' ? ` ${t.unit}` : ''})`)
          .join(', ')}.`
      : '';

  return `${subjectPhrase}${introLabel} (${tests.length} measurement${tests.length === 1 ? '' : 's'}): ${withinCount} within the provided reference range${borderlineCount > 0 ? `, ${borderlineCount} borderline` : ''}, and ${flaggedTests.length} outside range.${flaggedHint} Please discuss any out-of-range, borderline, or unspecified measurements with a qualified healthcare professional.`;
}

/**
 * Deterministically evaluates manual biomarker rows offline using rangeParser and medicalGlossary.
 */
export function buildDeterministicManualFallback(
  entries: ManualLabRow[],
  language: SupportedLanguage,
  reportDate?: string,
  audienceMode: AudienceMode = 'patient'
): ParsedHealthReport {
  const tests = entries.map(sanitizeManualLabRow).map(evaluateRowToBiomarker);

  return validateAndNormalizeReport(
    {
      is_valid_medical_report: true,
      validation_message: 'Manual laboratory values structured successfully.',
      report_date: sanitizeTextInput(reportDate ?? '', 32) || 'Unknown',
      concise_summary: buildSummaryForTests(
        tests,
        audienceMode,
        'Organized manually entered laboratory values'
      ),
      tests,
      doctor_questions: buildFallbackQuestionsForValidReport(tests),
    },
    language,
    'Manual Entry',
    audienceMode
  );
}

/**
 * Deterministically parses pasted multi-line lab text and rejects non-medical input offline.
 */
export function buildDeterministicPasteFallback(
  rawText: string,
  language: SupportedLanguage = 'English',
  audienceMode: AudienceMode = 'patient',
  reportDateOverride?: string
): ParsedHealthReport {
  const sanitized = sanitizeMultilineLabText(rawText);
  const overrideDate = sanitizeTextInput(reportDateOverride ?? '', 32);
  const detectedDate = overrideDate || extractReportDateFromText(sanitized);
  const tests = extractBiomarkersFromText(sanitized);

  if (tests.length === 0) {
    return validateAndNormalizeReport(
      {
        is_valid_medical_report: false,
        validation_message:
          'No structured laboratory biomarkers were detected in the pasted text. Please paste lines containing test names, values, and units (for example: "LDL Cholesterol: 138 mg/dL (Ref: < 100)") or switch to Manual Lab Entry.',
        report_date: detectedDate,
        concise_summary: '',
        tests: [],
        doctor_questions: [],
      },
      language,
      'Pasted Text',
      audienceMode
    );
  }

  return validateAndNormalizeReport(
    {
      is_valid_medical_report: true,
      validation_message: 'Pasted laboratory text parsed and verified successfully.',
      report_date: detectedDate,
      concise_summary: buildSummaryForTests(
        tests,
        audienceMode,
        'Parsed pasted laboratory results'
      ),
      tests,
      doctor_questions: buildFallbackQuestionsForValidReport(tests),
    },
    language,
    'Pasted Lab Text',
    audienceMode
  );
}

/**
 * Decodes TXT/CSV/JSON/PDF buffers offline and extracts biomarkers deterministically,
 * returning is_valid_medical_report: false when zero valid biomarkers are found.
 */
export function buildDeterministicFileFallback(
  buffer: ArrayBuffer,
  fileName: string,
  mimeType: string,
  language: SupportedLanguage = 'English',
  audienceMode: AudienceMode = 'patient'
): ParsedHealthReport {
  const safeName = sanitizeFilename(fileName);
  const extractedText = extractReadableTextFromBuffer(buffer, mimeType);
  const tests = extractBiomarkersFromText(extractedText);

  if (tests.length === 0) {
    return validateAndNormalizeReport(
      {
        is_valid_medical_report: false,
        validation_message: `No laboratory biomarkers could be extracted from "${safeName}". Please upload a clearer text-based lab report PDF/TXT/CSV file, paste your lab values, or enter them manually.`,
        report_date: 'Unknown',
        concise_summary: '',
        tests: [],
        doctor_questions: [],
      },
      language,
      safeName,
      audienceMode
    );
  }

  return validateAndNormalizeReport(
    {
      is_valid_medical_report: true,
      validation_message: `Extracted ${tests.length} laboratory biomarker${tests.length === 1 ? '' : 's'} from ${safeName}.`,
      report_date: extractReportDateFromText(extractedText),
      concise_summary: buildSummaryForTests(
        tests,
        audienceMode,
        `Extracted laboratory results from ${safeName}`
      ),
      tests,
      doctor_questions: buildFallbackQuestionsForValidReport(tests),
    },
    language,
    safeName,
    audienceMode
  );
}

async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new GeminiServiceError('INVALID_INPUT', 'Could not read the selected file.'));
      }
    };
    reader.onerror = () => {
      reject(new GeminiServiceError('INVALID_INPUT', 'Failed to read file bytes from disk.'));
    };
    reader.readAsArrayBuffer(file);
  });
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

async function callAnalyzeEndpoint(payload: Record<string, unknown>): Promise<unknown> {
  const envKeyHint = resolveConfiguredApiKey();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), API_REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch('/api/analyze-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        hasClientEnvKey: Boolean(envKeyHint),
        ...payload,
      }),
      signal: controller.signal,
    });
  } catch {
    throw new GeminiServiceError('NETWORK_ERROR', 'Unable to reach the MedEasy analysis server.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  let data: Record<string, unknown>;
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

function resolveEffectiveMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return file.type.trim();
  }
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  if (lowerName.endsWith('.txt')) return 'text/plain';
  if (lowerName.endsWith('.csv')) return 'text/csv';
  if (lowerName.endsWith('.json')) return 'application/json';
  return '';
}

/**
 * Validates uploaded MIME type and 10 MB maximum file size before encoding.
 */
export function validateUploadFile(file: File): void {
  const effectiveMime = resolveEffectiveMimeType(file);
  if (!(ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(effectiveMime)) {
    throw new GeminiServiceError(
      'UNSUPPORTED_FILE_TYPE',
      'Unsupported file type. Please upload a PDF, PNG, JPEG, WebP, TXT, CSV, or JSON laboratory report.'
    );
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new GeminiServiceError(
      'FILE_TOO_LARGE',
      'File is larger than 10 MB. Please upload a smaller scan or PDF.'
    );
  }
}

/**
 * Analyzes an uploaded PDF, image, or text/CSV/JSON report using Gemini with offline buffer extraction fallback.
 */
export async function analyzeReportFile(
  file: File,
  language: SupportedLanguage,
  audienceMode: AudienceMode = 'patient'
): Promise<ParsedHealthReport> {
  validateUploadFile(file);
  const safeName = sanitizeFilename(file.name);
  const effectiveMime = resolveEffectiveMimeType(file);
  const buffer = await readFileAsArrayBuffer(file);
  const base64 = arrayBufferToBase64(buffer);

  try {
    const rawReport = await callAnalyzeEndpoint({
      mode: 'file',
      language,
      audienceMode,
      fileData: { base64, mimeType: effectiveMime, fileName: safeName },
    });

    return validateAndNormalizeReport(rawReport, language, safeName, audienceMode);
  } catch {
    return buildDeterministicFileFallback(
      buffer,
      safeName,
      effectiveMime,
      language,
      audienceMode
    );
  }
}

/**
 * Analyzes pasted multi-line patient portal laboratory text with deterministic fallback.
 */
export async function analyzePastedLabText(
  rawText: string,
  language: SupportedLanguage,
  audienceMode: AudienceMode = 'patient',
  reportDate?: string
): Promise<ParsedHealthReport> {
  const sanitized = sanitizeMultilineLabText(rawText);
  if (!sanitized) {
    throw new GeminiServiceError(
      'INVALID_INPUT',
      'Please paste laboratory report text before clicking Analyze.'
    );
  }

  try {
    const rawReport = await callAnalyzeEndpoint({
      mode: 'paste',
      language,
      audienceMode,
      pastedText: sanitized,
      reportDate: sanitizeTextInput(reportDate ?? '', 32) || undefined,
    });

    const normalized = validateAndNormalizeReport(
      rawReport,
      language,
      'Pasted Lab Text',
      audienceMode
    );
    if (!normalized.is_valid_medical_report) {
      throw new GeminiServiceError('NOT_A_MEDICAL_REPORT', normalized.validation_message);
    }
    return normalized;
  } catch (error: unknown) {
    if (error instanceof GeminiServiceError && error.code === 'NOT_A_MEDICAL_REPORT') {
      throw error;
    }
    const deterministic = buildDeterministicPasteFallback(
      sanitized,
      language,
      audienceMode,
      reportDate
    );
    if (!deterministic.is_valid_medical_report) {
      throw new GeminiServiceError('NOT_A_MEDICAL_REPORT', deterministic.validation_message);
    }
    return deterministic;
  }
}

/**
 * Analyzes manually entered biomarker rows with deterministic fallback calculation.
 */
export async function analyzeManualLabEntries(
  entries: ManualLabRow[],
  language: SupportedLanguage,
  reportDate?: string,
  audienceMode: AudienceMode = 'patient'
): Promise<ParsedHealthReport> {
  const sanitizedRows = entries
    .map(sanitizeManualLabRow)
    .filter((row) => row.test_name.length > 0 && row.result.length > 0);

  if (sanitizedRows.length === 0) {
    throw new GeminiServiceError(
      'INVALID_INPUT',
      'Please enter at least one lab test name and result value before analyzing.'
    );
  }

  try {
    const rawReport = await callAnalyzeEndpoint({
      mode: 'manual',
      language,
      audienceMode,
      manualEntries: sanitizedRows,
      reportDate: sanitizeTextInput(reportDate ?? '', 32) || 'Unknown',
    });

    const normalized = validateAndNormalizeReport(
      rawReport,
      language,
      'Manual Entry',
      audienceMode
    );
    if (!normalized.is_valid_medical_report) {
      throw new GeminiServiceError('NOT_A_MEDICAL_REPORT', normalized.validation_message);
    }
    return normalized;
  } catch (error: unknown) {
    if (error instanceof GeminiServiceError && error.code === 'NOT_A_MEDICAL_REPORT') {
      throw error;
    }
    return buildDeterministicManualFallback(sanitizedRows, language, reportDate, audienceMode);
  }
}

/**
 * Translates an already verified health report into a target language and audience mode.
 */
export async function translateParsedReport(
  report: ParsedHealthReport,
  targetLanguage: SupportedLanguage,
  audienceMode: AudienceMode = 'patient'
): Promise<ParsedHealthReport> {
  try {
    const rawReport = await callAnalyzeEndpoint({
      mode: 'translate',
      language: targetLanguage,
      audienceMode,
      existingReport: report,
    });

    return validateAndNormalizeReport(rawReport, targetLanguage, report.source_label, audienceMode);
  } catch {
    if (report.source_label?.includes('Thyroid')) {
      return enforceClinicalSafetyOutput(getSampleThyroidReport(targetLanguage, audienceMode));
    }
    if (report.source_label?.includes('Baseline')) {
      return enforceClinicalSafetyOutput(getSamplePreviousReport(targetLanguage, audienceMode));
    }
    if (report.source_label?.startsWith('Sample:')) {
      return enforceClinicalSafetyOutput(getSampleCurrentReport(targetLanguage, audienceMode));
    }
    return enforceClinicalSafetyOutput({
      ...report,
      language: targetLanguage,
      audience_mode: audienceMode,
    });
  }
}

/**
 * Wraps any analysis task into a typed AnalysisResult discriminated union.
 */
export async function analyzeWithResult(
  task: () => Promise<ParsedHealthReport>
): Promise<AnalysisResult> {
  try {
    const report = await task();
    return { ok: true, report };
  } catch (error: unknown) {
    if (error instanceof GeminiServiceError) {
      return { ok: false, error: { code: error.code, message: error.message } };
    }
    return {
      ok: false,
      error: {
        code: 'MODEL_ERROR',
        message:
          error instanceof Error ? error.message : 'Unexpected error analyzing laboratory report.',
      },
    };
  }
}
