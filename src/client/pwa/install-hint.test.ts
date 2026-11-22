import { describe, expect, it } from 'vitest';
import { shouldShowIosInstallHint } from './install-hint.ts';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1',
  ipadDesktopClass:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36',
  desktopSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
};

const base = { standalone: false, dismissed: false, maxTouchPoints: 5 };

describe('shouldShowIosInstallHint', () => {
  it('shows in iPhone Safari when not installed', () => {
    expect(shouldShowIosInstallHint({ ...base, userAgent: UA.iphoneSafari })).toBe(true);
  });

  it('shows in other iPhone browsers, which also install via Share', () => {
    expect(shouldShowIosInstallHint({ ...base, userAgent: UA.iphoneChrome })).toBe(true);
  });

  it('shows on an iPad that reports a desktop user agent', () => {
    expect(shouldShowIosInstallHint({ ...base, userAgent: UA.ipadDesktopClass })).toBe(true);
  });

  it('hides once installed', () => {
    expect(
      shouldShowIosInstallHint({ ...base, userAgent: UA.iphoneSafari, standalone: true }),
    ).toBe(false);
  });

  it('hides once dismissed', () => {
    expect(shouldShowIosInstallHint({ ...base, userAgent: UA.iphoneSafari, dismissed: true })).toBe(
      false,
    );
  });

  it('never shows on Android, which has its own install prompt', () => {
    expect(shouldShowIosInstallHint({ ...base, userAgent: UA.androidChrome })).toBe(false);
  });

  it('never shows in desktop Safari (no touch)', () => {
    expect(
      shouldShowIosInstallHint({ ...base, userAgent: UA.desktopSafari, maxTouchPoints: 0 }),
    ).toBe(false);
  });
});
