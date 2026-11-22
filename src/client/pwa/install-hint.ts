export interface InstallHintInput {
  userAgent: string;
  /** True when running as an installed home-screen app. */
  standalone: boolean;
  /** True once the owner closed the hint. */
  dismissed: boolean;
  /** navigator.maxTouchPoints; tells an iPad apart from a Mac with the same user agent. */
  maxTouchPoints: number;
}

/**
 * iOS has no install prompt: installing is Share → Add to Home Screen, in Safari and (since
 * iOS 17) in other iOS browsers. Show a hint there until the app is installed or dismissed.
 */
export function shouldShowIosInstallHint(input: InstallHintInput): boolean {
  if (input.standalone || input.dismissed) return false;
  const iPhoneOrIPod = /iPhone|iPod/.test(input.userAgent);
  const iPad =
    /iPad/.test(input.userAgent) || (/Macintosh/.test(input.userAgent) && input.maxTouchPoints > 1);
  return iPhoneOrIPod || iPad;
}
