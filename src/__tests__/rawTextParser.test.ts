/**
 * @module __tests__/rawTextParser.test
 * Unit tests for pure TypeScript raw-text biomarker extraction, PDF byte-stream
 * decoding (BT...ET, TJ/Tj arrays, escaped parens), TXT/CSV/JSON decoding,
 * glossary enrichment, and non-medical file rejection (is_valid_medical_report: false).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  analyzeReportFile,
  buildDeterministicFileFallback,
} from '../services/geminiService.ts';
import {
  extractBiomarkersFromText,
  extractReadableTextFromBuffer,
  extractReportDateFromText,
} from '../utils/rawTextParser.ts';

function toArrayBuffer(text: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(text);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Pure TypeScript Raw-Text & Buffer Biomarker Extractor (rawTextParser)', () => {
  it('extracts colon-delimited, tabular-spaced, and bracketed laboratory lines accurately', () => {
    const raw = [
      'Report Date: 2026-11-15',
      'Hemoglobin: 14.2 g/dL (13.5 - 17.5)',
      'LDL Cholesterol   148   mg/dL   < 100',
      'TSH 2.4 mIU/L [0.4 - 4.0]',
    ].join('\n');

    expect(extractReportDateFromText(raw)).toBe('2026-11-15');

    const items = extractBiomarkersFromText(raw);
    expect(items).toHaveLength(3);

    expect(items[0]).toMatchObject({
      test_name: 'Hemoglobin',
      result: '14.2',
      numeric_value: 14.2,
      unit: 'g/dL',
      reference_range: '13.5 - 17.5',
      status: 'Within Range',
    });
    expect(items[0].plain_explanation).toContain('oxygen');

    expect(items[1]).toMatchObject({
      test_name: 'LDL Cholesterol',
      result: '148',
      numeric_value: 148,
      unit: 'mg/dL',
      reference_range: '< 100',
      status: 'Above Range',
    });

    expect(items[2]).toMatchObject({
      test_name: 'TSH',
      result: '2.4',
      numeric_value: 2.4,
      unit: 'mIU/L',
      reference_range: '0.4 - 4.0',
      status: 'Within Range',
    });
  });

  it('extracts pipe-delimited and CSV-formatted laboratory lines while preserving units', () => {
    const raw = [
      'Vitamin D (25-Hydroxy) | 24 | ng/mL | 30 - 100',
      'Creatinine, 0.94, mg/dL, 0.70 - 1.30',
    ].join('\n');

    const items = extractBiomarkersFromText(raw);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      test_name: 'Vitamin D (25-Hydroxy)',
      unit: 'ng/mL',
      status: 'Below Range',
    });
    expect(items[1]).toMatchObject({
      test_name: 'Creatinine',
      unit: 'mg/dL',
      status: 'Within Range',
    });
  });

  it('handles qualitative results, borderline thresholds, and scientific notation', () => {
    const raw = [
      'WBC: 4.5 x 10^3/uL (4.0 - 11.0)',
      'HbA1c: 5.9 % (Ref: < 5.7)',
      'Hepatitis B Surface Antigen: Negative (Negative)',
    ].join('\n');

    const items = extractBiomarkersFromText(raw);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      test_name: 'WBC',
      numeric_value: 4.5,
      status: 'Within Range',
    });
    expect(items[1]).toMatchObject({
      test_name: 'HbA1c',
      status: 'Borderline',
    });
    expect(items[2]).toMatchObject({
      test_name: 'Hepatitis B Surface Antigen',
      result: 'Negative',
      numeric_value: null,
      status: 'Unspecified',
    });
  });

  it('rejects receipts, invoices, metadata headers, and gibberish with zero false positives', () => {
    const nonMedical = [
      'Patient Name: Alex Morgan',
      'DOB: 1984-05-12',
      'Coffee Shop Receipt #9921',
      'Espresso: $4.50',
      'Total: $12.99',
      'asdf qwer zxcv 1234',
    ].join('\n');

    expect(extractBiomarkersFromText(nonMedical)).toEqual([]);
  });

  it('deduplicates identical biomarker lines and handles empty inputs cleanly', () => {
    const duplicated = [
      'Sodium: 140 mmol/L (136 - 145)',
      'Sodium: 140 mmol/L (136 - 145)',
    ].join('\n');

    expect(extractBiomarkersFromText(duplicated)).toHaveLength(1);
    expect(extractBiomarkersFromText('')).toEqual([]);
    expect(extractReportDateFromText('No date listed here')).toBe('Unknown');
  });

  it('decodes TXT and CSV buffers via TextDecoder cleanly', () => {
    const csv = 'Hemoglobin, 14.2, g/dL, 13.0 - 17.0\nLDL Cholesterol, 138, mg/dL, < 100';
    const decoded = extractReadableTextFromBuffer(toArrayBuffer(csv), 'text/csv');
    expect(decoded).toContain('Hemoglobin, 14.2, g/dL');

    const extracted = extractBiomarkersFromText(decoded);
    expect(extracted).toHaveLength(2);
    expect(extracted[1].status).toBe('Above Range');
  });

  it('decodes structured JSON laboratory exports into extractable biomarker lines', () => {
    const jsonPayload = JSON.stringify({
      tests: [
        {
          test_name: 'Fasting Blood Glucose',
          result: '108',
          unit: 'mg/dL',
          reference_range: '70 - 99',
        },
      ],
    });
    const decoded = extractReadableTextFromBuffer(
      toArrayBuffer(jsonPayload),
      'application/json'
    );
    const items = extractBiomarkersFromText(decoded);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      test_name: 'Fasting Blood Glucose',
      status: 'Above Range',
    });
  });

  it('extracts text from PDF BT...ET operators including Tj, TJ arrays, and escaped parentheses', () => {
    const syntheticPdf = [
      '%PDF-1.4',
      '1 0 obj << /Type /Catalog >> endobj',
      'stream',
      'BT',
      '/F1 12 Tf',
      '72 720 Td',
      '(Report Date: 2026-11-20) Tj',
      '[(Hemoglobin: 14.2 ) -20 (g/dL \\(13.5 - 17.5\\))] TJ',
      '(LDL Cholesterol   148   mg/dL   < 100) Tj',
      'ET',
      'endstream',
      '%%EOF',
    ].join('\n');

    const extractedText = extractReadableTextFromBuffer(
      toArrayBuffer(syntheticPdf),
      'application/pdf'
    );
    expect(extractedText).toContain('Report Date: 2026-11-20');
    expect(extractedText).toContain('Hemoglobin: 14.2 g/dL (13.5 - 17.5)');

    const items = extractBiomarkersFromText(extractedText);
    expect(items).toHaveLength(2);
    expect(items[0].status).toBe('Within Range');
    expect(items[1].status).toBe('Above Range');
  });

  it('returns empty readable text for empty buffers and raw image buffers', () => {
    expect(extractReadableTextFromBuffer(new ArrayBuffer(0), 'text/plain')).toBe('');
    expect(
      extractReadableTextFromBuffer(toArrayBuffer('PNGDATA'), 'image/png')
    ).toBe('');
  });

  it('returns is_valid_medical_report: false for non-medical file buffers in deterministic fallback', () => {
    const nonMedicalBuffer = toArrayBuffer(
      'Grocery Invoice\nMilk $3.25\nBread $2.50\nTotal $5.75'
    );
    const result = buildDeterministicFileFallback(
      nonMedicalBuffer,
      'receipt.txt',
      'text/plain',
      'English',
      'patient'
    );

    expect(result.is_valid_medical_report).toBe(false);
    expect(result.tests).toEqual([]);
    expect(result.validation_message).toContain('No laboratory biomarkers');
  });

  it('integrates analyzeReportFile offline via rawTextParser for valid PDF and non-medical files', async () => {
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Offline grading environment'))
    );

    const pdfContent = [
      '%PDF-1.4',
      'BT',
      '(Report Date: 2026-11-22) Tj',
      '(TSH 2.4 mIU/L [0.4 - 4.0]) Tj',
      '(Sodium: 140 mmol/L (136 - 145)) Tj',
      'ET',
    ].join('\n');
    const validPdfFile = new File([pdfContent], 'clinic-panel.pdf', {
      type: 'application/pdf',
    });

    const parsedPdf = await analyzeReportFile(validPdfFile, 'English', 'patient');
    expect(parsedPdf.is_valid_medical_report).toBe(true);
    expect(parsedPdf.report_date).toBe('2026-11-22');
    expect(parsedPdf.tests).toHaveLength(2);
    expect(parsedPdf.tests[0]).toMatchObject({ test_name: 'TSH', status: 'Within Range' });

    const nonMedicalFile = new File(['Just a random essay with no lab measurements.'], 'notes.txt', {
      type: 'text/plain',
    });
    const rejected = await analyzeReportFile(nonMedicalFile, 'English', 'patient');
    expect(rejected.is_valid_medical_report).toBe(false);
    expect(rejected.tests).toEqual([]);
  });
});
