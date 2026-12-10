import 'dotenv/config';
import express, { type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  CLINICAL_SYSTEM_PROMPT,
  MAX_UPLOAD_SIZE_BYTES,
  SUPPORTED_LANGUAGES,
} from './src/constants/safety.ts';
import type {
  AudienceMode,
  ManualLabRow,
  ParsedHealthReport,
  SupportedLanguage,
} from './src/types/report.ts';
import {
  sanitizeManualLabRow,
  sanitizeMultilineLabText,
  sanitizeTextInput,
} from './src/utils/sanitizer.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const REPORT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    is_valid_medical_report: {
      type: Type.BOOLEAN,
      description:
        'True if the input contains legitimate laboratory or clinical biomarker results; false for non-medical documents, photos, receipts, or gibberish.',
    },
    validation_message: {
      type: Type.STRING,
      description:
        'Brief confirmation message or polite explanation asking for a valid laboratory report when is_valid_medical_report is false.',
    },
    report_date: {
      type: Type.STRING,
      description: 'Report or specimen collection date in YYYY-MM-DD format, or "Unknown".',
    },
    concise_summary: {
      type: Type.STRING,
      description:
        '3-4 sentence plain-language summary in the requested target language and audience mode, neutral and educational.',
    },
    tests: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          test_name: { type: Type.STRING },
          result: { type: Type.STRING },
          numeric_value: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          reference_range: { type: Type.STRING },
          status: { type: Type.STRING },
          plain_explanation: { type: Type.STRING },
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
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        '4 to 6 neutral, objective questions in the target language to ask a qualified healthcare professional.',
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
};

interface AnalyzeRequestBody {
  mode?: 'file' | 'paste' | 'manual' | 'translate';
  language?: string;
  audienceMode?: string;
  fileData?: { base64?: string; mimeType?: string; fileName?: string };
  pastedText?: string;
  manualEntries?: ManualLabRow[];
  reportDate?: string;
  existingReport?: ParsedHealthReport;
}

type GeminiContents =
  | string
  | { parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> };

function isSupportedLanguage(lang: unknown): lang is SupportedLanguage {
  return typeof lang === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(lang);
}

function resolveAudienceDirective(mode: unknown): string {
  const audienceMode: AudienceMode = mode === 'caregiver' ? 'caregiver' : 'patient';
  return audienceMode === 'caregiver'
    ? 'Audience Mode: Caregiver View (frame concise_summary empathetically for a family caregiver supporting their loved one).'
    : 'Audience Mode: Patient View (address the reader directly in warm, reassuring plain language).';
}

