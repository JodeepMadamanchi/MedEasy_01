/**
 * @module __tests__/WorkflowAndHooks.test
 * Targeted behavioral test suite covering speech synthesis controls, privacy modal
 * lifecycle, export clipboard/print/download fallbacks, file upload validation,
 * comparison upload/clear flows, and service endpoint mocking.
 */
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.tsx';
import { ExportAndPrivacyPanel } from '../components/ExportAndPrivacyPanel.tsx';
import { PrivacyControlModal } from '../components/PrivacyControlModal.tsx';
import { getSampleCurrentReport } from '../data/sampleReports.ts';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.ts';
import {
  analyzePastedLabText,
  analyzeReportFile,
  analyzeWithResult,
  GeminiServiceError,
  translateParsedReport,
} from '../services/geminiService.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

interface MockSpeechSetup {
  mockSpeech: {
    getVoices: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    speak: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
  };
  createdUtterances: Array<{
    text: string;
    lang: string;
    rate: number;
    voice: SpeechSynthesisVoice | null;
    onstart: (() => void) | null;
    onend: (() => void) | null;
    onerror: (() => void) | null;
  }>;
  listeners: Map<string, Set<() => void>>;
}

function installMockSpeechSynthesis(): MockSpeechSetup {
  const createdUtterances: MockSpeechSetup['createdUtterances'] = [];

  class MockUtterance {
    text: string;
    lang = 'en-US';
    rate = 1;
    voice: SpeechSynthesisVoice | null = null;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;

    constructor(text: string) {
      this.text = text;
      createdUtterances.push(this);
    }
  }

  const listeners = new Map<string, Set<() => void>>();
  const mockVoice = {
    lang: 'es-ES',
    name: 'Mock Spanish Voice',
    default: false,
    localService: true,
    voiceURI: 'mock-es',
  } as SpeechSynthesisVoice;

  const mockSpeech = {
    getVoices: vi.fn(() => [mockVoice]),
    addEventListener: vi.fn((evt: string, cb: () => void) => {
      if (!listeners.has(evt)) {
        listeners.set(evt, new Set());
      }
      listeners.get(evt)?.add(cb);
    }),
    removeEventListener: vi.fn((evt: string, cb: () => void) => {
      listeners.get(evt)?.delete(cb);
    }),
    speak: vi.fn((utterance: MockUtterance) => {
      utterance.onstart?.();
    }),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(),
  };

  vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance);
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    writable: true,
    value: mockSpeech,
  });

  return { mockSpeech, createdUtterances, listeners };
}

describe('useSpeechSynthesis Hook', () => {
  it('supports speak, pause/resume, rate changes, voice selection, and stop cleanup', () => {
    const { mockSpeech, createdUtterances } = installMockSpeechSynthesis();
    const { result, unmount } = renderHook(() => useSpeechSynthesis());

    expect(result.current.isSupported).toBe(true);
    expect(result.current.voicesLoaded).toBe(true);

    act(() => {
      result.current.setSpeechRate(0.85);
    });
    expect(result.current.speechRate).toBe(0.85);

    act(() => {
      result.current.speak('   ', 'English');
    });
    expect(createdUtterances).toHaveLength(0);

    act(() => {
      result.current.speak('Sus resultados de laboratorio están disponibles.', 'Spanish');
    });
    expect(mockSpeech.speak).toHaveBeenCalledTimes(1);
    expect(result.current.isSpeaking).toBe(true);
    expect(createdUtterances[0].lang).toBe('es-ES');
    expect(createdUtterances[0].voice?.name).toBe('Mock Spanish Voice');

    act(() => {
      result.current.pauseOrResume();
    });
    expect(mockSpeech.pause).toHaveBeenCalledTimes(1);
    expect(result.current.isPaused).toBe(true);

    act(() => {
      result.current.pauseOrResume();
    });
    expect(mockSpeech.resume).toHaveBeenCalledTimes(1);
    expect(result.current.isPaused).toBe(false);

    act(() => {
      createdUtterances[0].onend?.();
    });
    expect(result.current.isSpeaking).toBe(false);

    act(() => {
      result.current.speak('Second playback', 'English');
      createdUtterances[1].onerror?.();
    });
    expect(result.current.isSpeaking).toBe(false);

    act(() => {
      result.current.speak('Before stop', 'English');
      result.current.stop();
    });
    expect(result.current.isSpeaking).toBe(false);

    unmount();
    expect(mockSpeech.cancel).toHaveBeenCalled();
  });

  it('degrades gracefully when Web Speech API is absent', () => {
    Reflect.deleteProperty(window, 'speechSynthesis');
    const { result } = renderHook(() => useSpeechSynthesis());

    expect(result.current.isSupported).toBe(false);
    act(() => {
      result.current.speak('Test', 'English');
      result.current.pauseOrResume();
      result.current.stop();
    });
    expect(result.current.isSpeaking).toBe(false);
  });
});

