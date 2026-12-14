import React, { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { Loader2, LogIn, Mail } from 'lucide-react';
import { getFirebase } from '../lib/firebase';
import { friendlyAuthError, isValidEmail } from '../lib/authErrors';
import { trackEvent } from '../lib/analytics';

const MODES = [
  { id: 'signin', label: 'Sign In' },
  { id: 'create', label: 'Create Account' },
  { id: 'reset', label: 'Reset Password' },
];

const SUBMIT_LABEL = {
  signin: 'Sign In',
  create: 'Create Account',
  reset: 'Send Reset Email',
};

const inputClass =
  'w-full bg-black/50 border border-white/20 text-white placeholder:text-white/55 rounded-xl px-3 py-3 outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400';

const LoginScreen = ({ onLogin, loading, onBack }) => {
  const [emailOpen, setEmailOpen] = useState(false);
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const emailRef = useRef(null);

  const locked = loading || busy;

  useEffect(() => {
    if (emailOpen) emailRef.current?.focus();
  }, [emailOpen]);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setNotice('');
  };

  const openEmail = () => {
    setEmailOpen(true);
    setError('');
    setNotice('');
  };

  const closeEmail = () => {
    setEmailOpen(false);
    setError('');
    setNotice('');
  };

  const handleEmailSubmit = async (event) => {
    event.preventDefault();
    if (locked) return;

    const trimmedEmail = email.trim();
    setError('');
    setNotice('');

    if (!isValidEmail(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode !== 'reset' && password.length < 6) {
      setError('Use a password of at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      const { auth } = getFirebase();
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else if (mode === 'create') {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        trackEvent('sign_up');
      } else {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice(`Check your inbox. We sent a password reset link to ${trimmedEmail}.`);
      }
    } catch (err) {
      console.error('Email auth failed', err?.code || 'unknown');
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-black">
      {/* Full-screen splash - object-contain keeps full image, no side cropping */}
      <img
        src="/splash.jpg"
        alt="HoopStats"
        className="absolute inset-0 w-full h-full object-contain"
      />

      {/* Dark gradient at bottom so button is readable */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-20 rounded-full bg-black/45 px-3 py-2 text-sm font-bold text-white/90"
        >
          Back
        </button>
      )}

      {/* Spacer to push controls to bottom */}
      <div className="flex-1" />

      <div className="relative z-10 w-full max-h-[100dvh] overflow-y-auto p-6 pb-10">
        <button
          type="button"
          onClick={onLogin}
          disabled={locked}
          className="w-full flex items-center justify-center gap-3 bg-orange-600 text-white py-4 rounded-2xl font-bold text-lg shadow-xl active:scale-95 transition-transform disabled:opacity-70"
        >
          {loading ? <Loader2 className="animate-spin" /> : <LogIn size={22} />}
          Sign in with Google
        </button>

        <div className="flex items-center gap-3 my-3" aria-hidden="true">
          <div className="flex-1 h-px bg-white/25" />
          <span className="text-[11px] uppercase tracking-wider text-white/50">or</span>
          <div className="flex-1 h-px bg-white/25" />
        </div>

        {emailOpen ? (
          <form onSubmit={handleEmailSubmit} className="rounded-2xl bg-black/70 backdrop-blur-md border border-white/10 p-3" noValidate>
            <div role="group" aria-label="Choose sign in, create account, or reset password" className="grid grid-cols-3 gap-1 bg-white/10 rounded-xl p-1">
              {MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={mode === item.id}
                  onClick={() => switchMode(item.id)}
                  className={`px-1 py-2 rounded-lg text-[11px] font-bold leading-tight ${
                    mode === item.id ? 'bg-orange-600 text-white shadow' : 'text-white/70'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <label htmlFor="login-email" className="block text-[11px] font-semibold text-white/70 mt-3 mb-1">
              Email
            </label>
            <input
              ref={emailRef}
              id="login-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={locked}
              required
              className={inputClass}
              placeholder="you@email.com"
            />

            {mode !== 'reset' && (
              <>
                <label htmlFor="login-password" className="block text-[11px] font-semibold text-white/70 mt-3 mb-1">
                  Password
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={locked}
                  required
                  minLength={6}
                  className={inputClass}
                  placeholder="At least 6 characters"
                />
              </>
            )}

            {error && (
              <p role="alert" className="mt-3 text-sm text-red-100 bg-red-950/70 border border-red-400/40 rounded-xl px-3 py-2">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="mt-3 text-sm text-emerald-100 bg-emerald-950/70 border border-emerald-400/40 rounded-xl px-3 py-2">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={locked}
              className="w-full mt-3 flex items-center justify-center gap-2 bg-white text-black py-3.5 rounded-xl font-bold active:scale-95 transition-transform disabled:opacity-70"
            >
              {busy ? <Loader2 className="animate-spin" size={18} /> : null}
              {SUBMIT_LABEL[mode]}
            </button>

            <button
              type="button"
              onClick={closeEmail}
              className="w-full mt-2 py-1 text-center text-white/55 text-[11px] underline"
            >
              Hide email form
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={openEmail}
            disabled={locked}
            className="w-full flex items-center justify-center gap-2 bg-white/10 text-white border border-white/25 py-3.5 rounded-2xl font-semibold backdrop-blur-sm active:scale-95 transition-transform disabled:opacity-70"
          >
            <Mail size={18} />
            Continue with Email
          </button>
        )}

        <p className="text-center text-white/60 text-xs mt-3">
          Only you can edit your stats. Anyone you share your link with can view them.
        </p>
        <p className="text-center text-white/40 text-[11px] mt-2">
          <a href="/privacy" className="underline hover:text-white/70">Privacy</a>
          {' \u00b7 '}
          <a href="/terms" className="underline hover:text-white/70">Terms</a>
        </p>
      </div>
    </div>
  );
};

export default LoginScreen;
