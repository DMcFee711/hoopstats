import { useEffect } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import BrandBanner from './BrandBanner';

const primaryBtn =
  'inline-flex items-center justify-center text-center bg-orange-600 text-white font-bold shadow-md hover:bg-orange-700 active:scale-[0.98] transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600';

const secondaryBtn =
  'inline-flex items-center justify-center text-center border border-slate-300 bg-white text-slate-800 font-bold hover:bg-slate-50 active:scale-[0.98] transition-transform focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600';

const FEATURES = [
  ['Log every game in detail.', 'Record points, free throws, 2-pointers and 3-pointers (makes and misses), plus rebounds, assists, steals, blocks, turnovers, fouls, the opponent and win or loss.'],
  ['Seasons and a Career view.', 'Keep each season separate, then switch to Career to see everything together.'],
  ['Averages and shooting % cards.', 'See points, rebounds and assists per game, plus shooting percentages, without doing the math.'],
  ['A read-only share link.', 'Let family and coaches follow along. Only you can edit.'],
  ['Print Game Sheet.', 'Print a clean game sheet to keep, share or take to the gym.'],
  ['Import and export.', 'Bring in stats from a spreadsheet (CSV) or download your data anytime.'],
  ['Live tracking with Quick Tap (Gameday Pass).', 'Tap in stats as the game happens, with live totals and undo. The Gameday Pass also lets you track up to 3 players, like siblings, each with their own seasons.'],
];

const FREE_POINTS = [
  'Log games with manual entry',
  'Seasons and Career view',
  'Averages and shooting % cards',
  'Read-only share link',
  'Print Game Sheet',
  'Import and export (CSV)',
];

const PASS_POINTS = [
  'Quick Tap live stat entry during games',
  'Up to 3 players on one account (for example, siblings), each with their own seasons',
];

const STEPS = [
  ['Log a game', 'Print a game sheet to mark stats courtside, then enter them after the game in less than a minute. Or, with the Gameday Pass, tap in stats live during the game with Quick Tap.'],
  ['See how they\'re growing', 'HoopStats works out the averages and shooting percentages for you, for each season and for your player\'s whole career.'],
  ['Share with family and coaches', 'Send a read-only link to grandparents, the other parent or a coach. They can view the stats, and only you can change them.'],
];

// Cropped phone captures are 375×844 (about 2× the hero frame).
const SCREEN_W = 375;
const SCREEN_H = 844;

const SHOTS = {
  dashboard: {
    src: '/screenshots/season-dashboard.webp',
    alt: 'HoopStats season dashboard showing games, points, rebounds, assists and shooting percentages',
    width: SCREEN_W,
    height: SCREEN_H,
  },
  quickTap: {
    src: '/screenshots/quick-tap.webp',
    alt: 'Quick Tap live stat entry during a game',
    width: SCREEN_W,
    height: SCREEN_H,
    caption: 'Quick Tap · Gameday Pass',
  },
  shared: {
    src: '/screenshots/shared-view.webp',
    alt: 'Read-only shared stats view for family and coaches',
    width: SCREEN_W,
    height: SCREEN_H,
  },
};

const STEP_SHOTS = [SHOTS.quickTap, SHOTS.dashboard, SHOTS.shared];

function PhoneFrame({ src, alt, width, height, priority = false, compact = false }) {
  return (
    <div
      className={
        compact
          ? 'mx-auto w-[8.25rem] max-w-full shrink-0 overflow-hidden rounded-[1.35rem] bg-slate-900 p-1 shadow-[0_12px_28px_-16px_rgba(15,23,42,0.55)] ring-1 ring-slate-900/20 md:w-[10rem] md:rounded-[1.55rem] md:p-1.5'
          : 'mx-auto w-[12.5rem] max-w-full shrink-0 overflow-hidden rounded-[1.85rem] bg-slate-900 p-1.5 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.45)] ring-1 ring-slate-900/15'
      }
    >
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'auto' : 'async'}
        {...(priority ? { fetchPriority: 'high' } : {})}
        className={
          compact
            ? 'block h-auto w-full rounded-[1.05rem] bg-slate-100 md:rounded-[1.2rem]'
            : 'block h-auto w-full rounded-[1.4rem] bg-slate-100'
        }
      />
    </div>
  );
}

