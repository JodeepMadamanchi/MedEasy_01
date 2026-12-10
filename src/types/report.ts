export type BiomarkerStatus =
  | 'Within Range'
  | 'Above Range'
  | 'Below Range'
  | 'Borderline'
  | 'Unspecified';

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
  tests: BiomarkerItem[];
  doctor_questions: string[];
  source_label?: string;
  language?: SupportedLanguage;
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

export type SupportedLanguage =
  | 'English'
  | 'Hindi'
  | 'Telugu'
  | 'Kannada'
  | 'Spanish';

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
