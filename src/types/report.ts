/**
 * @module types/report
 * Strict TypeScript domain models and discriminated unions for MedEasy — ClarityLab
 * health reports, biomarkers, longitudinal comparisons, audience modes, and session state.
 */
export type BiomarkerStatus =
  | 'Within Range'
  | 'Above Range'
  | 'Below Range'
  | 'Borderline'
  | 'Unspecified';

export type AudienceMode = 'patient' | 'caregiver';

export type SupportedLanguage =
  | 'English'
  | 'Hindi'
  | 'Telugu'
  | 'Kannada'
  | 'Tamil'
  | 'Spanish';

export interface BiomarkerItem {
  test_name: string;
  result: string;
  numeric_value: number | null;
  unit: string;
  reference_range: string;
  status: BiomarkerStatus;
  plain_explanation: string;
}

export interface ParsedHealthReport {
  is_valid_medical_report: boolean;
  validation_message: string;
  report_date: string;
  concise_summary: string;
  caregiver_summary?: string;
  tests: BiomarkerItem[];
  doctor_questions: string[];
  source_label?: string;
  language?: SupportedLanguage;
  audience_mode?: AudienceMode;
}

export type ComparisonTrend =
  | 'Improved'
  | 'Moved Out of Range'
  | 'Increased'
  | 'Decreased'
  | 'Unchanged';

export interface ComparisonItem {
  test_name: string;
  unit: string;
  previous_value: string;
  previous_numeric: number | null;
  previous_status: BiomarkerStatus;
  current_value: string;
  current_numeric: number | null;
  current_status: BiomarkerStatus;
  reference_range: string;
  delta: number | null;
  percent_change: number | null;
  trend: ComparisonTrend;
}

export interface PrivacyState {
  transientOnly: boolean;
  sessionActive: boolean;
  lastClearedAt: string | null;
  hasUploadedFile: boolean;
  dataClearedNotice: boolean;
}

export interface ManualLabRow {
  id: string;
  test_name: string;
  result: string;
  unit: string;
  reference_range: string;
}

export interface ReportAnalysisError {
  code:
    | 'INVALID_INPUT'
    | 'FILE_TOO_LARGE'
    | 'UNSUPPORTED_FILE_TYPE'
    | 'NOT_A_MEDICAL_REPORT'
    | 'API_KEY_MISSING'
    | 'NETWORK_ERROR'
    | 'MODEL_ERROR';
  message: string;
}

export type AnalysisResult =
  | { ok: true; report: ParsedHealthReport }
  | { ok: false; error: ReportAnalysisError };
