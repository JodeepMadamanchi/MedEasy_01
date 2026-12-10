# Architecture — MedEasy (ClarityLab)

**MedEasy — ClarityLab** is structured around strict unidirectional dependencies, fault-tolerant UI boundaries, deterministic offline clinical parsing, and automated V8 test coverage gates.

---

## 1. End-to-End System Data Flow

```mermaid
flowchart TB
    subgraph UI["Accessible React UI Layer (src/components/*)"]
        Input["ReportInputSection\n(PDF/Image/TXT/CSV/JSON, Paste, Manual, 3 Samples)"]
        Dashboard["Dashboard Regions\n(SummaryCard, ResultsTable + RangeGaugeBar,\nDoctorQuestionsCard, ReportComparisonSection, ExportAndPrivacyPanel)"]
        EB["ErrorBoundary\n(Fault Isolation & Session Recovery)"]
    end

    subgraph Sanitize["Defense & Validation Layer (src/utils/sanitizer.ts)"]
        San["stripHtmlAndScripts + neutralizePromptInjection +\nsanitizeFilename + MIME/10MB Check"]
    end

    subgraph Engine["Hybrid Analysis & Fallback Engine (src/services/geminiService.ts)"]
        Proxy["POST /api/analyze-report\n(Express server.ts -> gemini-3.5-flash-lite)"]
        OfflineText["Offline Buffer & Raw Text Parser\n(src/utils/rawTextParser.ts)"]
        RangeMath["Deterministic Clinical Range Math\n(src/utils/rangeParser.ts + medicalGlossary.ts)"]
    end

    subgraph Guard["Clinical Safety & Normalization Layer"]
        Norm["validateAndNormalizeReport"]
        Filter["enforceClinicalSafetyOutput\n(src/utils/clinicalSafetyFilter.ts)"]
    end

    Input --> San
    San --> Proxy
    San -->|"Offline / Rate-Limited / No API Key"| OfflineText
    Proxy -->|"Structured JSON"| Norm
    Proxy -.->|"API Error / Unreachable"| OfflineText
    OfflineText --> RangeMath
    RangeMath --> Norm
    Norm --> Filter
    Filter --> EB
    EB --> Dashboard
```

---

## 2. Offline File & Raw-Text Extraction Pipeline (`src/utils/rawTextParser.ts`)

When the application operates offline or without a `GEMINI_API_KEY`, uploaded files and pasted reports are parsed deterministically in pure TypeScript without external WASM workers:

```mermaid
flowchart LR
    File["Uploaded File\n(PDF, TXT, CSV, JSON, Image)"] --> Buf["ArrayBuffer Reader"]
    Buf --> Decode{"extractReadableTextFromBuffer"}
    Decode -->|"TXT / CSV"| UTF8["TextDecoder('utf-8')"]
    Decode -->|"JSON"| Flatten["flattenJsonToLabLines\n(Pipe-Normalized Rows)"]
    Decode -->|"PDF (%PDF-)"| PDFScan["BT...ET Block Scanner +\nBalanced Literal (Tj / TJ) Extractor"]
    Decode -->|"Binary Image"| Empty["Empty String ->\nNeeds Vision API / Text Entry"]
    UTF8 & Flatten & PDFScan --> Parse["extractBiomarkersFromText"]
    Parse --> Signals{"hasClinicalValiditySignal\n(Unit / Range / Glossary /\nPanel / Qualitative Status)"}
    Signals -->|"Match"| RangeEval["evaluateBiomarkerRange\n+ lookupGlossaryEntry"]
    Signals -->|"0 Matches\n(Receipts, Notes, Gibberish)"| Reject["is_valid_medical_report: false\n(Safe Validation Banner)"]
```

---

## 3. Algorithmic Complexity Analysis (`src/utils/comparisonEngine.ts`)

Comparing two dated laboratory panels (`currentReport.tests` of size $n$ and `previousReport.tests` of size $m$) runs in **$O(n + m)$ expected time** and **$O(m)$ auxiliary space**:

1. **Normalization & Indexing — $O(m)$**: All biomarkers in `previousReport.tests` are normalized (case-folded, trimmed, mapped via clinical synonym aliases) and inserted into a hash `Map<string, BiomarkerItem>` keyed by canonical biomarker name.
2. **Lookup & Delta Computation — $O(n)$**: Iterating once over `currentReport.tests`, each biomarker performs an $O(1)$ average-time lookup against the `Map`, verifies unit compatibility (case-insensitive normalized units, including `—` / dimensionless guards), computes `delta` with fixed floating-point rounding (`roundToTwo`), guards `previous === 0` during percentage change calculation (`null` rather than `Infinity` or `NaN`), and classifies directional status changes (`Improved`, `Moved Out of Range`, `Increased`, `Decreased`, `Unchanged`).

---

## 4. Strict Module Dependency Rules

To keep testing deterministic and avoid circular dependencies, modules follow a strict acyclic layering:

1. **`src/types/*`** — Pure TypeScript types and discriminated unions (`AnalysisResult`). Zero runtime imports.
2. **`src/constants/*`** — Immutable safety notices (`safety.ts`) and clinical glossary/panel metadata (`medicalGlossary.ts`). Imports only `src/types/*`.
3. **`src/utils/*`** — Pure functions (`sanitizer.ts`, `rangeParser.ts`, `rawTextParser.ts`, `clinicalSafetyFilter.ts`, `comparisonEngine.ts`, `exportUtils.ts`). May import from `types/*` and `constants/*`, never from `components/*`, `hooks/*`, or `services/*`.
4. **`src/data/*`** — Pre-computed multilingual sample reports (`sampleReports.ts`). Imports only `types/*`.
5. **`src/services/*`** — Network calls to `/api/analyze-report`, runtime normalization, and deterministic fallbacks (`geminiService.ts`). Imports `types/*`, `constants/*`, `data/*`, and `utils/*`.
6. **`src/hooks/*` & `src/components/*`** — React presentation and interaction (`ErrorBoundary.tsx`, `useDeferredValue` search in `ResultsTable.tsx`, `useSpeechSynthesis.ts`). Never call `GoogleGenAI` directly.
7. **`src/App.tsx`** — Top-level state orchestration wrapped in resilient `<ErrorBoundary>` regions.

---

## 5. Fault Tolerance & Accessibility Architecture

- **Error Isolation (`src/components/ErrorBoundary.tsx`)**: Both the root `<main>` workspace and `<ReportComparisonSection>` are wrapped in typed React `<ErrorBoundary>` wrappers that capture rendering exceptions cleanly, display an accessible `role="alert"` recovery banner, and expose a **Reset Session & Recover** action.
- **Responsive Filtering**: `ResultsTable.tsx` pairs `useDeferredValue` on biomarker search queries with `aria-sort` interactive column headers (`Test Name`, `Status`).
- **Landmark Regions**: Major sections declare semantic `role="region"` landmarks (`Summary`, `Biomarker Results`, `Report Comparison`, `Doctor Questions`, `Privacy & Export`), paired with `"Skip to main content"` -> `#main-content` and unique `id`/`label` associations across every interactive form field.
