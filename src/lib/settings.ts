export type ThemeId =
  | 'sketch-light'
  | 'sketch-dark'
  | 'clean-minimal'
  | 'sepia'
  | 'high-contrast';

export type BodyFontId = 'source-serif' | 'literata' | 'system' | 'jetbrains';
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
  lineHeight: 1.65,
  contentWidth: 42,
};

const STORAGE_KEY = 'business-reader-settings';

export function loadSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ReaderSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export const THEMES: { id: ThemeId; label: string }[] = [
  { id: 'sketch-light', label: 'Sketch Light' },
  { id: 'sketch-dark', label: 'Sketch Dark' },
  { id: 'clean-minimal', label: 'Clean Minimal' },
  { id: 'sepia', label: 'Sepia Paper' },
  { id: 'high-contrast', label: 'High Contrast' },
];

export const BODY_FONTS: { id: BodyFontId; label: string; css: string }[] = [
  { id: 'source-serif', label: 'Source Serif', css: '"Source Serif 4", Georgia, serif' },
  { id: 'literata', label: 'Literata', css: '"Literata", Georgia, serif' },
  { id: 'system', label: 'System UI', css: 'system-ui, -apple-system, sans-serif' },
  { id: 'jetbrains', label: 'JetBrains Mono', css: '"JetBrains Mono", monospace' },
];

export const HEADING_FONTS: { id: HeadingFontId; label: string; css: string }[] = [
  { id: 'caveat', label: 'Caveat', css: '"Caveat", cursive' },
  { id: 'patrick', label: 'Patrick Hand', css: '"Patrick Hand", cursive' },
  { id: 'kalam', label: 'Kalam', css: '"Kalam", cursive' },
  { id: 'system', label: 'Same as body', css: 'inherit' },
];