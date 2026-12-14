import { useEffect, useId, useRef, useState } from 'react';

// Alternate headline: 'Every game, every stat, all in one place.'
const ONBOARDING_HEADLINE = "See your player's season, game by game.";

const SUBHEAD = "Track points, rebounds, assists and shooting from any phone. Here's how it works.";

const STEPS = [
  "Add your player. Their name, and that's it.",
  'Add a season. Winter league, travel team, school, so every game lands in the right place.',
  'Add a game. Fill in the stats after the buzzer, and their averages update automatically.',
];

/**
 * First-run overlay. Get started is the only close control. The checkbox
 * value is reported to the parent, which decides what to store.
 */
const OnboardingSplash = ({ onGetStarted }) => {
  const titleId = useId();
  const bodyId = useId();
  const checkboxId = useId();
  const dialogRef = useRef(null);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const finish = () => {
    if (closing) return;
    setClosing(true);
    onGetStarted(dontShowAgain);
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/60 sm:flex sm:items-center sm:justify-center sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="h-full w-full overflow-y-auto overscroll-contain bg-white outline-none sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:max-w-lg sm:rounded-3xl sm:shadow-2xl"
      >
        <div className="flex min-h-full flex-col sm:min-h-0">
        <div className="h-1.5 shrink-0 bg-orange-600 sm:rounded-t-3xl" />
        <div className="flex flex-1 flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8 sm:pb-8 sm:pt-7">
          <div className="mb-4 flex items-center gap-2 sm:mb-5">
            <img src="/favicon.svg" alt="" width="28" height="28" className="h-7 w-7 shrink-0" />
            <span className="text-sm font-black tracking-tight text-slate-900">
              Hoop<span className="text-orange-600">Stats</span>
            </span>
          </div>

          <h2 id={titleId} className="text-[1.65rem] font-black leading-[1.15] tracking-tight text-slate-900 sm:text-3xl">
            {ONBOARDING_HEADLINE}
          </h2>
          <p id={bodyId} className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
            {SUBHEAD}
          </p>

          <ol className="mt-5 list-none space-y-3 p-0 sm:mt-6">
            {STEPS.map((text, index) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-orange-600 text-sm font-black text-white" aria-hidden="true">
                  {index + 1}
                </span>
                <p className="min-w-0 pt-0.5 text-sm leading-snug text-slate-800">{text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-auto pt-6 sm:mt-8 sm:pt-0">
            <label htmlFor={checkboxId} className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-sm font-semibold text-slate-700">
              <input
                id={checkboxId}
                type="checkbox"
                checked={dontShowAgain}
                onChange={(event) => setDontShowAgain(event.target.checked)}
                className="h-5 w-5 shrink-0 accent-orange-600"
              />
              Don&apos;t show this again
            </label>
            <button
              type="button"
              onClick={finish}
              disabled={closing}
              className="mt-3 w-full rounded-2xl bg-orange-600 py-3.5 text-base font-bold text-white shadow-md hover:bg-orange-700 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-70"
            >
              Get started
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingSplash;
