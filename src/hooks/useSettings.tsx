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
  themeMeta,
  UI_FONT,
  type ReaderSettings,
} from '../lib/settings';

interface SettingsContextValue {
  settings: ReaderSettings;
  dark: boolean;
  updateSettings: (patch: Partial<ReaderSettings>) => void;
  resetSettings: () => void;
  toggleDark: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ReaderSettings>(() => loadSettings());
  const meta = themeMeta(settings.theme);

  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.mode = meta.dark ? 'dark' : 'light';
    root.dataset.paper = meta.paper ? 'true' : 'false';
    root.style.colorScheme = meta.dark ? 'dark' : 'light';

    const bodyFont = BODY_FONTS.find((f) => f.id === settings.bodyFont)?.css ?? BODY_FONTS[0]!.css;
    const hand = HEADING_FONTS.find((f) => f.id === settings.headingFont);
    const useHand = meta.paper && settings.useHeadingFont && hand && hand.id !== 'system';
    root.style.setProperty('--font-body', bodyFont);
    root.style.setProperty('--font-heading', useHand ? hand.css : meta.paper ? bodyFont : UI_FONT);
    root.dataset.hand = useHand ? 'true' : 'false';
    root.style.setProperty('--font-size-base', `${settings.fontSize}px`);
    root.style.setProperty('--line-height-base', String(settings.lineHeight));
    root.style.setProperty('--content-width', `${settings.contentWidth}rem`);

    const themeColor = getComputedStyle(root).getPropertyValue('--bg-app').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor || '#fbfaf7');
  }, [settings, meta.dark, meta.paper]);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  const toggleDark = useCallback(() => {
    setSettings((prev) => ({ ...prev, theme: themeMeta(prev.theme).pair }));
  }, []);

  const value = useMemo(
    () => ({ settings, dark: meta.dark, updateSettings, resetSettings, toggleDark }),
    [settings, meta.dark, updateSettings, resetSettings, toggleDark],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
