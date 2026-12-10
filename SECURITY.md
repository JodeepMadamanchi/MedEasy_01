# Security & Clinical Safety Architecture — MedEasy (ClarityLab)

This document details the threat model, defense-in-depth controls, transient health-data lifecycle, and clinical safety guardrails implemented in **MedEasy — ClarityLab**.

---

## 1. Threat Model & Trust Boundaries

MedEasy processes sensitive, user-supplied laboratory documents (PDFs, images, text/CSV/JSON files, pasted patient portal text, and manually entered test rows). Every untrusted input passes through strict client-side and server-side boundaries before parsing, model inference, rendering, or export.

| Threat Vector | Mitigation Layer | Implementation Module(s) |
| :--- | :--- | :--- |
| **Cross-Site Scripting (XSS)** | Strict CSP (`script-src 'self'`, `object-src 'none'`) + React automatic text escaping + HTML/script/event-handler stripping | `index.html`, `src/utils/sanitizer.ts` |
| **Prompt Injection via Lab Text** | Delimiter & directive neutralization (`ignore previous instructions`, `system:`, `assistant:`, `[INST]`, `<\|im_start\|>`) + bounded field lengths + strict JSON schema output | `src/utils/sanitizer.ts`, `server.ts` |
| **Arbitrary / Oversized File Uploads** | Allowlist MIME validation (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `text/plain`, `text/csv`, `application/json`), safe extension fallback, 10 MB hard byte cap, path-traversal filename sanitization | `src/constants/safety.ts`, `src/services/geminiService.ts`, `server.ts`, `src/utils/sanitizer.ts` |
| **Credential Exposure** | `GEMINI_API_KEY` remains strictly server-side inside `server.ts`; zero API secrets are embedded in `dist/` client bundles | `server.ts`, `.env.example` |
| **Unsafe Clinical Claims / Hallucinations** | Immutable `CLINICAL_SYSTEM_PROMPT` + deterministic post-generation filter scrubbing prohibited diagnostic verbs, medication prescriptions, and dismissals of abnormal findings | `src/constants/safety.ts`, `src/utils/clinicalSafetyFilter.ts` |
| **PHI / PII Leakage on Export** | Opt-in deterministic PII redaction (names, dates of birth, MRNs, emails, phone numbers, SSN-style IDs) on `.txt` downloads and clipboard copies | `src/utils/sanitizer.ts`, `src/utils/exportUtils.ts`, `src/components/ExportAndPrivacyPanel.tsx` |
| **Residual Session Artifacts** | Zero database persistence; transient React state only; 1-click session wipe clears in-memory reports, file input refs, `localStorage`, and `sessionStorage` | `src/App.tsx`, `src/components/PrivacyControlModal.tsx`, `src/components/Header.tsx` |

---

## 2. Content Security Policy (CSP)

`index.html` enforces a strict `<meta http-equiv="Content-Security-Policy">` header policy:

- `default-src 'self'`
- `script-src 'self'` (blocks inline `<script>` execution and `eval`)
- `object-src 'none'` (disables legacy plugin surfaces)
- `base-uri 'self'` & `form-action 'self'`
- `img-src 'self' data: blob:` (allows safe local `URL.createObjectURL` image previews)
- `connect-src 'self' https://generativelanguage.googleapis.com`

---

## 3. Input Sanitization & File Validation

All untrusted strings pass through `src/utils/sanitizer.ts`:
- `stripHtmlAndScripts`: Removes `<script>`, `<style>`, arbitrary HTML tags, `javascript:` URIs, and inline `on*=` attributes.
- `neutralizePromptInjection`: Strips common instruction-override tokens prior to both Gemini calls and local parsing.
- `sanitizeFilename`: Extracts base filename across `/` and `\`, strips unsafe characters and repeated `..`, and truncates to `180` characters.
- `validateUploadFile` (`src/services/geminiService.ts` & `server.ts`): Rejects disallowed MIME types (`UNSUPPORTED_FILE_TYPE`) and payloads over `10 * 1024 * 1024` bytes (`FILE_TOO_LARGE`).

---

## 4. Post-Generation Clinical Safety Filter

Even when an LLM returns structured JSON, output safety is never trusted blindly. `enforceClinicalSafetyOutput` (`src/utils/clinicalSafetyFilter.ts`) executes deterministically on every parsed report (live API responses, offline parser output, and translated reports):

1. Rewrites imperative diagnostic statements into neutral educational phrasing.
2. Replaces prescriptive medication/dosage advice with safe healthcare-professional guidance.
3. Strips dismissive phrases around out-of-range measurements (`"nothing to worry about"`, `"no need to see a doctor"`).
4. Guarantees a clinician consultation reminder inside `concise_summary`, `caregiver_summary`, and any `Above Range` / `Below Range` / `Borderline` explanation.
5. Attaches the immutable `IMMUTABLE_MEDICAL_DISCLAIMER` to clinician exports and persistent UI banners.

---

## 5. Data Lifecycle & Privacy Controls

- **Zero Persistent Backend Storage**: `server.ts` acts solely as a stateless proxy forwarding sanitized payloads to `gemini-3.5-flash-lite` and returning validated JSON without disk writes or analytics logging.
- **Transient Browser Memory**: Reports reside solely in React component state and are cleared automatically on tab close or page reload.
- **1-Click Session Wipe**: Clicking **Clear & Delete All Data** (header) or **Delete Session Now** (export panel / privacy modal) resets `currentReport`, `previousReport`, errors, and file references, clears `window.localStorage` and `window.sessionStorage`, and announces deletion via an accessible `aria-live="polite"` status banner.
