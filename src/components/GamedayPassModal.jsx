import React, { useState } from 'react';
import { Zap, Check, Loader2, X, AlertCircle } from 'lucide-react';
import { startGamedayCheckout } from '../lib/billing';

const QUICK_TAP_FEATURES = [
  'Quick Tap live tracking: one-tap points, rebounds, assists, steals, blocks and more',
  'Undo your last tap instantly',
  'Live totals update as the game happens',
];

const ROSTER_FEATURES = [
  'A second or third player on this account (up to 3)',
  'Each player keeps their own seasons and games',
  'Only one player can be tracked per game',
];

const FREE_FEATURES = [
  'One player',
  'Manual entry',
  'Season averages and shooting splits',
  'Share links',
  'CSV export and import',
  'Printable game sheet',
];

/**
 * Upsell modal for the Gameday Pass ($4.99 / year).
 * Props: user (Firebase user), onClose, onContinueManual (optional: lets free users keep using manual entry).
 * intent: "quicktap" (default) or "roster" when the pass is being offered to add another player.
 */
const GamedayPassModal = ({ user, onClose, onContinueManual, intent = 'quicktap' }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleUnlock = async () => {
    if (!user || loading) return;
    setLoading(true);
    setError('');
    try {
      await startGamedayCheckout(user); // redirects to Stripe Checkout on success
    } catch (err) {
      console.error('Checkout failed', err);
      setError(err?.message || 'Could not start checkout. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="gameday-title">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white px-6 pt-6 pb-5 relative">
          <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30">
            <X size={18} />
          </button>
          <div className="flex items-center gap-2 text-orange-100 text-xs font-bold uppercase tracking-wider">
            <Zap size={14} /> HoopStats
          </div>
          <h2 id="gameday-title" className="text-2xl font-black mt-1">Gameday Pass</h2>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-4xl font-black">$4.99</span>
            <span className="text-orange-100 font-medium">/ year</span>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-orange-600 mb-2">
              {intent === 'roster' ? 'Add another player' : 'Unlocks Quick Tap'}
            </div>
            <ul className="space-y-2">
              {(intent === 'roster'
                ? [...ROSTER_FEATURES, ...QUICK_TAP_FEATURES]
                : [...QUICK_TAP_FEATURES, ...ROSTER_FEATURES]
              ).map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-slate-700">
                  <Check size={16} className="text-orange-600 shrink-0 mt-0.5" /> {f}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">Always free</div>
            <p className="text-sm text-slate-600">{FREE_FEATURES.join(' \u00b7 ')}</p>
          </div>

          <p className="text-xs text-slate-500">Renews yearly. Cancel anytime from the Stripe customer portal; you keep access until the end of your paid year.</p>

          {error && (
            <div role="alert" className="flex items-start gap-2 bg-red-50 text-red-700 border border-red-100 rounded-xl px-3 py-2.5 text-sm font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5" /> {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleUnlock}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-4 bg-orange-600 text-white font-bold rounded-2xl text-base shadow-lg active:bg-orange-700 disabled:opacity-70"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Zap size={18} />}
            Unlock Gameday Pass &mdash; $4.99/yr
          </button>

          {intent === 'roster' ? (
            <button type="button" onClick={onClose} className="w-full py-3 text-slate-600 font-bold text-sm rounded-2xl border-2 border-slate-200 active:bg-slate-50">
              Keep a single player
            </button>
          ) : onContinueManual && (
            <button type="button" onClick={onContinueManual} className="w-full py-3 text-slate-600 font-bold text-sm rounded-2xl border-2 border-slate-200 active:bg-slate-50">
              Continue with free Manual Entry
            </button>
          )}

          <div className="text-center text-xs text-slate-400">
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-600">Privacy Policy</a>
            {' \u00b7 '}
            <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-600">Terms of Service</a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GamedayPassModal;
