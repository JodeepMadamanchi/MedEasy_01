# MedEasy — ClarityLab (Understand Your Health Report)

[![Architecture](https://img.shields.io/badge/docs-ARCHITECTURE.md-1d4ed8)](./ARCHITECTURE.md)
[![Security](https://img.shields.io/badge/docs-SECURITY.md-0f766e)](./SECURITY.md)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-strict-2563eb)](#local-setup-lint-test-coverage--build-verification)
[![Tests](https://img.shields.io/badge/Vitest-88%20passing-15803d)](#local-setup-lint-test-coverage--build-verification)

**MedEasy — ClarityLab** is an accessible, patient- and caregiver-friendly, privacy-first medical laboratory report interpreter built with React 19, TypeScript (strict mode), Tailwind CSS v4, Express, and Google Gemini (`gemini-3.5-flash-lite`) structured JSON schema output.

It translates complex laboratory terminology, units, and out-of-range measurements into clear, neutral, plain-language educational explanations, helping patients and caregivers prepare informed questions for their healthcare visits.

For detailed system architecture and threat modeling, see [ARCHITECTURE.md](./ARCHITECTURE.md) and [SECURITY.md](./SECURITY.md).

---

## System Overview

```mermaid
flowchart LR
    A["4-Mode Report Input\n(PDF/Image/TXT/CSV/JSON Upload,\nPaste Raw Lab Text, Manual Entry, 3 Samples)"] --> B["Defensive Sanitizer\n(src/utils/sanitizer.ts)\nHTML/Script, Prompt & PII Guard"]
    B --> C{"Analysis Engine\n(geminiService.ts +\nserver.ts)"}
    C -->|"Live API Available"| D["Gemini 3.5 Flash Lite\nStructured JSON Schema\n& Clinical Guardrails"]
    C -->|"Offline / No Key Fallback"| E["Offline Buffer & Text Parser\n(rawTextParser.ts + rangeParser.ts +\nmedicalGlossary.ts)"]
    D --> F["Runtime Validator & Safety Filter\n(validateAndNormalizeReport +\nenforceClinicalSafetyOutput)"]
    E --> F
    F --> G["Fault-Isolated Dashboard\n(ErrorBoundary, SummaryCard, ResultsTable,\nRangeGaugeBar, DoctorQuestionsCard)"]
    G --> H["Longitudinal Comparison\n(O(n) comparisonEngine.ts)\n& Web Speech TTS (0.85x / 1.0x)"]
    H --> I["Clinician Export & Privacy\n(.txt w/ PII Redaction, Copy,\n@media print & 1-Click Session Wipe)"]
```

---

## Directory Structure

```text
.
├── ARCHITECTURE.md                           # Mermaid system/fallback flows, O(n) complexity & module layers
├── SECURITY.md                               # Threat model, CSP, sanitization, safety filter & privacy lifecycle
├── server.ts                                 # Express + Vite server & modular Gemini API proxy
├── eslint.config.js                          # Strict TypeScript + React Hooks ESLint flat config
├── vitest.config.ts                          # Vitest jsdom config with V8 coverage thresholds (85/85/80/85)
├── .github/workflows/ci.yml                  # Automated lint, typecheck, test, and build workflow
├── src/
│   ├── main.tsx                              # Application entry point
│   ├── App.tsx                               # Root workspace, ErrorBoundary wrappers & state orchestration
│   ├── index.css                             # Tailwind CSS v4 config, typography & print media rules
│   ├── types/
│   │   └── report.ts                         # Strict TypeScript interfaces & AnalysisResult union
│   ├── constants/
│   │   ├── safety.ts                         # Immutable disclaimers, privacy notice, 6 languages & prompt
│   │   └── medicalGlossary.ts                # 26-entry glossary & organ-system panel classification
│   ├── data/
│   │   └── sampleReports.ts                  # 3 sample panels (Blood/Lipid, Baseline, Thyroid/Metabolic)
│   ├── services/
│   │   └── geminiService.ts                  # Gemini 3.5 Flash Lite client & offline file/paste/manual fallbacks
│   ├── utils/
│   │   ├── clinicalSafetyFilter.ts           # Post-generation diagnostic/prescriptive safety filter
│   │   ├── rangeParser.ts                    # Reference range parser, borderline & 0-100% gauge math
│   │   ├── rawTextParser.ts                  # Pure TS buffer decoder (PDF BT..ET, TXT, CSV, JSON) & lab parser
│   │   ├── sanitizer.ts                      # XSS/HTML stripping, injection guard & PII redaction
│   │   ├── comparisonEngine.ts               # O(n) Map-indexed longitudinal biomarker comparator
│   │   └── exportUtils.ts                    # Plain-text (.txt) export & print handout w/ PII toggle
│   ├── hooks/
│   │   └── useSpeechSynthesis.ts             # Web Speech API (TTS) w/ 0.85x/1.0x speed & cleanup
│   ├── components/
│   │   ├── ErrorBoundary.tsx                 # Resilient React ErrorBoundary with Reset Session & Recover UI
│   │   ├── Header.tsx                        # MedEasy header, Patient/Caregiver toggle, 6 languages, wipe
│   │   ├── SafetyDisclaimerBanner.tsx        # High-visibility educational & privacy notice banner
│   │   ├── ReportInputSection.tsx            # 4-mode intake (Upload, Paste, Manual Quick-Fill, 3 Samples)
│   │   ├── SummaryCard.tsx                   # Plain-language overview region, audience badge & TTS controls
│   │   ├── ResultsTable.tsx                  # Deferred search, panel grouping, aria-sort headers & glossary
│   │   ├── RangeGaugeBar.tsx                 # Inline SVG normal-zone gauge bar for each biomarker
│   │   ├── DoctorQuestionsCard.tsx           # Categorized visit questions, priority checks & custom notes
│   │   ├── ReportComparisonSection.tsx       # Side-by-side longitudinal trend comparison region
│   │   ├── ExportAndPrivacyPanel.tsx         # Clinician summary export, PII redaction & session delete
│   │   └── PrivacyControlModal.tsx           # Session privacy disclosure & permanent data deletion
│   └── __tests__/
│       ├── clinicalSafetyFilter.test.ts      # Post-generation safety filter & consultation guardrail tests
│       ├── rangeParser.test.ts               # Interval, < X, > X, comma decimals, 5% borderline & gauge tests
│       ├── rawTextParser.test.ts             # Pure TS TXT/CSV/JSON/PDF BT..ET extraction & rejection tests
│       ├── comparisonEngine.test.ts          # Longitudinal matching, unit mismatch & zero-baseline tests
│       ├── sanitizerAndSafety.test.ts        # XSS/injection, PII redaction, glossary & panel grouping tests
│       ├── reportEngine.test.ts              # Paste parsing, dynamic manual fallback, audience & export tests
│       ├── WorkflowAndHooks.test.tsx         # Speech hook, privacy modal, export, upload & service branches
│       └── AppIntegration.test.tsx           # RTL + jest-dom E2E integration, ErrorBoundary & DOM A11y audit
├── .env.example                              # Environment variable template (no real secrets)
├── tsconfig.json                             # Strict TypeScript configuration
└── package.json                              # Scripts (dev, build, lint, typecheck, test, test:coverage, start)
```

---

## Requirements Traceability Matrix

| Category | Requirement / Engineering Standard | Implementing File(s) |
| :--- | :--- | :--- |
| **Input — 4 Modes & Offline File Parsing** | Multimodal PDF/Image/TXT/CSV/JSON upload (`<= 10 MB`), Paste Raw Lab Text, Manual Test Entry w/ Quick-Fill, 3 Sample Panels & deterministic offline file/text extraction | `src/components/ReportInputSection.tsx`, `src/utils/rawTextParser.ts`, `src/data/sampleReports.ts`, `server.ts` |
| **Summary & Audience Framing** | Patient-friendly 3–4 sentence plain-language overview + Patient View / Caregiver View perspective toggle | `src/components/Header.tsx`, `src/components/SummaryCard.tsx`, `src/services/geminiService.ts` |
| **Results, Panels & Glossary** | Flat Table / Group by Panel organ-system toggle, `useDeferredValue` search, 3-way filter, sorting (`aria-sort`), SVG `RangeGaugeBar`, inline highlighted terms, and offline 26-term Medical Glossary popovers | `src/components/ResultsTable.tsx`, `src/constants/medicalGlossary.ts`, `src/components/RangeGaugeBar.tsx` |
| **Clinical Range & Fallback Engine** | Deterministic clinical range parser (intervals, `< X`, `> X`, comma decimals, scientific notation, 5% borderline) + tailored offline explanations & doctor questions | `src/utils/rangeParser.ts`, `src/utils/rawTextParser.ts`, `src/services/geminiService.ts` |
| **Visit Preparation** | Categorized doctor questions (*Understanding Results*, *Follow-Up & Monitoring*, *Daily Habits*), priority checkboxes, custom notes & 1-click copy | `src/components/DoctorQuestionsCard.tsx` |
| **Longitudinal Comparison** | `O(n)` Map-indexed side-by-side longitudinal trend comparison with unit-mismatch & zero-division guards | `src/utils/comparisonEngine.ts`, `src/components/ReportComparisonSection.tsx` |
| **Multi-Lang & Web Speech TTS** | 6 languages (`English`, `Hindi`, `Telugu`, `Kannada`, `Tamil`, `Spanish`) + Web Speech TTS with `0.85x Slow` / `1.0x Normal` pace toggle | `src/constants/safety.ts`, `src/hooks/useSpeechSynthesis.ts`, `src/components/SummaryCard.tsx` |
| **Fault Tolerance** | Typed React `<ErrorBoundary>` wrapping main workspace and comparison section with **Reset Session & Recover** action | `src/components/ErrorBoundary.tsx`, `src/App.tsx` |
| **Accessibility (WCAG AA)** | `lang="en"`, `"Skip to main content"` link, **Large Text / High Contrast** toggle, named `role="region"` landmarks, `scope="col"` & `aria-sort` on headers, unique IDs & explicit form labels, >= 4.5:1 contrast | `index.html`, `src/App.tsx`, `src/components/*.tsx`, `src/__tests__/AppIntegration.test.tsx` |
| **Security & Clinical Safety** | Strict CSP `<meta>` policy, post-generation `enforceClinicalSafetyOutput`, immutable top & bottom disclaimers, non-medical rejection, XSS/injection sanitizer & PII redaction | `SECURITY.md`, `index.html`, `src/utils/clinicalSafetyFilter.ts`, `src/utils/sanitizer.ts` |
| **Quality, Coverage & CI** | Strict TypeScript, ESLint flat config, CI workflow, **88 automated tests** and enforced V8 coverage thresholds (`lines >= 85%`, `functions >= 85%`, `branches >= 80%`, `statements >= 85%`) | `tsconfig.json`, `vitest.config.ts`, `eslint.config.js`, `.github/workflows/ci.yml`, `src/__tests__/*` |

---

## Local Setup, Lint, Test Coverage & Build Verification

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for local offline parsing)
cp .env.example .env

# 3. Run ESLint static analysis
npm run lint

# 4. Run TypeScript strict type-checking
npm run typecheck

# 5. Run automated Vitest suite (88 tests)
npm test

# 6. Run Vitest with V8 coverage enforcement (85% lines/funcs/stmts, 80% branches)
npm run test:coverage

# 7. Build production bundle
npm run build

# 8. Start development server on port 3000
npm run dev
```
