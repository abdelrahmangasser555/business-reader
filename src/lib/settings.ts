export type ThemeId =
  | 'sketch-light'
  | 'sketch-dark'
  | 'clean-minimal'
  | 'clean-dark'
  | 'sepia'
  | 'high-contrast';

export type BodyFontId = 'source-serif' | 'literata' | 'inter' | 'system' | 'jetbrains';
export type HeadingFontId = 'caveat' | 'patrick' | 'kalam' | 'system';

export interface ReaderSettings {
  theme: ThemeId;
  bodyFont: BodyFontId;
  headingFont: HeadingFontId;
  useHeadingFont: boolean;
  fontSize: number;
  lineHeight: number;
  contentWidth: number;
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'sketch-light',
  bodyFont: 'source-serif',
  headingFont: 'caveat',
  useHeadingFont: true,
  fontSize: 18,
  lineHeight: 1.7,
  contentWidth: 42,
};

const STORAGE_KEY = 'business-reader-settings';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  dark: boolean;
  /** Paper themes get the sheet, texture and (optionally) hand-drawn headings. */
  paper: boolean;
  /** The theme the light/dark toggle switches to. */
  pair: ThemeId;
  swatch: { bg: string; sheet: string; ink: string; accent: string };
}

export const THEMES: ThemeMeta[] = [
  { id: 'sketch-light', label: 'Sketch', dark: false, paper: true, pair: 'sketch-dark', swatch: { bg: '#efebe3', sheet: '#fffdf8', ink: '#1f1c18', accent: '#1f1c18' } },
  { id: 'sketch-dark', label: 'Sketch night', dark: true, paper: true, pair: 'sketch-light', swatch: { bg: '#151412', sheet: '#1f1d1a', ink: '#efe9df', accent: '#efe9df' } },
  { id: 'clean-minimal', label: 'Clean', dark: false, paper: false, pair: 'clean-dark', swatch: { bg: '#ffffff', sheet: '#ffffff', ink: '#111111', accent: '#111111' } },
  { id: 'clean-dark', label: 'Graphite', dark: true, paper: false, pair: 'clean-minimal', swatch: { bg: '#0b0b0c', sheet: '#0b0b0c', ink: '#ededed', accent: '#ededed' } },
  { id: 'sepia', label: 'Sepia', dark: false, paper: true, pair: 'sketch-dark', swatch: { bg: '#e9dfc9', sheet: '#f7efdd', ink: '#3a2e1f', accent: '#8a4b1f' } },
  { id: 'high-contrast', label: 'High contrast', dark: true, paper: false, pair: 'clean-minimal', swatch: { bg: '#000000', sheet: '#000000', ink: '#ffffff', accent: '#ffe600' } },
];

export function themeMeta(id: ThemeId): ThemeMeta {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]!;
}

export function loadSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersDark =
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return prefersDark ? { ...DEFAULT_SETTINGS, theme: 'sketch-dark' } : DEFAULT_SETTINGS;
    }
    const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as ReaderSettings;
    if (!THEMES.some((t) => t.id === parsed.theme)) parsed.theme = DEFAULT_SETTINGS.theme;
    if (!BODY_FONTS.some((f) => f.id === parsed.bodyFont)) parsed.bodyFont = DEFAULT_SETTINGS.bodyFont;
    return parsed;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ReaderSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export const UI_FONT = '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
export const MONO_FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

export const BODY_FONTS: { id: BodyFontId; label: string; css: string }[] = [
  { id: 'source-serif', label: 'Source Serif', css: '"Source Serif 4", Georgia, serif' },
  { id: 'literata', label: 'Literata', css: '"Literata", Georgia, serif' },
  { id: 'inter', label: 'Inter', css: UI_FONT },
  { id: 'system', label: 'System', css: 'ui-sans-serif, system-ui, -apple-system, sans-serif' },
  { id: 'jetbrains', label: 'Mono', css: MONO_FONT },
];

export const HEADING_FONTS: { id: HeadingFontId; label: string; css: string }[] = [
  { id: 'caveat', label: 'Caveat', css: '"Caveat", cursive' },
  { id: 'patrick', label: 'Patrick Hand', css: '"Patrick Hand", cursive' },
  { id: 'kalam', label: 'Kalam', css: '"Kalam", cursive' },
  { id: 'system', label: 'Same as body', css: 'inherit' },
];
