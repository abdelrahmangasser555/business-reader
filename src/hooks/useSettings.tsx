import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  BODY_FONTS,
  DEFAULT_SETTINGS,
  HEADING_FONTS,
  loadSettings,
  saveSettings,
  type ReaderSettings,
} from '../lib/settings';

interface SettingsContextValue {
  settings: ReaderSettings;
  updateSettings: (patch: Partial<ReaderSettings>) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ReaderSettings>(() => loadSettings());

  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    root.dataset.theme = settings.theme;

    const bodyFont = BODY_FONTS.find((f) => f.id === settings.bodyFont)?.css;
    const headingFont = HEADING_FONTS.find((f) => f.id === settings.headingFont)?.css;
    root.style.setProperty('--font-body', bodyFont ?? BODY_FONTS[0].css);
    root.style.setProperty(
      '--font-heading',
      settings.useHeadingFont ? (headingFont ?? 'inherit') : 'var(--font-body)',
    );
    root.style.setProperty('--font-size-base', `${settings.fontSize}px`);
    root.style.setProperty('--line-height-base', String(settings.lineHeight));
    root.style.setProperty('--content-width', `${settings.contentWidth}rem`);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  const value = useMemo(
    () => ({ settings, updateSettings, resetSettings }),
    [settings, updateSettings, resetSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}