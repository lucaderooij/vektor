import type { Theme } from '../../../shared/settings.ts';

/**
 * Each theme's ground colour (tokens.css) for the browser chrome. The inline script in
 * index.html repeats these values for the first frame; theme.test.ts keeps all three in step.
 */
export const THEME_GROUND: Record<Theme, string> = {
  dark: '#0d0a12',
  light: '#f7f5fa',
};

function meta(doc: Document, name: string): HTMLMetaElement {
  let el = doc.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = doc.createElement('meta');
    el.name = name;
    doc.head.append(el);
  }
  return el;
}

/**
 * Shows the theme: `data-theme` swaps the colour tokens; native controls, the browser bar and
 * the iPhone status bar follow (light text over Night, dark text over Day).
 */
export function applyTheme(theme: Theme, doc: Document = document): void {
  doc.documentElement.dataset['theme'] = theme;
  meta(doc, 'color-scheme').content = theme;
  meta(doc, 'theme-color').content = THEME_GROUND[theme];
  meta(doc, 'apple-mobile-web-app-status-bar-style').content =
    theme === 'dark' ? 'black-translucent' : 'default';
}