describe('PrivacyControlModal & ExportAndPrivacyPanel', () => {
  it('handles modal open, Escape close, backdrop close, cleared notice, and permanent wipe', () => {
    const onClose = vi.fn();
    const onPermanentDelete = vi.fn();

    const { rerender } = render(
      <PrivacyControlModal
        isOpen={false}
        onClose={onClose}
        onPermanentDelete={onPermanentDelete}
        privacyState={{
          transientOnly: true,
          sessionActive: true,
          lastClearedAt: null,
          hasUploadedFile: false,
          dataClearedNotice: false,
        }}
      />
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(
      <PrivacyControlModal
        isOpen={true}
        onClose={onClose}
        onPermanentDelete={onPermanentDelete}
        privacyState={{
          transientOnly: true,
          sessionActive: false,
          lastClearedAt: '2026-11-15T12:00:00.000Z',
          hasUploadedFile: false,
          dataClearedNotice: true,
        }}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText(/Last cleared:/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: /Permanently Delete All Session Data/i }));
    expect(onPermanentDelete).toHaveBeenCalledTimes(1);
  });

  it('copies clinician summary via Clipboard API and handles download and print actions', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    const createObjectUrlMock = vi.fn(() => 'blob:medeasy-test');
    const revokeObjectUrlMock = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    });
    const printMock = vi.fn();
    vi.stubGlobal('print', printMock);

    const onOpenPrivacyModal = vi.fn();
    const onClearAllData = vi.fn();
    const report = getSampleCurrentReport('English', 'patient');

    render(
      <ExportAndPrivacyPanel
        report={report}
        redactPii={true}
        onToggleRedactPii={vi.fn()}
        onOpenPrivacyModal={onOpenPrivacyModal}
        onClearAllData={onClearAllData}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Copy Summary$/i }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Copied Full Summary')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Download \.txt Summary/i }));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Print Clinician Handout/i }));
    expect(printMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Inspect Privacy Details/i }));
    expect(onOpenPrivacyModal).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Delete Session Now/i }));
    expect(onClearAllData).toHaveBeenCalledTimes(1);
  });
});