function StartButton({ children, onStart, className = '' }) {
  return (
    <button type="button" onClick={onStart} className={`${primaryBtn} ${className}`}>
      {children}
    </button>
  );
}

const LandingPage = ({ onStart }) => {
  const year = new Date().getFullYear();

  useEffect(() => {
    if (window.location.hash === '#how-it-works') {
      document.getElementById('how-it-works')?.scrollIntoView();
    }
  }, []);

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-800">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <a href="#top" className="flex min-w-0 items-center gap-2 font-black text-lg tracking-tight text-slate-900">
            <img src="/favicon.svg" alt="" width="28" height="28" className="h-7 w-7 shrink-0" />
            <span className="truncate">Hoop<span className="text-orange-600">Stats</span></span>
          </a>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={onStart} className={`${secondaryBtn} rounded-xl px-3 py-2.5 text-sm sm:px-4`}>
              Log in
            </button>
            <StartButton onStart={onStart} className="rounded-xl px-3 py-2.5 text-sm shadow-sm sm:px-4">
              Start free
            </StartButton>
          </div>
        </div>
      </header>

      <BrandBanner />

      <main>
        <section className="mx-auto w-full max-w-5xl pb-4 pt-8 sm:pt-12 lg:px-4">
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 px-4 lg:max-w-none lg:flex-row lg:items-start lg:justify-between lg:gap-12 lg:px-0">
            <div className="w-full min-w-0 lg:flex-1">
              <h1 className="text-3xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
                Track your kid&apos;s basketball stats, free in any browser.
              </h1>
              <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
                HoopStats is a simple stat tracker for basketball parents. Log every game, watch season and career averages add up, and share a read-only link with family and coaches. There&apos;s no app to download, and it works on any phone, tablet or computer.
              </p>
              <div className="mt-6 flex flex-col items-stretch gap-3 sm:items-start">
                <StartButton onStart={onStart} className="w-full rounded-2xl px-8 py-4 text-lg sm:w-auto">
                  Start free
                </StartButton>
                <p className="text-center text-xs text-slate-500 sm:text-left">
                  Sign in with Google or email. Free to start, no app to download.
                </p>
                <p className="text-center text-xs text-slate-600 sm:text-left">
                  Already have an account?{' '}
                  <button type="button" onClick={onStart} className="font-bold text-orange-700 underline hover:text-orange-800">
                    Log in
                  </button>
                </p>
                <a
                  href="#how-it-works"
                  className="py-1 text-center text-base font-bold text-orange-700 hover:text-orange-800 sm:text-left"
                >
                  See how it works ↓
                </a>
              </div>
            </div>
            <PhoneFrame {...SHOTS.dashboard} priority />
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-20 mx-auto max-w-5xl px-4 py-10 sm:py-14">
          <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map(([title, body], index) => {
              const { caption, ...shot } = STEP_SHOTS[index];
              return (
                <li key={title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-orange-600 text-sm font-black text-white">
                    {index + 1}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
                  <div className="mt-5 flex flex-1 flex-col items-center justify-end">
                    <PhoneFrame {...shot} compact />
                    {caption ? (
                      <p className="mt-3 max-w-full rounded-full bg-orange-50 px-2.5 py-1 text-center text-xs font-semibold leading-4 text-orange-800 ring-1 ring-inset ring-orange-200">
                        {caption}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-4 sm:py-6">
          <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Everything you need to follow your player&apos;s season
          </h2>
          <ul className="mt-6 space-y-4">
            {FEATURES.map(([lead, rest]) => (
              <li key={lead} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <Check size={18} className="mt-0.5 shrink-0 text-orange-600" aria-hidden="true" />
                <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
                  <strong className="text-slate-900">{lead}</strong> {rest}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
          <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Simple pricing</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-black text-slate-900">Free</h3>
              <p className="mt-2 text-4xl font-black tracking-tight text-slate-900">$0</p>
              <p className="mt-1 text-sm font-medium text-slate-500">For one player</p>
              <ul className="mt-5 space-y-2.5">
                {FREE_POINTS.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check size={16} className="mt-0.5 shrink-0 text-orange-600" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <StartButton onStart={onStart} className="mt-6 w-full rounded-2xl px-4 py-3.5 text-base">
                Start free
              </StartButton>
            </article>

            <article className="flex h-full flex-col rounded-2xl border-2 border-orange-500 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-black text-slate-900">Gameday Pass</h3>
              <p className="mt-2 text-4xl font-black tracking-tight text-slate-900">
                $4.99 <span className="text-lg font-bold text-slate-500">/ year</span>
              </p>
              <p className="mt-2 text-sm italic text-slate-600">
                Founding family price. Keep this price for as long as your pass keeps renewing.
              </p>
              <p className="mt-4 text-sm font-bold text-slate-900">Everything in Free, plus:</p>
              <ul className="mt-3 space-y-2.5">
                {PASS_POINTS.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                    <Check size={16} className="mt-0.5 shrink-0 text-orange-600" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <StartButton onStart={onStart} className="mt-6 w-full rounded-2xl px-4 py-3.5 text-base leading-tight">
                Start free, upgrade anytime
              </StartButton>
            </article>
          </div>
          <p className="mx-auto mt-4 max-w-3xl text-xs leading-relaxed text-slate-500">
            Renews yearly. Cancel anytime from the Manage Pass button in the app; you keep access until the end of the year you&apos;ve paid for. Only one player can be tracked per game.
          </p>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-4 sm:py-6">
          <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Built by a basketball dad</h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            HoopStats was built by David, a basketball dad, to track his own kid&apos;s games.
          </p>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Questions or ideas? Email{' '}
            <a className="font-semibold text-orange-700 underline" href="mailto:support@gethoopstats.app">
              support@gethoopstats.app
            </a>
            .
          </p>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
          <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Questions parents ask</h2>
          <div className="mt-6 space-y-3">
            <Faq q="Is HoopStats free?">
              Yes. Tracking one player is free, including game logging, seasons and Career, averages, the share link, the Print Game Sheet, and import/export. The optional Gameday Pass is $4.99 a year and adds Quick Tap live tracking and up to 3 players.
            </Faq>
            <Faq q="Do I need to download an app?">
              No. HoopStats works in the web browser on your phone, tablet or computer. There&apos;s nothing to install from an app store.
            </Faq>
            <Faq q="Who can see my kid's stats?">
              Your stats are private to your account until you share your link. Only you can edit them. Anyone you give your share link to can view them, so only share it with people you trust.
            </Faq>
            <Faq q="Is my child's data private?">
              HoopStats shows no ads and does not sell your personal information. Accounts are meant for parents, guardians, coaches and adult players, and children under 13 should use it with a parent or guardian. See our{' '}
              <a className="font-semibold text-orange-700 underline" href="/privacy">Privacy Policy</a>
              {' '}for details.
            </Faq>
            <Faq q="Can I track siblings?">
              Yes, with the Gameday Pass. It lets you track up to 3 players on one account, and each player keeps their own seasons. You track one player per game.
            </Faq>
            <Faq q="Does my kid's coach or team have to use it?">
              No. HoopStats is yours. You keep your own record of your player&apos;s games, whether or not the team keeps stats.
            </Faq>
            <Faq q="How do I cancel the Gameday Pass?">
              Tap the Manage Pass button in the app to open the billing page, then cancel. You&apos;ll keep Gameday Pass features until the end of the year you&apos;ve paid for, and your free features and stats stay available.
            </Faq>
          </div>
        </section>

        <section className="bg-slate-900 text-white">
          <div className="mx-auto max-w-3xl px-4 py-12 text-center sm:py-16">
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Start tracking your player&apos;s season today</h2>
            <p className="mt-3 text-base text-slate-300">
              It&apos;s free, it works in any browser, and there&apos;s no app to download.
            </p>
            <StartButton onStart={onStart} className="mt-6 w-full rounded-2xl px-8 py-4 text-lg sm:w-auto">
              Start free
            </StartButton>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
        <p>
          HoopStats
          {' · '}
          <a href="/privacy" className="underline hover:text-slate-700">Privacy Policy</a>
          {' · '}
          <a href="/terms" className="underline hover:text-slate-700">Terms of Service</a>
          {' · '}
          <a href="mailto:support@gethoopstats.app" className="underline hover:text-slate-700">support@gethoopstats.app</a>
        </p>
        <p className="mt-2">© {year} HoopStats</p>
      </footer>
    </div>
  );
};

function Faq({ q, children }) {
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-slate-900 [&::-webkit-details-marker]:hidden">
        <span>{q}</span>
        <ChevronDown size={18} className="shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pt-2 text-sm leading-relaxed text-slate-600">{children}</div>
    </details>
  );
}

export default LandingPage;
