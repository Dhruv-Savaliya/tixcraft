/** Plain-language text for the error codes the Google callback puts in /login?error=. */
export function loginErrorMessage(code: string | null): string | null {
  switch (code) {
    case null:
    case '':
      return null;
    case 'GOOGLE_EMAIL_EXISTS':
      return 'An account with this email already exists. Log in with your password, then link Google from your account page.';
    case 'GOOGLE_DENIED':
      return 'Google sign-in was cancelled. You can try again or use your email and password.';
    case 'GOOGLE_AUTH_FAILED':
    case 'GOOGLE_STATE_INVALID':
      return 'Google sign-in failed. Please try again.';
    case 'GOOGLE_EMAIL_UNVERIFIED':
      return 'Google says that email address is not verified, so we cannot use it.';
    case 'GOOGLE_UNAVAILABLE':
      return 'Google sign-in is not available right now. Use your email and password.';
    default:
      return 'Something went wrong while signing in. Please try again.';
  }
}