describe('File Upload Validation, Offline File Flow, Manual Controls, & Online Service Branch', () => {
  it('validates invalid file types, supports image preview + removal, and handles offline TXT report + comparison file upload', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline grading mode')));
    const createObjectUrlMock = vi.fn(() => 'blob:image-preview');
    const revokeObjectUrlMock = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    });

    const { container } = render(<App />);

    const fileInput = container.querySelector('#report-file-upload') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const invalidZip = new File(['PK'], 'archive.zip', { type: 'application/zip' });
    fireEvent.change(fileInput, { target: { files: [invalidZip] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file format/i);

    const validImage = new File(['img-bytes'], 'lab-photo.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [validImage] } });
    expect(screen.getByAltText('Selected lab report preview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Remove$/i }));
    expect(revokeObjectUrlMock).toHaveBeenCalled();

    const validTxt = new File(
      ['Report Date: 2026-11-28\nHemoglobin: 15.1 g/dL (13.5 - 17.5)\nTSH: 5.2 mIU/L (0.4 - 4.5)'],
      'panel.txt',
      { type: 'text/plain' }
    );
    fireEvent.change(fileInput, { target: { files: [validTxt] } });
    fireEvent.click(screen.getByRole('button', { name: /^Analyze Report$/i }));

    await waitFor(() => {
      expect(screen.getAllByText('TSH').length).toBeGreaterThan(0);
    });

    // Change language on a user-uploaded report to exercise translateParsedReport fallback
    const languageSelect = screen.getByLabelText('Report explanation language');
    fireEvent.change(languageSelect, { target: { value: 'Spanish' } });
    await waitFor(() => {
      expect(languageSelect).toHaveValue('Spanish');
    });

    // Upload a previous report TXT inside ReportComparisonSection, then clear it
    const prevInput = container.querySelector('#previous-report-upload') as HTMLInputElement;
    const prevTxt = new File(
      ['Report Date: 2026-05-01\nHemoglobin: 14.0 g/dL (13.5 - 17.5)\nTSH: 6.1 mIU/L (0.4 - 4.5)'],
      'prev-panel.txt',
      { type: 'text/plain' }
    );
    fireEvent.change(prevInput, { target: { files: [prevTxt] } });
    await waitFor(() => {
      expect(screen.getByText('2 Matched Biomarkers')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Clear Comparison/i }));
    expect(screen.getByText(/No previous report loaded for comparison yet/i)).toBeInTheDocument();

    // Non-medical uploaded file displays validation error cleanly without crashing
    const nonMedicalFile = new File(['Dinner Receipt\nPasta $18.00'], 'dinner.txt', {
      type: 'text/plain',
    });
    fireEvent.change(fileInput, { target: { files: [nonMedicalFile] } });
    fireEvent.click(screen.getByRole('button', { name: /^Analyze Report$/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/No laboratory biomarkers/i);
    });
  });

  it('handles manual quick-fill chips, add/remove row, incomplete validation, and TTS playback inside App', async () => {
    installMockSpeechSynthesis();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));

    render(<App />);

    // Speech playback and 0.85x slow toggle inside SummaryCard
    fireEvent.click(screen.getByRole('button', { name: /Listen/i }));
    expect(screen.getByRole('button', { name: /Pause/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /0\.85x Slow/i }));
    fireEvent.click(screen.getByRole('button', { name: /Stop/i }));

    // Manual tab interactions
    fireEvent.click(screen.getByRole('tab', { name: /Manual Test Entry/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ LDL/i }));
    expect(screen.getByLabelText('Test name for row 1')).toHaveValue('LDL Cholesterol');

    fireEvent.click(screen.getByRole('button', { name: /Add Test Row/i }));
    expect(screen.getByLabelText('Test name for row 3')).toBeInTheDocument();

    const removeButtons = screen.getAllByRole('button', { name: /Remove row/i });
    fireEvent.click(removeButtons[removeButtons.length - 1]);
    expect(screen.queryByLabelText('Test name for row 3')).toBeNull();

    // Incomplete row check
    fireEvent.change(screen.getByLabelText('Test name for row 2'), { target: { value: 'Sodium' } });
    fireEvent.click(screen.getByRole('button', { name: /Explain Lab Values/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/must include both a Test Name and a Result Value/i);
  });

  it('parses online /api/analyze-report responses and translates reports cleanly via fetch', async () => {
    const sample = getSampleCurrentReport('English', 'patient');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ report: sample }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const parsed = await analyzePastedLabText('Hemoglobin: 14.2 g/dL (13.5 - 17.5)', 'English');
    expect(parsed.is_valid_medical_report).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const file = new File(['Hemoglobin: 14.2 g/dL (13.5 - 17.5)'], 'report.txt', {
      type: 'text/plain',
    });
    const parsedFile = await analyzeReportFile(file, 'English');
    expect(parsedFile.tests.length).toBeGreaterThan(0);

    const translated = await translateParsedReport(sample, 'Hindi', 'caregiver');
    expect(translated.language).toBe('Hindi');

    const okRes = await analyzeWithResult(async () => sample);
    expect(okRes.ok).toBe(true);

    const errRes = await analyzeWithResult(async () => {
      throw new GeminiServiceError('INVALID_INPUT', 'Empty input');
    });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.error.code).toBe('INVALID_INPUT');
    }

    const unknownErrRes = await analyzeWithResult(async () => {
      throw new Error('Network failure');
    });
    expect(unknownErrRes.ok).toBe(false);
    if (!unknownErrRes.ok) {
      expect(unknownErrRes.error.code).toBe('MODEL_ERROR');
    }

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
    const { getSamplePreviousReport, getSampleThyroidReport } = await import('../data/sampleReports.ts');
    const trCurrent = await translateParsedReport(sample, 'Hindi', 'patient');
    expect(trCurrent.language).toBe('Hindi');
    const trPrev = await translateParsedReport(getSamplePreviousReport('English', 'patient'), 'Spanish', 'caregiver');
    expect(trPrev.language).toBe('Spanish');
    const trThyroid = await translateParsedReport(getSampleThyroidReport('English', 'patient'), 'Tamil', 'patient');
    expect(trThyroid.language).toBe('Tamil');
  });
});

