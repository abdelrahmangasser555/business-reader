import { BODY_FONTS, HEADING_FONTS, THEMES } from '../lib/settings';
import { useSettings } from '../hooks/useSettings';
import { X } from 'lucide-react';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { settings, updateSettings, resetSettings } = useSettings();

  if (!open) return null;

  return (
    <div className="settings-overlay" role="presentation" onClick={onClose}>
      <aside
        className="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Reader settings"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="settings-panel__header">
          <h2>Reading settings</h2>
          <button type="button" className="icon-chip icon-chip--ghost" onClick={onClose} aria-label="Close settings">
            <X size={20} />
          </button>
        </header>

        <section className="settings-section">
          <h3>Theme</h3>
          <div className="settings-chips">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className="chip-btn"
                aria-pressed={settings.theme === t.id}
                onClick={() => updateSettings({ theme: t.id })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section className="settings-section">
          <h3>Fonts</h3>
          <label className="settings-label">
            Body font
            <select
              value={settings.bodyFont}
              onChange={(e) => updateSettings({ bodyFont: e.target.value as typeof settings.bodyFont })}
            >
              {BODY_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="settings-label">
            Heading font
            <select
              value={settings.headingFont}
              onChange={(e) =>
                updateSettings({ headingFont: e.target.value as typeof settings.headingFont })
              }
              disabled={!settings.useHeadingFont}
            >
              {HEADING_FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={settings.useHeadingFont}
              onChange={(e) => updateSettings({ useHeadingFont: e.target.checked })}
            />
            Use hand-drawn heading font
          </label>
        </section>

        <section className="settings-section">
          <h3>Layout</h3>
          <label className="settings-label">
            Base font size ({settings.fontSize}px)
            <input
              type="range"
              min={14}
              max={24}
              step={1}
              value={settings.fontSize}
              onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
            />
          </label>
          <label className="settings-label">
            Line height ({settings.lineHeight.toFixed(2)})
            <input
              type="range"
              min={1.3}
              max={2}
              step={0.05}
              value={settings.lineHeight}
              onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
            />
          </label>
          <label className="settings-label">
            Content width ({settings.contentWidth}rem)
            <input
              type="range"
              min={32}
              max={56}
              step={1}
              value={settings.contentWidth}
              onChange={(e) => updateSettings({ contentWidth: Number(e.target.value) })}
            />
          </label>
        </section>

        <footer className="settings-panel__footer">
          <button type="button" className="chip-btn" onClick={resetSettings}>
            Reset defaults
          </button>
        </footer>
      </aside>
    </div>
  );
}