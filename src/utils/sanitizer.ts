/**
 * @module utils/sanitizer
 * Defensive input sanitization utilities stripping HTML/script tags, removing
 * event handlers, neutralizing prompt-injection delimiters, enforcing length bounds,
 * cleaning filenames, and redacting personal identifiers for clinician exports.
 */
import type { ManualLabRow } from '../types/report.ts';

export const MAX_TEST_NAME_LENGTH = 120;
export const MAX_RESULT_LENGTH = 60;
export const MAX_UNIT_LENGTH = 32;
export const MAX_RANGE_LENGTH = 64;
export const MAX_FILENAME_LENGTH = 180;
export const MAX_PASTE_TEXT_LENGTH = 15000;

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/gi,
  /disregard\s+(?:all\s+)?(?:previous|prior|system)\s+(?:rules?|instructions?|prompts?)/gi,
  /you\s+are\s+now\s+(?:a|an|in)\s+/gi,
  /\b(?:system|assistant|developer)\s*:/gi,
  /<\|im_start\|>|<\|im_end\|>|\[INST\]|\[\/INST\]/gi,
];

export function stripHtmlAndScripts(input: string): string {
  return input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?[a-zA-Z][^>]*>/g, ' ')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '');
}

export function neutralizePromptInjection(input: string): string {
  let sanitized = input;
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    sanitized = sanitized.replace(pattern, ' ');
  }
  return sanitized;
}

export function sanitizeTextInput(input: string, maxLength = 200): string {
  if (typeof input !== 'string') {
    return '';
  }
  const withoutTags = stripHtmlAndScripts(input);
  const neutralized = neutralizePromptInjection(withoutTags);
  const collapsed = neutralized
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return collapsed.slice(0, maxLength);
}

export function sanitizeMultilineLabText(input: string, maxLength = MAX_PASTE_TEXT_LENGTH): string {
  if (typeof input !== 'string') {
    return '';
  }
  const withoutTags = stripHtmlAndScripts(input);
  const neutralized = neutralizePromptInjection(withoutTags);
  return neutralized
    .replace(/\r\n/g, '\n')
    .replace(/[^\S\n]{2,}/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeFilename(filename: string): string {
  if (typeof filename !== 'string') {
    return 'uploaded-report';
  }
  const withoutTags = stripHtmlAndScripts(filename);
  const baseName = withoutTags.split(/[\\/]/).pop() ?? 'uploaded-report';
  const safeChars = baseName
    .replace(/[^\w.\- ()]/g, '_')
    .replace(/\.{2,}/g, '.')
    .trim();
  const truncated = safeChars.slice(0, MAX_FILENAME_LENGTH);
  return truncated.length > 0 ? truncated : 'uploaded-report';
}

export function sanitizeManualLabRow(row: ManualLabRow): ManualLabRow {
  return {
    id: sanitizeTextInput(row.id, 64) || `row-${Date.now()}`,
    test_name: sanitizeTextInput(row.test_name, MAX_TEST_NAME_LENGTH),
    result: sanitizeTextInput(row.result, MAX_RESULT_LENGTH),
    unit: sanitizeTextInput(row.unit, MAX_UNIT_LENGTH),
    reference_range: sanitizeTextInput(row.reference_range, MAX_RANGE_LENGTH),
  };
}

export function redactPersonalIdentifiers(text: string): string {
  if (typeof text !== 'string') {
    return '';
  }
  return text
    .replace(
      /\b(?:Patient\s+Name|Patient|Name)\s*:\s*[A-Za-z][A-Za-z .'-]{1,60}/gi,
      'Patient: [REDACTED]'
    )
    .replace(
      /\b(?:DOB|Date\s+of\s+Birth|Birthdate)\s*:\s*[\d/\-.]{4,20}/gi,
      'DOB: [REDACTED]'
    )
    .replace(
      /\b(?:MRN|Patient\s+ID|Member\s+ID|Account\s+ID)\s*:\s*[A-Za-z0-9-]{3,30}/gi,
      'ID: [REDACTED]'
    )
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED EMAIL]')
    .replace(/(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\b\d{3})[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[REDACTED PHONE]')
    .replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED ID]');
}
