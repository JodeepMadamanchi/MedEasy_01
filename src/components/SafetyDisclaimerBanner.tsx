/**
 * @module components/SafetyDisclaimerBanner
 * Accessible top-of-workspace banner presenting the immutable educational disclaimer
 * and transient in-session privacy notice.
 */
import { Lock, ShieldAlert } from 'lucide-react';
import type { JSX } from 'react';
import {
  IMMUTABLE_MEDICAL_DISCLAIMER,
  PRIVACY_POLICY_NOTICE,
} from '../constants/safety.ts';

interface SafetyDisclaimerBannerProps {
  onOpenPrivacyModal: () => void;
}

export function SafetyDisclaimerBanner({
  onOpenPrivacyModal,
}: SafetyDisclaimerBannerProps): JSX.Element {
  return (
    <section
      aria-label="Medical safety disclaimer and session privacy notice"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="grid gap-4 md:grid-cols-12 md:items-start">
        <div className="flex items-start gap-3 md:col-span-7">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Clinical Safety &amp; Educational Notice
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              {IMMUTABLE_MEDICAL_DISCLAIMER}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 border-t border-slate-100 pt-3 md:col-span-5 md:border-l md:border-t-0 md:pl-5 md:pt-0">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Transient In-Session Privacy
              </h2>
              <button
                type="button"
                onClick={onOpenPrivacyModal}
                className="no-print rounded text-xs font-medium text-blue-700 underline underline-offset-2 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              >
                Privacy details
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              {PRIVACY_POLICY_NOTICE}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
