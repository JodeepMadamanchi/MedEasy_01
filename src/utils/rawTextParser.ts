/**
 * @module utils/rawTextParser
 * Pure, zero-dependency TypeScript extractor that decodes TXT/CSV/JSON buffers
 * and PDF byte streams (BT...ET text operators & parenthesized literal strings),
 * parses unstructured clinical laboratory rows, classifies statuses via rangeParser,
 * and attaches plain-language definitions from medicalGlossary.
 */
import {
  classifyBiomarkerPanel,
  lookupGlossaryEntry,
} from '../constants/medicalGlossary.ts';
import type { BiomarkerItem, BiomarkerStatus } from '../types/report.ts';
import {
  evaluateBiomarkerRange,
  extractNumericFromResult,
  parseReferenceRange,
} from './rangeParser.ts';
import {
  sanitizeMultilineLabText,
  sanitizeTextInput,
} from './sanitizer.ts';

const CLINICAL_UNITS_PATTERN =
  '(?:mg\\/dL|mmol\\/L|g\\/dL|g\\/L|mg\\/L|mIU\\/L|uIU\\/mL|IU\\/L|U\\/L|ng\\/mL|ng\\/dL|pg\\/mL|K\\/uL|M\\/uL|x\\s*10\\^\\d+\\/uL|10\\^\\d+\\/uL|cells\\/uL|mm\\/hr|%|fL|pg|mEq\\/L|mL\\/min|umol\\/L)';

const KNOWN_UNIT_TEST_REGEX = new RegExp(`^(?:${CLINICAL_UNITS_PATTERN})$`, 'i');

const NON_BIOMARKER_PREFIX_REGEX =
  /^(?:patient|dob|date\s+of\s+birth|report\s*date|collection\s*date|date\b|test\s+name|lab\s+report|reference\s+range|specimen|physician|ordered\s+by|account|mrn|phone|address|page\s+\d+|total|subtotal|tax|invoice|receipt|thank\s+you)/i;

const CURRENCY_OR_NOISE_REGEX = /[$€£₹]/;

const PDF_SYNTAX_TOKEN_REGEX =
  /^(?:%PDF-|xref|trailer|startxref|obj|endobj|stream|endstream|<<|>>|\/(?:Type|Font|Filter|Length|Pages|Page|Catalog|Resources|Contents|MediaBox|Parent|Subtype|BaseFont|Encoding)\b)/i;

interface RawExtractedCandidate {
  testName: string;
  result: string;
  unit: string;
  referenceRange: string;
}

function cleanCandidate(raw: RawExtractedCandidate): RawExtractedCandidate {
  return {
    testName: sanitizeTextInput(raw.testName, 120),
    result: sanitizeTextInput(raw.result, 60),
    unit: sanitizeTextInput(raw.unit, 32),
    referenceRange: sanitizeTextInput(raw.referenceRange, 64),
  };
}

function isNoiseCandidate(candidate: RawExtractedCandidate): boolean {
  const missingCore = !candidate.testName || !candidate.result;
  const missingLetters = !/[a-zA-Z]/.test(candidate.testName);
  const hasBadPrefix = NON_BIOMARKER_PREFIX_REGEX.test(candidate.testName);
  const hasCurrency =
    CURRENCY_OR_NOISE_REGEX.test(candidate.testName) ||
    CURRENCY_OR_NOISE_REGEX.test(candidate.result);
  return missingCore || missingLetters || hasBadPrefix || hasCurrency;
}

function hasClinicalValiditySignal(candidate: RawExtractedCandidate): boolean {
  if (isNoiseCandidate(candidate)) {
    return false;
  }

  const hasClinicalUnit = Boolean(candidate.unit) && KNOWN_UNIT_TEST_REGEX.test(candidate.unit);
  const hasValidRange =
    Boolean(candidate.referenceRange) &&
    parseReferenceRange(candidate.referenceRange).kind !== 'unparseable';
  const glossaryEntry = lookupGlossaryEntry(candidate.testName);
  const hasGlossaryBiomarker = glossaryEntry?.category === 'Biomarker';
  const hasPanelMatch = classifyBiomarkerPanel(candidate.testName) !== 'General Biomarkers';
  const hasQualitativeSignal =
    /^(?:Negative|Positive|Reactive|Non-Reactive|Trace)$/i.test(candidate.result) ||
    /^(?:Negative|Non-Reactive|Normal)$/i.test(candidate.referenceRange);

  return (
    hasClinicalUnit ||
    hasValidRange ||
    hasGlossaryBiomarker ||
    hasPanelMatch ||
    hasQualitativeSignal
  );
}

