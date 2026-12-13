import React from 'react';
import { Loader2, LogIn } from 'lucide-react';

const LoginScreen = ({ onLogin, loading }) => (
  <div className="min-h-screen relative flex flex-col bg-black">
    {/* Full-screen splash - object-contain keeps full image, no side cropping */}
    <img
      src="/splash.jpg"
      alt="HoopStats"
      className="absolute inset-0 w-full h-full object-contain"
    />

    {/* Dark gradient at bottom so button is readable */}
    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

    {/* Spacer to push button to bottom */}
    <div className="flex-1" />

    {/* Login button at bottom */}
    <div className="relative z-10 p-6 pb-10">
      <button
        onClick={onLogin}
        disabled={loading}
        className="w-full flex items-center justify-center gap-3 bg-orange-600 text-white py-4 rounded-2xl font-bold text-lg shadow-xl active:scale-95 transition-transform disabled:opacity-70"
      >
        {loading ? <Loader2 className="animate-spin" /> : <LogIn size={22} />}
        Sign in with Google
      </button>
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

export default LoginScreen;
