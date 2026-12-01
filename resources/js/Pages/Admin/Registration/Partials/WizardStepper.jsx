import { memo } from 'react';

function WizardStepper({ steps, currentStep, onStepClick }) {
    return (
        <nav aria-label="Langkah registrasi">
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {steps.map((label, index) => {
                    const stepNumber = index + 1;
                    const isActive = currentStep === stepNumber;

                    return (
                        <li key={label}>
                            <button
                                type="button"
                                onClick={() => onStepClick(stepNumber)}
                                aria-current={isActive ? 'step' : undefined}
                                className={`flex h-full min-h-11 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c2272d] ${isActive
                                    ? 'border-[#c2272d] bg-rose-50 text-slate-950 dark:bg-rose-950/30 dark:text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'}`}
                            >
                                <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-400">{stepNumber}.</span>
                                <span className="min-w-0 break-words">{label}</span>
                            </button>
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

export default memo(WizardStepper);