function parsePipeOrCsvLine(trimmed: string): RawExtractedCandidate | null {
  if (trimmed.includes('|')) {
    const parts = trimmed.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return cleanCandidate({
        testName: parts[0],
        result: parts[1],
        unit: parts[2] ?? '',
        referenceRange: parts[3] ?? '',
      });
    }
  }

  const csvParts = trimmed.split(',').map((p) => p.trim());
  if (csvParts.length >= 3 && csvParts.length <= 5 && /^[a-zA-Z]/.test(csvParts[0])) {
    const secondIsResult =
      /^[<>≤≥]?\s*-?\d+(?:\.\d+)?(?:\s*[x×*]\s*10\^\d+)?$/i.test(csvParts[1]) ||
      /^(?:Negative|Positive|Reactive|Non-Reactive|Trace)$/i.test(csvParts[1]);
    if (secondIsResult) {
      return cleanCandidate({
        testName: csvParts[0],
        result: csvParts[1],
        unit: csvParts[2] ?? '',
        referenceRange: csvParts[3] ?? '',
      });
    }
  }

  return null;
}

function parseDelimitedOrSpacedLine(trimmed: string): RawExtractedCandidate | null {
  const resultToken =
    '(?:[<>≤≥]?\\s*-?\\d+(?:[.,]\\d+)?(?:\\s*[x×*]\\s*10\\^\\d+)?|Negative|Positive|Reactive|Non-Reactive|Trace)';
  const refGroup =
    '(?:\\s*[\\(\\[]\\s*(?:Ref(?:erence)?\\s*:?\\s*)?([^\\)\\]]+)\\s*[\\)\\]]|\\s+((?:[<>≤≥]?\\s*-?\\d+(?:[.,]\\d+)?(?:\\s*(?:-|–|—|to)\\s*-?\\d+(?:[.,]\\d+)?)?)|Up to\\s+\\d+(?:[.,]\\d+)?))?';

  const colonRegex = new RegExp(
    `^([A-Za-z0-9 ()/%+-]{2,60}?)\\s*[:-]\\s*(${resultToken})(?:\\s*(${CLINICAL_UNITS_PATTERN}))?${refGroup}\\s*$`,
    'i'
  );
  const colonMatch = trimmed.match(colonRegex);
  if (colonMatch) {
    return cleanCandidate({
      testName: colonMatch[1],
      result: colonMatch[2],
      unit: colonMatch[3] ?? '',
      referenceRange: colonMatch[4] ?? colonMatch[5] ?? '',
    });
  }

  const tabularRegex = new RegExp(
    `^([A-Za-z][A-Za-z0-9 ()/%+-]{1,55}?)\\s+(${resultToken})\\s+(${CLINICAL_UNITS_PATTERN})${refGroup}\\s*$`,
    'i'
  );
  const tabularMatch = trimmed.match(tabularRegex);
  if (tabularMatch) {
    return cleanCandidate({
      testName: tabularMatch[1],
      result: tabularMatch[2],
      unit: tabularMatch[3],
      referenceRange: tabularMatch[4] ?? tabularMatch[5] ?? '',
    });
  }

  return null;
}

function buildBiomarkerExplanation(
  testName: string,
  result: string,
  unit: string,
  referenceRange: string,
  status: BiomarkerStatus
): string {
  const valueLabel = unit !== '—' ? `${result} ${unit}` : result;
  const glossary = lookupGlossaryEntry(testName);
  const glossaryPrefix = glossary ? `${glossary.plainDescription} ` : '';

  switch (status) {
    case 'Within Range':
      return `${glossaryPrefix}${testName} was measured at ${valueLabel}, which falls within the listed reference range (${referenceRange}). A clinician can confirm how this fits overall health history.`;
    case 'Above Range':
      return `${glossaryPrefix}${testName} was measured at ${valueLabel}, which is above the listed reference range (${referenceRange}). Please review this value with a qualified healthcare professional for clinical context.`;
    case 'Below Range':
      return `${glossaryPrefix}${testName} was measured at ${valueLabel}, which is below the listed reference range (${referenceRange}). Please discuss this measurement with a qualified healthcare professional.`;
    case 'Borderline':
      return `${glossaryPrefix}${testName} was measured at ${valueLabel}, sitting near the boundary of the reference range (${referenceRange}). A qualified healthcare professional can advise whether follow-up testing is helpful.`;
    case 'Unspecified':
    default:
      return `${glossaryPrefix}${testName} was recorded as ${valueLabel}. Because no numeric reference range was specified, please ask a healthcare professional how to interpret this result.`;
  }
}

