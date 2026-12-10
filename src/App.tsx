import { CheckCircle2, FileSearch, Sparkles } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { DoctorQuestionsCard } from './components/DoctorQuestionsCard.tsx';
import { Header } from './components/Header.tsx';
import { PrivacyControlModal } from './components/PrivacyControlModal.tsx';
import { ReportComparisonSection } from './components/ReportComparisonModalOrSection.tsx';
import { ReportInputSection } from './components/ReportInputSection.tsx';
import { ResultsTable } from './components/ResultsTable.tsx';
import { SafetyDisclaimerBanner } from './components/SafetyDisclaimerBanner.tsx';
import { SummaryCard } from './components/SummaryCard.tsx';
import {
  getSampleCurrentReport,
  getSamplePreviousReport,
} from './data/sampleReports.ts';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis.ts';
import {
  analyzeManualLabEntries,
  analyzeReportFile,
  GeminiServiceError,
  translateParsedReport,
} from './services/geminiService.ts';
import type {
  ManualLabRow,
  ParsedHealthReport,
  PrivacyState,
  SupportedLanguage,
} from './types/report.ts';
import { compareReports } from './utils/comparisonEngine.ts';
import { downloadSummaryText, triggerPrintHandout } from './utils/exportUtils.ts';

export default function App() {
  const [language, setLanguage] = useState<SupportedLanguage>('English');
  const [currentReport, setCurrentReport] = useState<ParsedHealthReport | null>(null);
  const [previousReport, setPreviousReport] = useState<ParsedHealthReport | null>(null);
  const [isSampleCurrent, setIsSampleCurrent] = useState<boolean>(false);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isLoadingPrevious, setIsLoadingPrevious] = useState<boolean>(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previousError, setPreviousError] = useState<string | null>(null);

  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState<boolean>(false);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const [privacyState, setPrivacyState] = useState<PrivacyState>({
    transientOnly: true,
    sessionActive: false,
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
        const report = await analyzeReportFile(file, language);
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
    [language, speech]
  );

  const handleAnalyzeManual = useCallback(
    async (rows: ManualLabRow[], reportDate: string) => {
      speech.stop();
      setIsAnalyzing(true);
      setErrorMessage(null);

      try {
        const report = await analyzeManualLabEntries(rows, language, reportDate);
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
    [language, speech]
  );

  const handleLoadSampleCurrent = useCallback(() => {
    speech.stop();
    setErrorMessage(null);
    setCurrentReport(getSampleCurrentReport(language));
    setIsSampleCurrent(true);
    setPrivacyState((prev) => ({
      ...prev,
      sessionActive: true,
      hasUploadedFile: false,
      dataClearedNotice: false,
    }));
  }, [language, speech]);

  const handleLoadSamplePrevious = useCallback(() => {
    setPreviousError(null);
    const samplePrev = getSamplePreviousReport(language);
    setPreviousReport(samplePrev);
    if (!currentReport) {
      setCurrentReport(getSampleCurrentReport(language));
      setIsSampleCurrent(true);
    }
    setPrivacyState((prev) => ({
      ...prev,
      sessionActive: true,
      dataClearedNotice: false,
    }));
  }, [currentReport, language]);

  const handleUploadPreviousFile = useCallback(
    async (file: File) => {
      setIsLoadingPrevious(true);
      setPreviousError(null);
      try {
        const parsedPrev = await analyzeReportFile(file, language);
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
    [language]
  );

  const handleLanguageChange = useCallback(
    async (nextLanguage: SupportedLanguage) => {
      speech.stop();
      setLanguage(nextLanguage);

      if (!currentReport) {
        return;
      }

      if (isSampleCurrent) {
        setCurrentReport(getSampleCurrentReport(nextLanguage));
        return;
      }

      setIsTranslating(true);
      setErrorMessage(null);
      try {
        const translated = await translateParsedReport(currentReport, nextLanguage);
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
    [currentReport, isSampleCurrent, speech]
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
      speech.speak(currentReport.concise_summary, language);
    }
  }, [currentReport, language, speech]);

  const hasActiveData = Boolean(currentReport || previousReport || errorMessage);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        language={language}
        onLanguageChange={(lang) => void handleLanguageChange(lang)}
        onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
        onClearAllData={handleClearAllData}
        hasActiveData={hasActiveData}
        isTranslating={isTranslating}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {privacyState.dataClearedNotice && (
          <div
            role="status"
            className="no-print flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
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
              className="text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950"
            >
              Dismiss
            </button>
          </div>
        )}

        <SafetyDisclaimerBanner
          onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
        />

        <ReportInputSection
          onAnalyzeFile={handleAnalyzeFile}
          onAnalyzeManual={handleAnalyzeManual}
          onLoadSampleCurrent={handleLoadSampleCurrent}
          onLoadSamplePrevious={handleLoadSamplePrevious}
          isAnalyzing={isAnalyzing}
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage(null)}
          resetSignal={resetSignal}
          hasCurrentReport={Boolean(currentReport)}
          hasPreviousReport={Boolean(previousReport)}
        />

        {isAnalyzing && !currentReport && (
          <section
            aria-label="Analyzing laboratory report"
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold text-teal-800">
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
            className="no-print rounded-xl border border-dashed border-slate-300 bg-white/80 px-6 py-12 text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-teal-700">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
              Your Plain-Language Report Will Appear Here
            </h2>
            <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
              Once you upload a laboratory PDF or image, enter values manually, or load a sample panel above, ClarityLab will display an audio-ready summary, a searchable biomarker breakdown, doctor visit questions, and multi-report trend comparisons.
            </p>
          </section>
        ) : null}

        {currentReport && (
          <div className="space-y-6">
            <SummaryCard
              report={currentReport}
              isTranslating={isTranslating}
              speechSupported={speech.isSupported}
              isSpeaking={speech.isSpeaking}
              isPaused={speech.isPaused}
              onToggleListen={handleToggleListen}
              onStopSpeech={speech.stop}
              onDownloadText={() =>
                downloadSummaryText(
                  currentReport,
                  comparisons,
                  previousReport?.report_date
                )
              }
              onPrintHandout={triggerPrintHandout}
            />

            <ResultsTable tests={currentReport.tests} />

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

            <DoctorQuestionsCard questions={currentReport.doctor_questions} />
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <p>
            ClarityLab · Educational health literacy aid · Not a substitute for professional medical diagnosis or care.
          </p>
          <button
            type="button"
            onClick={() => setIsPrivacyModalOpen(true)}
            className="font-medium text-teal-700 underline underline-offset-2 hover:text-teal-800"
          >
            Session Privacy & Data Deletion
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
