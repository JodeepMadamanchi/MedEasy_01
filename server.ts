import 'dotenv/config';
import express from 'express';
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
import type { ManualLabRow, ParsedHealthReport, SupportedLanguage } from './src/types/report.ts';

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
        '3-4 sentence plain-language summary in the requested target language, neutral and educational.',
    },
    tests: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          test_name: {
            type: Type.STRING,
            description: 'Standardized laboratory test name.',
          },
          result: {
            type: Type.STRING,
            description: 'Measured value exactly as reported as a string.',
          },
          numeric_value: {
            type: Type.NUMBER,
            description: 'Parsed numeric value if applicable, otherwise 0.',
          },
          unit: {
            type: Type.STRING,
            description: 'Measurement unit (e.g., mg/dL, g/dL, ng/mL, K/uL).',
          },
          reference_range: {
            type: Type.STRING,
            description: 'Laboratory reference range string (e.g., 70 - 99).',
          },
          status: {
            type: Type.STRING,
            description:
              'Exactly one of: Within Range, Above Range, Below Range, Borderline, Unspecified.',
          },
          plain_explanation: {
            type: Type.STRING,
            description:
              'Plain-language explanation in the target language describing what this test measures and what the result means relative to the reference range.',
          },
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
      items: {
        type: Type.STRING,
      },
      description:
        '4 to 5 neutral, objective questions in the target language to ask a qualified healthcare professional.',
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

function isSupportedLanguage(lang: unknown): lang is SupportedLanguage {
  return typeof lang === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(lang);
}

interface AnalyzeRequestBody {
  mode?: 'file' | 'manual' | 'translate';
  language?: string;
  fileData?: {
    base64?: string;
    mimeType?: string;
    fileName?: string;
  };
  manualEntries?: ManualLabRow[];
  reportDate?: string;
  existingReport?: ParsedHealthReport;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-report', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          message:
            'The Gemini API key is not configured in the server environment. Please verify Settings > Secrets.',
        });
        return;
      }

      const body = req.body as AnalyzeRequestBody | undefined;
      if (!body || !body.mode) {
        res.status(400).json({
          code: 'INVALID_INPUT',
          message: 'Invalid analysis request payload.',
        });
        return;
      }

      const targetLanguage: SupportedLanguage = isSupportedLanguage(body.language)
        ? body.language
        : 'English';

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      let contents: string | { parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> };

      if (body.mode === 'file') {
        const mimeType = body.fileData?.mimeType?.trim() ?? '';
        const base64 = body.fileData?.base64?.trim() ?? '';

        if (!base64 || !mimeType) {
          res.status(400).json({
            code: 'INVALID_INPUT',
            message: 'Missing file content or MIME type.',
          });
          return;
        }

        if (!(ACCEPTED_UPLOAD_MIME_TYPES as readonly string[]).includes(mimeType)) {
          res.status(400).json({
            code: 'UNSUPPORTED_FILE_TYPE',
            message: 'Unsupported file format. Please upload a PDF, PNG, JPEG, or WebP file.',
          });
          return;
        }

        const estimatedBytes = Math.ceil((base64.length * 3) / 4);
        if (estimatedBytes > MAX_UPLOAD_SIZE_BYTES) {
          res.status(400).json({
            code: 'FILE_TOO_LARGE',
            message: 'File exceeds the 10 MB size limit.',
          });
          return;
        }

        contents = {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64,
              },
            },
            {
              text: `Analyze this uploaded document. First verify whether it is a genuine medical laboratory report. If it is not a medical laboratory report, set is_valid_medical_report to false and explain politely in ${targetLanguage}. Otherwise, extract every biomarker test row accurately, classify each status relative to its reference range, and write concise_summary, plain_explanation fields, validation_message, and 4-5 doctor_questions in ${targetLanguage}. Keep test_name standardized in English for accurate cross-report tracking.`,
            },
          ],
        };
      } else if (body.mode === 'manual') {
        const entries = Array.isArray(body.manualEntries) ? body.manualEntries : [];
        const validEntries = entries.filter(
          (row) => row && typeof row.test_name === 'string' && row.test_name.trim().length > 0 && typeof row.result === 'string' && row.result.trim().length > 0
        );

        if (validEntries.length === 0) {
          res.status(400).json({
            code: 'INVALID_INPUT',
            message: 'Please provide at least one test name and measured result.',
          });
          return;
        }

        const reportDateHint =
          typeof body.reportDate === 'string' && body.reportDate.trim()
            ? body.reportDate.trim()
            : 'Unknown';

        const formattedRows = validEntries
          .map(
            (row, idx) =>
              `${idx + 1}. Test Name: "${row.test_name.trim()}", Result: "${row.result.trim()}", Unit: "${(row.unit ?? '').trim() || 'Not specified'}", Reference Range: "${(row.reference_range ?? '').trim() || 'Not specified'}"`
          )
          .join('\n');

        contents = `Evaluate the following manually entered laboratory results (Report Date: ${reportDateHint}). First verify whether these entries represent plausible clinical/laboratory measurements rather than random gibberish or unrelated text. If they are gibberish or non-medical, set is_valid_medical_report to false. Otherwise, classify each test status accurately against its reference range (or Unspecified if no range is given), and generate concise_summary, plain_explanation for each test, validation_message, and 4-5 doctor_questions in ${targetLanguage}. Keep test_name clean and standardized.\n\nEntries:\n${formattedRows}`;
      } else if (body.mode === 'translate') {
        const existing = body.existingReport;
        if (!existing || !Array.isArray(existing.tests) || existing.tests.length === 0) {
          res.status(400).json({
            code: 'INVALID_INPUT',
            message: 'No parsed report provided to translate.',
          });
          return;
        }

        contents = `Translate and localize the patient-facing explanations, concise_summary, validation_message, and doctor_questions of the following verified laboratory report JSON into ${targetLanguage}. Preserve all exact test_name values, measured result strings, numeric_value values, units, reference_range values, report_date, and status classifications without altering any numbers.\n\nReport JSON:\n${JSON.stringify(existing)}`;
      } else {
        res.status(400).json({
          code: 'INVALID_INPUT',
          message: 'Unsupported analysis mode.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents,
        config: {
          systemInstruction: CLINICAL_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: REPORT_RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          code: 'MODEL_ERROR',
          message: 'The analysis service returned an empty response. Please try again.',
        });
        return;
      }

      const parsedJson = JSON.parse(rawText) as unknown;
      res.json({ report: parsedJson });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unexpected server error.';
      const status =
        typeof error === 'object' && error !== null && 'status' in error
          ? Number((error as { status?: unknown }).status)
          : 500;

      if (status === 400 || message.includes('API_KEY_INVALID')) {
        res.status(400).json({
          code: 'MODEL_ERROR',
          message: 'Unable to process this request with the configured API key or input.',
        });
        return;
      }

      if (status === 403 || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          code: 'API_KEY_MISSING',
          message: 'API access was denied. Please check your API key in Settings > Secrets.',
        });
        return;
      }

      if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          code: 'MODEL_ERROR',
          message: 'Analysis rate limit reached. Please wait a moment and try again.',
        });
        return;
      }

      res.status(500).json({
        code: 'MODEL_ERROR',
        message: `Report analysis failed: ${message}`,
      });
    }
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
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
    console.log(`ClarityLab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ClarityLab server:', err);
  process.exit(1);
});
