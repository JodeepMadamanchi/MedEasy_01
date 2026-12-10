/**
 * @module __tests__/AppIntegration.test
 * End-to-end component integration test suite simulating patient and caregiver
 * workflows across disclaimers, 4 input tabs, audience toggle, panel grouping,
 * glossary popovers, 3-way filtering & sorting, doctor question prep, PII export,
 * keyboard/ARIA accessibility landmarks, and permanent data wipe.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import type { JSX } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App.tsx';
import { ErrorBoundary } from '../components/ErrorBoundary.tsx';
import { ResultsTable } from '../components/ResultsTable.tsx';
import { MEDICAL_DISCLAIMER, PRIVACY_POLICY_NOTICE } from '../constants/safety.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function assertAllControlsHaveAccessibleNamesAndUniqueIds(container: HTMLElement): void {
  const seenIds = new Set<string>();
  container.querySelectorAll('[id]').forEach((el) => {
    const id = el.getAttribute('id') ?? '';
    expect(seenIds.has(id), `Duplicate DOM id detected: "${id}"`).toBe(false);
    seenIds.add(id);
  });

  container.querySelectorAll('input, select, textarea').forEach((control) => {
    const id = control.getAttribute('id');
    const ariaLabel = control.getAttribute('aria-label');
    const hasPairedLabel = Boolean(
      id && container.querySelector(`label[for="${id}"]`)
    );
    expect(
      Boolean((ariaLabel && ariaLabel.trim().length > 0) || hasPairedLabel),
      `Form control missing accessible name: ${control.outerHTML}`
    ).toBe(true);
  });
}

describe('MedEasy App End-to-End Integration Suite', () => {
  it('renders disclaimers, filters Out of Range and Within Range, compares reports, and wipes session data', () => {
    window.localStorage.setItem('medeasy_test_probe', 'temp');
    window.sessionStorage.setItem('medeasy_session_probe', 'temp');

    render(<App />);

    expect(screen.getAllByText(MEDICAL_DISCLAIMER).length).toBeGreaterThan(0);
    expect(screen.getAllByText(PRIVACY_POLICY_NOTICE).length).toBeGreaterThan(0);

    const sampleButton = screen.getByRole('button', {
      name: /Sample Current Report/i,
    });
    fireEvent.click(sampleButton);

    expect(screen.getByText('Plain-Language Overview')).toBeInTheDocument();
    expect(screen.getAllByText('Hemoglobin').length).toBeGreaterThan(0);
    expect(screen.getAllByText('LDL Cholesterol').length).toBeGreaterThan(0);

    const gaugeBars = screen.getAllByRole('img', { name: /range position/i });
    expect(gaugeBars.length).toBeGreaterThan(0);

    const outOfRangeBtn = screen.getByRole('button', { name: /Out of Range Only/i });
    fireEvent.click(outOfRangeBtn);
    expect(outOfRangeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Hemoglobin')).toBeNull();
    expect(screen.getAllByText('LDL Cholesterol').length).toBeGreaterThan(0);

    const withinRangeBtn = screen.getByRole('button', { name: /Within Range \(6\)/i });
    fireEvent.click(withinRangeBtn);
    expect(screen.getAllByText('Hemoglobin').length).toBeGreaterThan(0);
    expect(screen.queryByText('LDL Cholesterol')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /All Tests/i }));
    const sortSelect = screen.getByLabelText('Sort biomarkers');
    fireEvent.change(sortSelect, { target: { value: 'name_asc' } });

    fireEvent.click(screen.getByRole('button', { name: /Compare Reports/i }));
    expect(screen.getByText('Improved')).toBeInTheDocument();
    expect(screen.getByText('Moved Out of Range')).toBeInTheDocument();

    const clearButtons = screen.getAllByRole('button', { name: /Clear & Delete All Data/i });
    fireEvent.click(clearButtons[0]);

    expect(screen.getByText('Your Plain-Language Report Will Appear Here')).toBeInTheDocument();
    expect(screen.queryByText('Plain-Language Overview')).toBeNull();
    expect(
      screen.getByText(
        /All session data, uploaded file references, and browser storage have been permanently deleted/i
      )
    ).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('switches immediately between Patient View and Caregiver View framing', () => {
    render(<App />);

    expect(screen.getByText(/Most of your general blood count/i)).toBeInTheDocument();

    const caregiverBtn = screen.getByRole('button', { name: /Caregiver View/i });
    fireEvent.click(caregiverBtn);
    expect(caregiverBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Most of your loved one's general blood count/i)).toBeInTheDocument();

    const patientBtn = screen.getByRole('button', { name: /Patient View/i });
    fireEvent.click(patientBtn);
    expect(screen.getByText(/Most of your general blood count/i)).toBeInTheDocument();
  });

  it('supports Paste Raw Lab Text mode with valid lab lines and rejects non-medical text cleanly', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline fallback test')));

    render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: /Paste Raw Lab Text/i }));

    const textarea = screen.getByLabelText(/Paste patient portal text/i);
    fireEvent.change(textarea, {
      target: {
        value: 'TSH: 4.82 mIU/L (Ref: 0.40 - 4.50)\nALT: 22 U/L (Ref: 7 - 56)',
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /Analyze Pasted Text/i }));

    await waitFor(() => {
      expect(screen.getAllByText('TSH').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('ALT').length).toBeGreaterThan(0);

    fireEvent.change(textarea, { target: { value: 'Coffee shop receipt $5.50' } });
    fireEvent.click(screen.getByRole('button', { name: /Analyze Pasted Text/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  it('evaluates dynamic custom Manual Test Entry rows offline using unique ARIA labels', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline fallback test')));

    render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: /Manual Test Entry/i }));

    const testNameInput = screen.getByLabelText('Test name for row 1');
    const resultInput = screen.getByLabelText('Result value for row 1');
    const unitInput = screen.getByLabelText('Unit for row 1');
    const rangeInput = screen.getByLabelText('Reference range for row 1');

    fireEvent.change(testNameInput, { target: { value: 'Ferritin' } });
    fireEvent.change(resultInput, { target: { value: '18' } });
    fireEvent.change(unitInput, { target: { value: 'ng/mL' } });
    fireEvent.change(rangeInput, { target: { value: '30 - 300' } });

    fireEvent.click(screen.getByRole('button', { name: /Explain Lab Values/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Ferritin').length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText('Below Range').length).toBeGreaterThan(0);
    expect(screen.getByText(/My Ferritin \(18 ng\/mL\) was below range/i)).toBeInTheDocument();
  });

  it('toggles between Flat Table and Group by Panel organ-system layout', () => {
    render(<App />);

    const groupBtn = screen.getByRole('button', { name: /Group by Panel/i });
    fireEvent.click(groupBtn);
    expect(groupBtn).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Complete Blood Count (CBC)')).toBeInTheDocument();
    expect(screen.getByText('Lipid Profile')).toBeInTheDocument();
    expect(screen.getByText('Blood Sugar & Metabolic')).toBeInTheDocument();
    expect(screen.getByText('Kidney & Liver Function')).toBeInTheDocument();
    expect(screen.getByText('Vitamins & Electrolytes')).toBeInTheDocument();

    const flatBtn = screen.getByRole('button', { name: /Flat Table/i });
    fireEvent.click(flatBtn);
    expect(flatBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Complete Blood Count (CBC)')).toBeNull();
  });

  it('loads the 3rd Thyroid & Metabolic Checkup sample and Load Sample & Compare Both Dates shortcut', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('tab', { name: /1-Click Sample Reports/i }));
    fireEvent.click(screen.getByRole('button', { name: /Load Thyroid & Metabolic Checkup/i }));

    expect(screen.getAllByText('TSH').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Free T4').length).toBeGreaterThan(0);
    expect(screen.getAllByText('HbA1c').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Load Sample & Compare Both Dates/i }));
    expect(screen.getByText('9 Matched Biomarkers')).toBeInTheDocument();
  });

  it('opens and closes the offline Medical Glossary popover inside ResultsTable', () => {
    render(<App />);

    const glossaryBtn = screen.getByRole('button', { name: /^Glossary info for Hemoglobin$/i });
    fireEvent.click(glossaryBtn);
    expect(glossaryBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Hemoglobin — Blood Hemoglobin/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Close glossary for Hemoglobin/i }));
    expect(screen.queryByText(/Hemoglobin — Blood Hemoglobin/i)).toBeNull();
  });

  it('supports prioritizing and adding custom doctor questions plus toggling PII export redaction', () => {
    render(<App />);

    const firstCheckbox = screen.getAllByRole('checkbox', { name: /Prioritize question:/i })[0];
    fireEvent.click(firstCheckbox);
    expect(screen.getByRole('button', { name: /Copy Priority \(1\)/i })).toBeInTheDocument();

    const customInput = screen.getByLabelText(/Add a custom question for your doctor/i);
    fireEvent.change(customInput, { target: { value: 'Should I repeat Vitamin D after winter?' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Question/i }));
    expect(screen.getByText('Should I repeat Vitamin D after winter?')).toBeInTheDocument();

    const redactCheckbox = screen.getByLabelText(/Redact Personal Identifiers/i);
    expect(redactCheckbox).not.toBeChecked();
    fireEvent.click(redactCheckbox);
    expect(redactCheckbox).toBeChecked();
  });

  it('provides Skip to main content anchor and scope="col" headers on all tables', () => {
    const { container } = render(<App />);

    const skipLink = screen.getByRole('link', { name: /Skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    expect(container.querySelector('#main-content')).not.toBeNull();

    const headers = container.querySelectorAll('table th');
    expect(headers.length).toBeGreaterThan(0);
    headers.forEach((th) => {
      expect(th.getAttribute('scope')).toBe('col');
    });
  });

  it('passes programmatic DOM accessibility audit across landmarks, regions, unique IDs, form labels, and aria-sort', () => {
    const { container } = render(<App />);

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    expect(screen.getByRole('region', { name: 'Summary' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Biomarker Results' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Report Comparison' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Doctor Questions' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Privacy & Export' })).toBeInTheDocument();

    expect(screen.getAllByText(MEDICAL_DISCLAIMER).length).toBeGreaterThan(0);

    const testNameHeader = screen.getByRole('columnheader', { name: /Test Name/i });
    expect(testNameHeader).toHaveAttribute('aria-sort', 'none');
    fireEvent.click(screen.getByRole('button', { name: /^Test Name$/i }));
    expect(testNameHeader).toHaveAttribute('aria-sort', 'ascending');

    assertAllControlsHaveAccessibleNamesAndUniqueIds(container);

    fireEvent.click(screen.getByRole('tab', { name: /Paste Raw Lab Text/i }));
    assertAllControlsHaveAccessibleNamesAndUniqueIds(container);

    fireEvent.click(screen.getByRole('tab', { name: /Manual Test Entry/i }));
    assertAllControlsHaveAccessibleNamesAndUniqueIds(container);
  });

  it('renders a clear non-crashing empty state when a parsed report yields zero biomarkers', () => {
    let sampleClicked = false;
    render(
      <ResultsTable
        tests={[]}
        onLoadSampleCurrent={() => {
          sampleClicked = true;
        }}
      />
    );

    expect(
      screen.getByText('No laboratory biomarkers were detected in this report.')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Load Sample Current Report/i }));
    expect(sampleClicked).toBe(true);
  });

  it('catches rendering exceptions via ErrorBoundary and recovers cleanly on reset', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    function FaultyPanel(): JSX.Element {
      if (shouldThrow) {
        throw new Error('Simulated malformed state failure');
      }
      return <p>Recovered Workspace Content</p>;
    }

    let resetTriggered = false;
    render(
      <ErrorBoundary
        sectionName="Laboratory Workspace"
        onReset={() => {
          shouldThrow = false;
          resetTriggered = true;
        }}
      >
        <FaultyPanel />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Something interrupted Laboratory Workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/Simulated malformed state failure/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset Session & Recover/i }));
    expect(resetTriggered).toBe(true);
    expect(screen.getByText('Recovered Workspace Content')).toBeInTheDocument();
    consoleErrorSpy.mockRestore();
  });

  it('passes automated axe-core WCAG 2.1 AA audit on both initial landing state and active report results state', async () => {
    const { container } = render(<App />);

    // 1. Active report results state (SummaryCard, ResultsTable, RangeGaugeBar, DoctorQuestionsCard, Export & Comparison)
    fireEvent.click(screen.getByRole('button', { name: /Load Sample & Compare Both Dates/i }));
    expect(screen.getByText('9 Matched Biomarkers')).toBeInTheDocument();

    const activeResultsAudit = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(activeResultsAudit.violations).toEqual([]);

    // 2. Initial / wiped landing state (input tabs, sample presets, safety disclaimer, privacy banner)
    fireEvent.click(screen.getAllByRole('button', { name: /Clear & Delete All Data/i })[0]);
    expect(screen.getByText('Your Plain-Language Report Will Appear Here')).toBeInTheDocument();

    const landingAudit = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(landingAudit.violations).toEqual([]);
  });
});
