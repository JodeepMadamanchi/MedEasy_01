/**
 * @module App
 * Root MedEasy — ClarityLab workspace shell orchestrating 4-mode report input,
 * Audience Mode (Patient/Caregiver), multilingual translation, longitudinal
 * comparison, TTS with speed toggle, clinician export with PII redaction, and session wipe.
 */
import { CheckCircle2, FileSearch, ShieldAlert, Sparkles } from 'lucide-react';
import { type JSX, useCallback, useMemo, useState } from 'react';
import { DoctorQuestionsCard } from './components/DoctorQuestionsCard.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ExportAndPrivacyPanel } from './components/ExportAndPrivacyPanel.tsx';
import { Header } from './components/Header.tsx';
import { IMMUTABLE_MEDICAL_DISCLAIMER } from './constants/safety.ts';
import { PrivacyControlModal } from './components/PrivacyControlModal.tsx';
import { ReportComparisonSection } from './components/ReportComparisonSection.tsx';
import { ReportInputSection } from './components/ReportInputSection.tsx';
import { ResultsTable } from './components/ResultsTable.tsx';
import { SafetyDisclaimerBanner } from './components/SafetyDisclaimerBanner.tsx';
import { SummaryCard } from './components/SummaryCard.tsx';
import {
  getSampleCurrentReport,
  getSamplePreviousReport,
  getSampleThyroidReport,
} from './data/sampleReports.ts';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis.ts';
import {
  analyzeManualLabEntries,
  analyzePastedLabText,
  analyzeReportFile,
  GeminiServiceError,
  translateParsedReport,
} from './services/geminiService.ts';
import type {
  AudienceMode,
  ManualLabRow,
  ParsedHealthReport,
  PrivacyState,
  SupportedLanguage,
} from './types/report.ts';
import { compareReports } from './utils/comparisonEngine.ts';
import { downloadSummaryText, triggerPrintHandout } from './utils/exportUtils.ts';