function toBiomarkerItem(candidate: RawExtractedCandidate): BiomarkerItem {
  const unit = candidate.unit || '—';
  const referenceRange = candidate.referenceRange || 'Not specified';
  const numericValue = extractNumericFromResult(candidate.result);
  const evaluation = evaluateBiomarkerRange(numericValue, referenceRange);

  return {
    test_name: candidate.testName,
    result: candidate.result,
    numeric_value: numericValue,
    unit,
    reference_range: referenceRange,
    status: evaluation.status,
    plain_explanation: buildBiomarkerExplanation(
      candidate.testName,
      candidate.result,
      unit,
      referenceRange,
      evaluation.status
    ),
  };
}

/**
 * Extracts structured BiomarkerItem records from unstructured lab text, tabular lines,
 * colon-delimited rows, pipe/CSV rows, or bracketed/parenthesized reference ranges.
 */
export function extractBiomarkersFromText(rawText: string): BiomarkerItem[] {
  const sanitized = sanitizeMultilineLabText(rawText);
  if (!sanitized) {
    return [];
  }

  const results: BiomarkerItem[] = [];
  const seenKeys = new Set<string>();

  for (const rawLine of sanitized.split('\n')) {
    const trimmed = rawLine.trim();
    if (trimmed.length < 4) {
      continue;
    }

    const candidate =
      parsePipeOrCsvLine(trimmed) ?? parseDelimitedOrSpacedLine(trimmed);
    if (!candidate || !hasClinicalValiditySignal(candidate)) {
      continue;
    }

    const dedupeKey = `${candidate.testName.toLowerCase()}::${candidate.result.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);
    results.push(toBiomarkerItem(candidate));
  }

  return results;
}

/**
 * Extracts an ISO YYYY-MM-DD report date from raw laboratory text if present.
 */
export function extractReportDateFromText(rawText: string): string {
  const match = rawText.match(
    /(?:Report\s*Date|Collection\s*Date|Specimen\s*Date|Date)\s*[:-]?\s*(\d{4}-\d{2}-\d{2})/i
  );
  return match ? match[1] : 'Unknown';
}

function unescapePdfLiteral(literal: string): string {
  return literal
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

interface PdfLiteralScanResult {
  rawInner: string;
  nextIndex: number;
}

function readBalancedPdfLiteral(
  source: string,
  openParenIndex: number
): PdfLiteralScanResult | null {
  if (source[openParenIndex] !== '(') {
    return null;
  }

  let depth = 1;
  let i = openParenIndex + 1;
  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '(') {
      depth += 1;
    } else if (ch === ')') {
      depth -= 1;
      if (depth === 0) {
        return {
          rawInner: source.slice(openParenIndex + 1, i),
          nextIndex: i + 1,
        };
      }
    }
    i += 1;
  }

  return null;
}

function skipWhitespace(source: string, index: number): number {
  let i = index;
  while (i < source.length && /\s/.test(source[i])) {
    i += 1;
  }
  return i;
}

function readPdfArrayOperator(
  segment: string,
  bracketIndex: number
): { text: string; nextIndex: number } | null {
  const innerChunks: string[] = [];
  let j = bracketIndex + 1;
  while (j < segment.length && segment[j] !== ']') {
    const lit = segment[j] === '(' ? readBalancedPdfLiteral(segment, j) : null;
    if (lit) {
      innerChunks.push(unescapePdfLiteral(lit.rawInner));
      j = lit.nextIndex;
    } else {
      j += 1;
    }
  }
  if (segment[j] !== ']') {
    return null;
  }
  const afterBracket = skipWhitespace(segment, j + 1);
  if (segment.slice(afterBracket, afterBracket + 2) !== 'TJ') {
    return null;
  }
  return { text: innerChunks.join('').trim(), nextIndex: afterBracket + 2 };
}

function readPdfSingleOperator(
  segment: string,
  parenIndex: number
): { decoded: string; isExplicitOp: boolean; nextIndex: number } | null {
  const lit = readBalancedPdfLiteral(segment, parenIndex);
  if (!lit) {
    return null;
  }
  const decoded = unescapePdfLiteral(lit.rawInner).trim();
  const afterLit = skipWhitespace(segment, lit.nextIndex);
  const twoCharOp = segment.slice(afterLit, afterLit + 2);
  const oneCharOp = segment[afterLit];

  if (twoCharOp === 'Tj' || oneCharOp === "'" || oneCharOp === '"') {
    return {
      decoded,
      isExplicitOp: true,
      nextIndex: afterLit + (twoCharOp === 'Tj' ? 2 : 1),
    };
  }
  return { decoded, isExplicitOp: false, nextIndex: lit.nextIndex };
}

function extractPdfStringsFromSegment(segment: string): string[] {
  const lines: string[] = [];
  const bareLiterals: string[] = [];
  let i = 0;

  while (i < segment.length) {
    if (segment[i] === '[') {
      const arrayOp = readPdfArrayOperator(segment, i);
      if (arrayOp) {
        if (arrayOp.text) lines.push(arrayOp.text);
        i = arrayOp.nextIndex;
        continue;
      }
    } else if (segment[i] === '(') {
      const singleOp = readPdfSingleOperator(segment, i);
      if (singleOp) {
        if (singleOp.decoded) {
          bareLiterals.push(singleOp.decoded);
          if (singleOp.isExplicitOp) lines.push(singleOp.decoded);
        }
        i = singleOp.nextIndex;
        continue;
      }
    }
    i += 1;
  }

  return lines.length > 0 ? lines : bareLiterals;
}

function extractPdfReadableText(buffer: ArrayBuffer): string {
  const rawBinary = new TextDecoder('latin1').decode(new Uint8Array(buffer));
  const collected: string[] = [];

  const btEtRegex = /\bBT\b([\s\S]*?)\bET\b/g;
  let blockMatch: RegExpExecArray | null = btEtRegex.exec(rawBinary);
  while (blockMatch !== null) {
    collected.push(...extractPdfStringsFromSegment(blockMatch[1]));
    blockMatch = btEtRegex.exec(rawBinary);
  }

  if (collected.length > 0) {
    return collected.join('\n');
  }

  const fallbackRuns = rawBinary.match(/[\x20-\x7E]{4,}/g) ?? [];
  const filteredRuns = fallbackRuns
    .map((s) => s.trim())
    .filter((s) => s.length >= 4 && !PDF_SYNTAX_TOKEN_REGEX.test(s));

  return filteredRuns.join('\n');
}

function flattenJsonToLabLines(decoded: string): string {
  try {
    const parsed = JSON.parse(decoded) as unknown;
    const rows: unknown[] = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { tests?: unknown }).tests)
        ? ((parsed as { tests: unknown[] }).tests)
        : [];

    if (rows.length > 0) {
      return rows
        .map((item) => {
          if (typeof item !== 'object' || item === null) {
            return '';
          }
          const rec = item as Record<string, unknown>;
          const name = String(rec.test_name ?? rec.name ?? '').trim();
          const result = String(rec.result ?? rec.value ?? '').trim();
          const unit = String(rec.unit ?? '').trim();
          const range = String(rec.reference_range ?? rec.range ?? '').trim();
          if (!name || !result) {
            return '';
          }
          return `${name} | ${result} | ${unit} | ${range}`;
        })
        .filter(Boolean)
        .join('\n');
    }
    return decoded;
  } catch {
    return decoded;
  }
}

/**
 * Decodes TXT/CSV/JSON buffers via TextDecoder and extracts readable ASCII/UTF-8 text
 * from PDF byte streams (BT...ET text operators and parenthesized strings) without WASM.
 */
export function extractReadableTextFromBuffer(
  buffer: ArrayBuffer,
  mimeType: string
): string {
  if (!buffer || typeof buffer.byteLength !== 'number' || buffer.byteLength === 0) {
    return '';
  }

  const lowerMime = mimeType.toLowerCase();
  if (lowerMime.startsWith('image/')) {
    return '';
  }

  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(
    new Uint8Array(buffer)
  );

  if (lowerMime.includes('pdf') || utf8Text.startsWith('%PDF-')) {
    return extractPdfReadableText(buffer);
  }

  if (lowerMime.includes('json')) {
    return flattenJsonToLabLines(utf8Text);
  }

  if (
    lowerMime.includes('text/') ||
    lowerMime.includes('csv') ||
    /[\t\n\r -~]/.test(utf8Text)
  ) {
    return utf8Text;
  }

  return '';
}
