/**
 * @module components/PrivacyControlModal
 * Accessible modal explaining transient in-session processing and providing
 * one-click permanent session data and browser storage deletion.
 */
import { CheckCircle2, Lock, ServerOff, ShieldCheck, Trash2, X } from 'lucide-react';
import { type JSX, useEffect } from 'react';
import { PRIVACY_POLICY_NOTICE } from '../constants/safety.ts';
import type { PrivacyState } from '../types/report.ts';

interface PrivacyControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPermanentDelete: () => void;
  privacyState: PrivacyState;
}

export function PrivacyControlModal({
  isOpen,
  onClose,
  onPermanentDelete,
  privacyState,
}: PrivacyControlModalProps): JSX.Element | null {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="privacy-modal-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                Privacy &amp; Data Handling Controls
              </h2>
              <p className="text-xs text-slate-600">
                How MedEasy handles your laboratory documents
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy controls"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-sm leading-relaxed text-slate-700">{PRIVACY_POLICY_NOTICE}</p>

          <ul className="space-y-2.5 text-xs text-slate-600">
            <li className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <ServerOff className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-slate-900">
                  Zero Server Database Storage:
                </strong>{' '}
                Uploaded PDFs, images, pasted lab text, and manual entries are transmitted solely for immediate single-request interpretation and are never written to a database or user profile.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-slate-900">
                  In-Memory Browser State Only:
                </strong>{' '}
                Your active report summary lives strictly in temporary page memory and vanishes automatically when you refresh or close this tab.
              </span>
            </li>
          </ul>

          {privacyState.dataClearedNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>
                All active report data, uploaded file references, and browser storage have been permanently cleared.
              </span>
            </div>
          )}

          {privacyState.lastClearedAt && (
            <p className="text-xs font-mono text-slate-600">
              Last cleared: {new Date(privacyState.lastClearedAt).toLocaleTimeString()}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
          >
            Close
          </button>

          <button
            type="button"
            onClick={onPermanentDelete}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-rose-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Permanently Delete All Session Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}