describe('DoctorQuestionsCard, ResultsTable Search/Sort, & Caregiver/Privacy Flows', () => {
  it('supports copying all or prioritized doctor questions and handles clipboard fallback', async () => {
    const writeTextMock = vi.fn().mockRejectedValue(new Error('Clipboard blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
    const execCommandMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommandMock,
    });

    const { DoctorQuestionsCard } = await import('../components/DoctorQuestionsCard.tsx');
    render(
      <DoctorQuestionsCard
        questions={[
          'What does my LDL Cholesterol mean?',
          'Could daily meal habits affect blood glucose?',
          'Should we repeat Vitamin D in 3 months?',
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Copy Questions$/i }));
    await waitFor(() => {
      expect(screen.getByText('Copied Questions')).toBeInTheDocument();
    });
    expect(execCommandMock).toHaveBeenCalledWith('copy');

    const firstCheckbox = screen.getAllByRole('checkbox', { name: /Prioritize question:/i })[0];
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox).toBeChecked();
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox).not.toBeChecked();
  });

  it('exercises ResultsTable search filtering, clear search, and Status column sorting', async () => {
    render(<App />);

    const searchInput = screen.getByLabelText('Search biomarkers');
    fireEvent.change(searchInput, { target: { value: 'Hemoglobin' } });
    await waitFor(() => {
      expect(screen.queryByText('LDL Cholesterol')).toBeNull();
    });

    fireEvent.change(searchInput, { target: { value: '' } });
    await waitFor(() => {
      expect(screen.getAllByText('LDL Cholesterol').length).toBeGreaterThan(0);
    });

    const statusHeader = screen.getByRole('columnheader', { name: /Status/i });
    expect(statusHeader).toHaveAttribute('aria-sort', 'none');
    fireEvent.click(screen.getByRole('button', { name: /^Status$/i }));
    expect(statusHeader).toHaveAttribute('aria-sort', 'ascending');

    const sortSelect = screen.getByLabelText('Sort biomarkers');
    fireEvent.change(sortSelect, { target: { value: 'name_desc' } });
    fireEvent.change(sortSelect, { target: { value: 'status_desc' } });
  });

  it('opens Privacy modal from Header, plays Caregiver TTS summary, wipes and dismisses banner', () => {
    installMockSpeechSynthesis();
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Privacy & Data Handling/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Caregiver View/i }));
    fireEvent.click(screen.getByRole('button', { name: /Listen/i }));
    expect(screen.getByRole('button', { name: /Pause/i })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Clear & Delete All Data/i })[0]);
    const dismissBtn = screen.getByRole('button', { name: /Dismiss/i });
    fireEvent.click(dismissBtn);
    expect(screen.queryByRole('button', { name: /Dismiss/i })).toBeNull();
  });

  it('uses clipboard execCommand fallback inside ExportAndPrivacyPanel when navigator.clipboard fails', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
    });
    const execCommandMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommandMock,
    });

    render(
      <ExportAndPrivacyPanel
        report={getSampleCurrentReport('English', 'patient')}
        redactPii={false}
        onToggleRedactPii={vi.fn()}
        onOpenPrivacyModal={vi.fn()}
        onClearAllData={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Copy Summary$/i }));
    await waitFor(() => {
      expect(screen.getByText('Copied Full Summary')).toBeInTheDocument();
    });
    expect(execCommandMock).toHaveBeenCalledWith('copy');
  });

  it('lists skipped tests cleanly in ReportComparisonSection when units do not match across dates', async () => {
    const { ReportComparisonSection } = await import('../components/ReportComparisonSection.tsx');
    const current = getSampleCurrentReport('English', 'patient');
    const previous = {
      ...getSampleCurrentReport('English', 'patient'),
      report_date: '2026-06-10',
      tests: current.tests.map((t) =>
        t.test_name === 'Fasting Blood Glucose'
          ? { ...t, result: '5.3', numeric_value: 5.3, unit: 'mmol/L' }
          : t
      ),
    };

    render(
      <ReportComparisonSection
        currentReport={current}
        previousReport={previous}
        onLoadSamplePrevious={vi.fn()}
        onUploadPreviousFile={vi.fn().mockResolvedValue(undefined)}
        onClearPrevious={vi.fn()}
        isLoadingPrevious={false}
        previousError={null}
      />
    );

    expect(
      screen.getByText(/Skipped due to incompatible measurement units \(1\):/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/mmol\/L vs mg\/dL/i)).toBeInTheDocument();
  });

  it('toggles Large Text / High Contrast mode and opens inline highlighted glossary definitions in explanations', () => {
    const { container } = render(<App />);

    const hcBtn = screen.getByRole('button', { name: /Large Text \/ High Contrast/i });
    expect(hcBtn).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(hcBtn);
    expect(hcBtn).toHaveAttribute('aria-pressed', 'true');
    expect(container.firstElementChild).toHaveClass('a11y-high-contrast');

    const termBtns = screen.getAllByRole('button', { name: /Define medical term/i });
    expect(termBtns.length).toBeGreaterThan(0);
    fireEvent.click(termBtns[0]);
    expect(termBtns[0]).toHaveAttribute('aria-expanded', 'true');
    const closeDefBtn = screen.getByRole('button', { name: /Close definition for/i });
    fireEvent.click(closeDefBtn);
    expect(screen.queryByRole('button', { name: /Close definition for/i })).toBeNull();
  });

  it('covers rawTextParser, exportUtils, rangeParser, and geminiService edge branches cleanly', async () => {
    const { extractReadableTextFromBuffer, extractReportDateFromText } = await import(
      '../utils/rawTextParser.ts'
    );
    const { formatReportAsText } = await import('../utils/exportUtils.ts');
    const { analyzeManualLabEntries, validateUploadFile } = await import(
      '../services/geminiService.ts'
    );

    expect(extractReadableTextFromBuffer(new ArrayBuffer(0), 'text/plain')).toBe('');
    expect(extractReadableTextFromBuffer(new Uint8Array([0xff, 0xfe, 0x00]).buffer, 'application/octet-stream')).toBe('');
    expect(extractReadableTextFromBuffer(new TextEncoder().encode('{bad json').buffer, 'application/json')).toBe('{bad json');
    expect(extractReportDateFromText('Unrelated lines')).toBe('Unknown');

    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.pdf', {
      type: 'application/pdf',
    });
    expect(() => validateUploadFile(oversized)).toThrowError(GeminiServiceError);

    const sample = { ...getSampleCurrentReport('English', 'caregiver'), audience_mode: 'caregiver' as const };
    const exportedText = formatReportAsText(
      sample,
      [
        {
          test_name: 'Urine Ketones',
          unit: '—',
          previous_value: 'Negative',
          previous_numeric: null,
          previous_status: 'Within Range',
          current_value: 'Trace',
          current_numeric: null,
          current_status: 'Borderline',
          reference_range: 'Negative',
          delta: null,
          percent_change: null,
          trend: 'Moved Out of Range',
        },
        {
          test_name: 'Blasts',
          unit: '%',
          previous_value: '0',
          previous_numeric: 0,
          previous_status: 'Within Range',
          current_value: '1.2',
          current_numeric: 1.2,
          current_status: 'Within Range',
          reference_range: '0 - 2',
          delta: 1.2,
          percent_change: null,
          trend: 'Increased',
        },
      ],
      '2026-06-10'
    );
    expect(exportedText).toContain('Caregiver View');
    expect(exportedText).toContain('Change: N/A');
    expect(exportedText).toContain('Change: +1.2');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          report: {
            is_valid_medical_report: false,
            validation_message: 'Gibberish manual entry',
            report_date: 'Unknown',
            concise_summary: '',
            tests: [],
            doctor_questions: [],
          },
        }),
      })
    );

    await expect(
      analyzeManualLabEntries(
        [{ id: 'r1', test_name: 'Foo', result: 'Bar', unit: '', reference_range: '' }],
        'English',
        '2026-11-15',
        'patient'
      )
    ).rejects.toThrowError(/Gibberish manual entry/i);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ report: sample }),
      })
    );
    const onlineManual = await analyzeManualLabEntries(
      [{ id: 'r1', test_name: 'Hemoglobin', result: '14.2', unit: 'g/dL', reference_range: '13.5 - 17.5' }],
      'English',
      '2026-11-15',
      'caregiver'
    );
    expect(onlineManual.is_valid_medical_report).toBe(true);
  });
});

