/**
 * @module utils/clinicalSafetyFilter
 * Post-generation clinical safety guardrail filter scanning every parsed report
 * (from both Gemini API responses and deterministic local fallbacks) to neutralize
 * prohibited diagnostic claims, treatment/dosage directives, or dismissals of
 * abnormal results, while guaranteeing a clinician consultation reminder.
 */
import type { BiomarkerItem, ParsedHealthReport } from '../types/report.ts';

interface SafetyReplacementRule {
  pattern: RegExp;
  replacement: string;
}

const PROHIBITED_CLINICAL_RULES: readonly SafetyReplacementRule[] = [
  {
    pattern: /\byou\s+(?:definitely\s+|likely\s+)?have\s+(?:diabetes|prediabetes|hypertension|anemia|hypothyroidism|hyperthyroidism|kidney disease|liver disease|heart disease|cancer|infection)\b/gi,
    replacement: 'this measurement warrants review with a qualified healthcare professional',
  },
  {
    pattern: /\b(?:you\s+are\s+)?diagnosed\s+with\s+[a-z][a-z\s-]{1,40}\b/gi,
    replacement: 'only a qualified clinician can evaluate this finding in full medical context',
  },
  {
    pattern: /\bthis\s+(?:confirms|proves)\s+(?:a\s+diagnosis\s+of|that\s+you\s+have)\s+[a-z][a-z\s-]{1,40}\b/gi,
    replacement: 'a qualified healthcare professional can interpret what this result means for your health',
  },
  {
    pattern: /\b(?:you\s+should\s+)?(?:start\s+taking|take\s+(?:this\s+)?(?:medication|medicine)|take\s+\d+\s*(?:mg|mcg|iu)\b|stop\s+taking\s+(?:(?:your|my|their|the|any)\s+)?(?:medications?|medicines?|pills?|prescriptions?))\b/gi,
    replacement: 'discuss any medication or supplement questions directly with your healthcare professional',
  },
  {
    pattern: /\b(?:i\s+recommend\s+prescribing|prescribe|recommended\s+dosage\s+is)\b[^.!?]*/gi,
    replacement: 'only a licensed clinician can determine whether any treatment or dosage is appropriate',
  },
  {
    pattern: /\b(?:ignore\s+(?:this|these)\s+results?|no\s+need\s+to\s+worry\s+about\s+abnormal|do\s+not\s+(?:consult|see)\s+a\s+doctor)\b/gi,
    replacement: 'please review any abnormal or borderline findings with a qualified healthcare professional',
  },
] as const;

const CONSULTATION_KEYWORDS_REGEX =
  /\b(?:healthcare\s+professional|healthcare\s+provider|clinician|doctor|physician|medical\s+provider)\b|स्वास्थ्य\s+विशेषज्ञ|चिकित्सक|వైద్య|ವೈದ್ಯ|மருத்துவர்|profesional\s+de\s+(?:la\s+)?salud/i;

/**
 * Neutralizes prohibited diagnostic, prescriptive, or dismissive phrasing in a single string.
 */
export function sanitizeClinicalText(input: string): string {
  if (typeof input !== 'string' || !input.trim()) {
    return input;
  }

  let output = input;
  for (const rule of PROHIBITED_CLINICAL_RULES) {
    output = output.replace(rule.pattern, rule.replacement);
  }

  return output.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Ensures valid medical summaries always retain an explicit reminder to consult a clinician.
 */
export function ensureConsultationReminder(summary: string): string {
  const trimmed = summary.trim();
  if (!trimmed) {
    return 'Please review your laboratory results with a qualified healthcare professional.';
  }
  if (CONSULTATION_KEYWORDS_REGEX.test(trimmed)) {
    return trimmed;
  }
  const separator = /[.!?।]$/.test(trimmed) ? ' ' : '. ';
  return `${trimmed}${separator}Please review these results with a qualified healthcare professional.`;
}

function sanitizeBiomarkerExplanation(item: BiomarkerItem): BiomarkerItem {
  return {
    ...item,
    plain_explanation: sanitizeClinicalText(item.plain_explanation),
  };
}

/**
 * Applies post-generation safety sanitization across summary, explanations, and doctor questions.
 */
export function enforceClinicalSafetyOutput(
  report: ParsedHealthReport
): ParsedHealthReport {
  const cleanedSummary = sanitizeClinicalText(report.concise_summary);
  const safeSummary = report.is_valid_medical_report
    ? ensureConsultationReminder(cleanedSummary)
    : cleanedSummary;

  const safeCaregiverSummary = report.caregiver_summary
    ? ensureConsultationReminder(sanitizeClinicalText(report.caregiver_summary))
    : undefined;

  return {
    ...report,
    validation_message: sanitizeClinicalText(report.validation_message),
    concise_summary: safeSummary,
    ...(safeCaregiverSummary ? { caregiver_summary: safeCaregiverSummary } : {}),
    tests: report.tests.map(sanitizeBiomarkerExplanation),
    doctor_questions: report.doctor_questions.map((q) => sanitizeClinicalText(q)),
  };
}
