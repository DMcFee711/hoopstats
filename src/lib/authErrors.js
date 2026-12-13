// Maps Firebase Auth error codes to short, friendly copy. Callers should
// never show error.message — those strings are for logs, not for people.

const AUTH_ERROR_MESSAGES = {
  'auth/invalid-credential': "That email and password don't match. Try again, or reset your password.",
  'auth/invalid-login-credentials': "That email and password don't match. Try again, or reset your password.",
  'auth/wrong-password': "That email and password don't match. Try again, or reset your password.",
  'auth/user-not-found': 'No account found for that email. Create an account to get started.',
  'auth/email-already-in-use': 'An account with that email already exists. Sign in instead.',
  'auth/weak-password': 'Use a password of at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/operation-not-allowed': "Email and password sign-in isn't turned on yet. Please use Google for now.",
  'auth/user-disabled': 'This account has been disabled. Contact support if you need help.',
  'auth/network-request-failed': 'Check your connection and try again.',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  return EMAIL_PATTERN.test(String(value || '').trim());
}

/** Friendly message for a Firebase Auth error. Never returns the raw SDK string. */
export function friendlyAuthError(error) {
  const code = error?.code;
  if (code && AUTH_ERROR_MESSAGES[code]) return AUTH_ERROR_MESSAGES[code];
  return 'Something went wrong. Please try again.';
}