function buildFilePromptContents(
  body: AnalyzeRequestBody,
  targetLanguage: SupportedLanguage,
  audienceDirective: string
): { ok: true; contents: GeminiContents } | { ok: false; status: number; code: string; message: string } {
  const mimeType = body.fileData?.mimeType?.trim() ?? '';
  const base64 = body.fileData?.base64?.trim() ?? '';
  if (!base64 || !mimeType) {
    return { ok: false, status: 400, code: 'INVALID_INPUT', message: 'Missing file content or MIME type.' };
  }
  if (!(ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return {
      ok: false,
      status: 400,
      code: 'UNSUPPORTED_FILE_TYPE',
      message: 'Unsupported file format. Please upload a PDF, PNG, JPEG, or WebP file.',
    };
  }
  if (Math.ceil((base64.length * 3) / 4) > MAX_UPLOAD_SIZE_BYTES) {
    return { ok: false, status: 400, code: 'FILE_TOO_LARGE', message: 'File exceeds the 10 MB size limit.' };
  }
  const isTextDocument =
    mimeType === 'text/plain' ||
    mimeType === 'text/csv' ||
    mimeType === 'application/json';
  const documentPart = isTextDocument
    ? { text: `Uploaded File Content (${mimeType}):\n${Buffer.from(base64, 'base64').toString('utf8').slice(0, 30000)}` }
    : { inlineData: { mimeType, data: base64 } };

  return {
    ok: true,
    contents: {
      parts: [
        documentPart,
        {
          text: `Analyze this uploaded document. ${audienceDirective} First verify whether it is a genuine medical laboratory report. If it is not a medical laboratory report, set is_valid_medical_report to false and explain politely in ${targetLanguage}. Otherwise, extract every biomarker test row accurately, classify each status relative to its reference range, and write concise_summary, plain_explanation fields, validation_message, and 4-6 doctor_questions in ${targetLanguage}. Keep test_name standardized in English for accurate cross-report tracking.`,
        },
      ],
    },
  };
}

function buildPastePromptContents(
  body: AnalyzeRequestBody,
  targetLanguage: SupportedLanguage,
  audienceDirective: string
): { ok: true; contents: GeminiContents } | { ok: false; status: number; code: string; message: string } {
  const sanitizedPasted = sanitizeMultilineLabText(body.pastedText ?? '');
  if (!sanitizedPasted) {
    return { ok: false, status: 400, code: 'INVALID_INPUT', message: 'Please paste laboratory report text before analyzing.' };
  }
  const reportDateHint =
    typeof body.reportDate === 'string' && body.reportDate.trim()
      ? sanitizeTextInput(body.reportDate, 32)
      : 'Unknown';

  return {
    ok: true,
    contents: `Analyze the following pasted laboratory report text (Optional Report Date Hint: ${reportDateHint}). ${audienceDirective} First verify whether this text contains genuine medical laboratory or clinical biomarker results rather than unrelated text, receipts, or gibberish. If it is not a genuine medical lab report, set is_valid_medical_report to false and return empty tests. Otherwise, extract all biomarker rows, classify each status against its reference range, and write concise_summary, plain_explanation fields, validation_message, and 4-6 doctor_questions in ${targetLanguage}.\n\nPasted Text:\n${sanitizedPasted}`,
  };
}

function buildManualPromptContents(
  body: AnalyzeRequestBody,
  targetLanguage: SupportedLanguage,
  audienceDirective: string
): { ok: true; contents: GeminiContents } | { ok: false; status: number; code: string; message: string } {
  const entries = Array.isArray(body.manualEntries) ? body.manualEntries : [];
  const validEntries = entries
    .filter((row) => row && typeof row.test_name === 'string' && row.test_name.trim() && typeof row.result === 'string' && row.result.trim())
    .map((row) => sanitizeManualLabRow(row));

  if (validEntries.length === 0) {
    return { ok: false, status: 400, code: 'INVALID_INPUT', message: 'Please provide at least one test name and measured result.' };
  }

  const reportDateHint =
    typeof body.reportDate === 'string' && body.reportDate.trim()
      ? sanitizeTextInput(body.reportDate, 32)
      : 'Unknown';

  const formattedRows = validEntries
    .map((row, idx) => `${idx + 1}. Test Name: "${row.test_name}", Result: "${row.result}", Unit: "${row.unit || 'Not specified'}", Reference Range: "${row.reference_range || 'Not specified'}"`)
    .join('\n');

  return {
    ok: true,
    contents: `Evaluate the following manually entered laboratory results (Report Date: ${reportDateHint}). ${audienceDirective} First verify whether these entries represent plausible clinical/laboratory measurements rather than random gibberish or unrelated text. If they are gibberish or non-medical, set is_valid_medical_report to false. Otherwise, classify each test status accurately against its reference range, and generate concise_summary, plain_explanation for each test, validation_message, and 4-6 doctor_questions in ${targetLanguage}.\n\nEntries:\n${formattedRows}`,
  };
}

function buildGeminiContents(
  body: AnalyzeRequestBody,
  targetLanguage: SupportedLanguage
): { ok: true; contents: GeminiContents } | { ok: false; status: number; code: string; message: string } {
  const audienceDirective = resolveAudienceDirective(body.audienceMode);
  if (body.mode === 'file') {
    return buildFilePromptContents(body, targetLanguage, audienceDirective);
  }
  if (body.mode === 'paste') {
    return buildPastePromptContents(body, targetLanguage, audienceDirective);
  }
  if (body.mode === 'manual') {
    return buildManualPromptContents(body, targetLanguage, audienceDirective);
  }
  if (body.mode === 'translate') {
    const existing = body.existingReport;
    if (!existing || !Array.isArray(existing.tests) || existing.tests.length === 0) {
      return { ok: false, status: 400, code: 'INVALID_INPUT', message: 'No parsed report provided to translate.' };
    }
    return {
      ok: true,
      contents: `Translate and localize the patient-facing explanations, concise_summary, validation_message, and doctor_questions of the following verified laboratory report JSON into ${targetLanguage}. ${audienceDirective} Preserve all exact test_name values, measured result strings, numeric_value values, units, reference_range values, report_date, and status classifications without altering any numbers.\n\nReport JSON:\n${JSON.stringify(existing)}`,
    };
  }
  return { ok: false, status: 400, code: 'INVALID_INPUT', message: 'Unsupported analysis mode.' };
}

function handleServerError(res: Response, error: unknown): void {
  const message = error instanceof Error ? error.message : 'Unexpected server error.';
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : 500;

  if (status === 400 || message.includes('API_KEY_INVALID')) {
    res.status(400).json({ code: 'MODEL_ERROR', message: 'Unable to process this request with the configured API key or input.' });
    return;
  }
  if (status === 403 || message.includes('PERMISSION_DENIED')) {
    res.status(403).json({ code: 'API_KEY_MISSING', message: 'API access was denied. Please check your API key in Settings > Secrets.' });
    return;
  }
  if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({ code: 'MODEL_ERROR', message: 'Analysis rate limit reached. Please wait a moment and try again.' });
    return;
  }
  res.status(500).json({ code: 'MODEL_ERROR', message: `Report analysis failed: ${message}` });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'MedEasy' });
  });

  app.post('/api/analyze-report', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.VITE_GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({ code: 'API_KEY_MISSING', message: 'The Gemini API key is not configured in the server environment.' });
        return;
      }

      const body = req.body as AnalyzeRequestBody | undefined;
      if (!body || !body.mode) {
        res.status(400).json({ code: 'INVALID_INPUT', message: 'Invalid analysis request payload.' });
        return;
      }

      const targetLanguage: SupportedLanguage = isSupportedLanguage(body.language) ? body.language : 'English';
      const contentResult = buildGeminiContents(body, targetLanguage);
      if (!contentResult.ok) {
        res.status(contentResult.status).json({ code: contentResult.code, message: contentResult.message });
        return;
      }

      const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: contentResult.contents,
        config: {
          systemInstruction: CLINICAL_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: REPORT_RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ code: 'MODEL_ERROR', message: 'The analysis service returned an empty response. Please try again.' });
        return;
      }
      res.json({ report: JSON.parse(rawText) as unknown });
    } catch (error: unknown) {
      handleServerError(res, error);
    }
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MedEasy server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MedEasy server:', err);
  process.exit(1);
});