export default function App(): JSX.Element {
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('patient');
  const [highContrastMode, setHighContrastMode] = useState<boolean>(false);
  const [redactPii, setRedactPii] = useState<boolean>(false);

  const [currentReport, setCurrentReport] = useState<ParsedHealthReport | null>(() =>
    getSampleCurrentReport('English', 'patient')
  );
  const [previousReport, setPreviousReport] = useState<ParsedHealthReport | null>(null);
  const [isSampleCurrent, setIsSampleCurrent] = useState<boolean>(true);
  const [activeSampleKind, setActiveSampleKind] = useState<'current' | 'previous' | 'thyroid'>(
    'current'
  );

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isLoadingPrevious, setIsLoadingPrevious] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previousError, setPreviousError] = useState<string | null>(null);

  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const [privacyState, setPrivacyState] = useState<PrivacyState>({
    transientOnly: true,
    sessionActive: true,
    lastClearedAt: null,
    hasUploadedFile: false,
    dataClearedNotice: false,
  });

  const speech = useSpeechSynthesis();

  const comparisons = useMemo(() => {
    if (!currentReport || !previousReport) {
      return undefined;
    }
    return compareReports(currentReport, previousReport);
  }, [currentReport, previousReport]);

  const handleAnalyzeFile = useCallback(
    async (file: File) => {
      speech.stop();
      setIsAnalyzing(true);
      setErrorMessage(null);

      try {
        const report = await analyzeReportFile(file, language, audienceMode);
        if (!report.is_valid_medical_report) {
          setErrorMessage(
            report.validation_message ||
              'No valid laboratory biomarkers were detected in the uploaded file.'
          );
          return;
        }
        setCurrentReport(report);
        setIsSampleCurrent(false);
        setPrivacyState((prev) => ({
          ...prev,
          sessionActive: true,
          hasUploadedFile: true,
          dataClearedNotice: false,
        }));
      } catch (err: unknown) {
        const message =
          err instanceof GeminiServiceError || err instanceof Error
            ? err.message
            : 'Unable to analyze the uploaded file. Please try again.';
        setErrorMessage(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [audienceMode, language, speech]
  );

  const handleAnalyzePastedText = useCallback(
    async (rawText: string, reportDate?: string) => {
      speech.stop();
      setIsAnalyzing(true);
      setErrorMessage(null);

      try {
        const report = await analyzePastedLabText(
          rawText,
          language,
          audienceMode,
          reportDate
        );
        setCurrentReport(report);
        setIsSampleCurrent(false);
        setPrivacyState((prev) => ({
          ...prev,
          sessionActive: true,
          hasUploadedFile: false,
          dataClearedNotice: false,
        }));
      } catch (err: unknown) {
        const message =
          err instanceof GeminiServiceError || err instanceof Error
            ? err.message
            : 'Unable to parse the pasted laboratory text.';
        setErrorMessage(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [audienceMode, language, speech]
  );

  const handleAnalyzeManual = useCallback(
    async (rows: ManualLabRow[], reportDate: string) => {
      speech.stop();
      setIsAnalyzing(true);
      setErrorMessage(null);

      try {
        const report = await analyzeManualLabEntries(
          rows,
          language,
          reportDate,
          audienceMode
        );
        setCurrentReport(report);
        setIsSampleCurrent(false);
        setPrivacyState((prev) => ({
          ...prev,
          sessionActive: true,
          hasUploadedFile: false,
          dataClearedNotice: false,
        }));
      } catch (err: unknown) {
        const message =
          err instanceof GeminiServiceError || err instanceof Error
            ? err.message
            : 'Unable to analyze manual laboratory entries.';
        setErrorMessage(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [audienceMode, language, speech]
  );

  const handleLoadSampleCurrent = useCallback(() => {
    speech.stop();
    setErrorMessage(null);
    setCurrentReport(getSampleCurrentReport(language, audienceMode));
    setIsSampleCurrent(true);
    setActiveSampleKind('current');
    setPrivacyState((prev) => ({
      ...prev,
      sessionActive: true,
      hasUploadedFile: false,
      dataClearedNotice: false,
    }));
  }, [audienceMode, language, speech]);

  const handleLoadSamplePrevious = useCallback(() => {
    setPreviousError(null);
    const samplePrev = getSamplePreviousReport(language, audienceMode);
    setPreviousReport(samplePrev);
    if (!currentReport) {
      setCurrentReport(getSampleCurrentReport(language, audienceMode));
      setIsSampleCurrent(true);
      setActiveSampleKind('current');
    }
    setPrivacyState((prev) => ({
      ...prev,
      sessionActive: true,
      dataClearedNotice: false,
    }));
  }, [audienceMode, currentReport, language]);

  const handleLoadSampleThyroid = useCallback(() => {
    speech.stop();
    setErrorMessage(null);
    setPreviousError(null);
    setPreviousReport(null);
    setCurrentReport(getSampleThyroidReport(language, audienceMode));
    setIsSampleCurrent(true);
    setActiveSampleKind('thyroid');
    setPrivacyState((prev) => ({
      ...prev,
      sessionActive: true,
      hasUploadedFile: false,
      dataClearedNotice: false,
    }));
  }, [audienceMode, language, speech]);

  const handleLoadSampleAndCompare = useCallback(() => {
    speech.stop();
    setErrorMessage(null);
    setPreviousError(null);
    setCurrentReport(getSampleCurrentReport(language, audienceMode));
    setPreviousReport(getSamplePreviousReport(language, audienceMode));
    setIsSampleCurrent(true);
    setActiveSampleKind('current');
    setPrivacyState((prev) => ({
      ...prev,
      sessionActive: true,
      hasUploadedFile: false,
      dataClearedNotice: false,
    }));
  }, [audienceMode, language, speech]);

  const handleUploadPreviousFile = useCallback(
    async (file: File) => {
      setIsLoadingPrevious(true);
      setPreviousError(null);
      try {
        const parsedPrev = await analyzeReportFile(file, language, audienceMode);
        if (!parsedPrev.is_valid_medical_report) {
          setPreviousError(
            parsedPrev.validation_message ||
              'No valid laboratory biomarkers were detected in the previous report file.'
          );
          return;
        }
        setPreviousReport(parsedPrev);
        setPrivacyState((prev) => ({
          ...prev,
          sessionActive: true,
          hasUploadedFile: true,
          dataClearedNotice: false,
        }));
      } catch (err: unknown) {
        const message =
          err instanceof GeminiServiceError || err instanceof Error
            ? err.message
            : 'Unable to analyze the previous report file.';
        setPreviousError(message);
      } finally {
        setIsLoadingPrevious(false);
      }
    },
    [audienceMode, language]
  );

  const loadSampleByKind = useCallback(
    (
      kind: 'current' | 'previous' | 'thyroid',
      lang: SupportedLanguage,
      mode: AudienceMode
    ) => {
      if (kind === 'thyroid') {
        return getSampleThyroidReport(lang, mode);
      }
      if (kind === 'previous') {
        return getSamplePreviousReport(lang, mode);
      }
      return getSampleCurrentReport(lang, mode);
    },
    []
  );

  const handleAudienceModeChange = useCallback(
    (nextMode: AudienceMode) => {
      speech.stop();
      setAudienceMode(nextMode);
      if (currentReport && isSampleCurrent) {
        setCurrentReport(loadSampleByKind(activeSampleKind, language, nextMode));
      } else if (currentReport) {
        setCurrentReport({ ...currentReport, audience_mode: nextMode });
      }
    },
    [activeSampleKind, currentReport, isSampleCurrent, language, loadSampleByKind, speech]
  );

  const handleLanguageChange = useCallback(
    async (nextLanguage: SupportedLanguage) => {
      speech.stop();
      setLanguage(nextLanguage);

      if (!currentReport) {
        return;
      }

      if (isSampleCurrent) {
        setCurrentReport(loadSampleByKind(activeSampleKind, nextLanguage, audienceMode));
        return;
      }

      setIsTranslating(true);
      setErrorMessage(null);
      try {
        const translated = await translateParsedReport(
          currentReport,
          nextLanguage,
          audienceMode
        );
        setCurrentReport(translated);
      } catch (err: unknown) {
        const message =
          err instanceof GeminiServiceError || err instanceof Error
            ? err.message
            : `Could not translate report into ${nextLanguage}.`;
        setErrorMessage(message);
      } finally {
        setIsTranslating(false);
      }
    },
    [
      activeSampleKind,
      audienceMode,
      currentReport,
      isSampleCurrent,
      loadSampleByKind,
      speech,
    ]
  );

  const handleClearAllData = useCallback(() => {
    speech.stop();
    setCurrentReport(null);
    setPreviousReport(null);
    setIsSampleCurrent(false);
    setErrorMessage(null);
    setPreviousError(null);
    setResetSignal((prev) => prev + 1);

    try {
      window.sessionStorage.clear();
      window.localStorage.clear();
    } catch {
      // Ignore storage access errors in restricted frames
    }

    setPrivacyState({
      transientOnly: true,
      sessionActive: false,
      lastClearedAt: new Date().toISOString(),
      hasUploadedFile: false,
      dataClearedNotice: true,
    });
  }, [speech]);

  const handleToggleListen = useCallback(() => {
    if (!currentReport) {
      return;
    }
    if (speech.isSpeaking) {
      speech.pauseOrResume();
    } else {
      const textToRead =
        audienceMode === 'caregiver' && currentReport.caregiver_summary
          ? currentReport.caregiver_summary
          : currentReport.concise_summary;
      speech.speak(textToRead, language);
    }
  }, [audienceMode, currentReport, language, speech]);

  const hasActiveData = Boolean(currentReport || previousReport || errorMessage);

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#F4F7FB] text-slate-900 ${
        highContrastMode ? 'a11y-high-contrast' : ''
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-blue-700 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none"
      >
        Skip to main content
      </a>

      <Header
        language={language}
        onLanguageChange={(lang) => void handleLanguageChange(lang)}
        audienceMode={audienceMode}
        onAudienceModeChange={handleAudienceModeChange}
        highContrastMode={highContrastMode}
        onToggleHighContrastMode={() => setHighContrastMode((prev) => !prev)}
        onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
        onClearAllData={handleClearAllData}
        hasActiveData={hasActiveData}
        isTranslating={isTranslating}
      />

      <ErrorBoundary sectionName="Laboratory Report Workspace" onReset={handleClearAllData}>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 focus:outline-none sm:px-6 sm:py-8"
        >
        <div aria-live="polite" className="no-print">
          {privacyState.dataClearedNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>
                  All session data, uploaded file references, and browser storage have been permanently deleted.
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPrivacyState((prev) => ({ ...prev, dataClearedNotice: false }))
                }
                className="text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>

        <SafetyDisclaimerBanner
          onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
        />

        <ReportInputSection
          key={resetSignal}
          onAnalyzeFile={handleAnalyzeFile}
          onAnalyzePastedText={handleAnalyzePastedText}
          onAnalyzeManual={handleAnalyzeManual}
          onLoadSampleCurrent={handleLoadSampleCurrent}
          onLoadSamplePrevious={handleLoadSamplePrevious}
          onLoadSampleThyroid={handleLoadSampleThyroid}
          onLoadSampleAndCompare={handleLoadSampleAndCompare}
          isAnalyzing={isAnalyzing}
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage(null)}
          hasCurrentReport={Boolean(currentReport)}
        />

        {isAnalyzing && !currentReport && (
          <section
            aria-label="Analyzing laboratory report"
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold text-blue-800">
              <Sparkles className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Extracting biomarkers and preparing plain-language explanations...</span>
            </div>
            <div className="space-y-2.5">
              <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
            </div>
          </section>
        )}

        {!currentReport && !isAnalyzing ? (
          <section
            aria-label="Report preview placeholder"
            className="no-print rounded-xl border border-dashed border-slate-300 bg-white/90 px-6 py-12 text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-blue-700">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
              Your Plain-Language Report Will Appear Here
            </h2>
            <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
              Once you upload a laboratory PDF or image, paste lab portal text, enter values manually, or load a sample panel above, MedEasy will display an audio-ready summary, a searchable biomarker breakdown with glossary definitions, doctor visit questions, and multi-report trend comparisons.
            </p>
          </section>
        ) : null}

        {currentReport && (
          <div className="space-y-6">
            <SummaryCard
              report={currentReport}
              audienceMode={audienceMode}
              isTranslating={isTranslating}
              speechSupported={speech.isSupported}
              isSpeaking={speech.isSpeaking}
              isPaused={speech.isPaused}
              speechRate={speech.speechRate}
              onSpeechRateChange={speech.setSpeechRate}
              onToggleListen={handleToggleListen}
              onStopSpeech={speech.stop}
              onDownloadText={() =>
                downloadSummaryText(currentReport, {
                  comparisons,
                  previousDate: previousReport?.report_date,
                  redactPii,
                })
              }
              onPrintHandout={triggerPrintHandout}
            />

            <ResultsTable
              tests={currentReport.tests}
              onLoadSampleCurrent={handleLoadSampleCurrent}
            />

            <ErrorBoundary
              sectionName="Report Comparison"
              onReset={() => {
                setPreviousReport(null);
                setPreviousError(null);
              }}
            >
              <ReportComparisonSection
                currentReport={currentReport}
                previousReport={previousReport}
                onLoadSamplePrevious={handleLoadSamplePrevious}
                onUploadPreviousFile={handleUploadPreviousFile}
                onClearPrevious={() => {
                  setPreviousReport(null);
                  setPreviousError(null);
                }}
                isLoadingPrevious={isLoadingPrevious}
                previousError={previousError}
              />
            </ErrorBoundary>

            <DoctorQuestionsCard questions={currentReport.doctor_questions} />

            <ExportAndPrivacyPanel
              report={currentReport}
              comparisons={comparisons}
              previousDate={previousReport?.report_date}
              redactPii={redactPii}
              onToggleRedactPii={setRedactPii}
              onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
              onClearAllData={handleClearAllData}
            />

            <aside
              aria-label="Bottom clinical safety disclaimer"
              className="print-flat flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
              <p>{IMMUTABLE_MEDICAL_DISCLAIMER}</p>
            </aside>
          </div>
        )}
        </main>
      </ErrorBoundary>

      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-600 sm:px-6">
          <p>
            MedEasy — ClarityLab · Educational health literacy aid · Not a substitute for professional medical diagnosis or care.
          </p>
          <button
            type="button"
            onClick={() => setIsPrivacyModalOpen(true)}
            className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            Session Privacy &amp; Data Deletion
          </button>
        </div>
      </footer>

      <PrivacyControlModal
        isOpen={isPrivacyModalOpen}
        onClose={() => setIsPrivacyModalOpen(false)}
        onPermanentDelete={handleClearAllData}
        privacyState={privacyState}
      />
    </div>
  );
}
