import { useEffect } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { BODY_FONTS, HEADING_FONTS, THEMES, themeMeta } from '../lib/settings';
import { useSettings } from '../hooks/useSettings';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

function Slider({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="slider">
      <span className="slider__head">
        <span>{label}</span>
        <span className="slider__value">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--pct': `${pct}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { settings, updateSettings, resetSettings } = useSettings();
  const paper = themeMeta(settings.theme).paper;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="sheet-overlay" role="presentation" onClick={onClose}>
      <aside className="settings" role="dialog" aria-modal="true" aria-label="Reading settings" onClick={(e) => e.stopPropagation()}>
        <div className="settings__grabber" aria-hidden />
        <header className="settings__header">
          <h2>Reading</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close settings">
            <X size={18} strokeWidth={2} />
          </button>
        </header>

        <div className="settings__body">
          <section className="settings__section">
            <h3>Theme</h3>
            <div className="theme-grid">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="theme-tile"
                  aria-pressed={settings.theme === t.id}
                  onClick={() => updateSettings({ theme: t.id })}
                >
                  <span className="theme-tile__preview" style={{ background: t.swatch.bg }}>
                    <span className="theme-tile__sheet" style={{ background: t.swatch.sheet, color: t.swatch.ink }}>
                      <span className="theme-tile__aa" style={{ fontFamily: t.paper ? '"Caveat", cursive' : 'Inter, sans-serif' }}>
                        Aa
                      </span>
                      <span className="theme-tile__line" style={{ background: t.swatch.ink }} />
                      <span className="theme-tile__line theme-tile__line--short" style={{ background: t.swatch.accent }} />
                    </span>
                    {settings.theme === t.id && (
                      <span className="theme-tile__check">
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className="theme-tile__label">{t.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="settings__section">
            <h3>Text</h3>
            <div className="segmented" role="radiogroup" aria-label="Body font">
              {BODY_FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.bodyFont === f.id}
                  className="segmented__item"
                  onClick={() => updateSettings({ bodyFont: f.id })}
                >
                  <span className="segmented__aa" style={{ fontFamily: f.css }}>Ag</span>
                  <span className="segmented__label">{f.label}</span>
                </button>
              ))}
            </div>

            <Slider label="Size" value={settings.fontSize} display={`${settings.fontSize}px`} min={14} max={24} step={1} onChange={(v) => updateSettings({ fontSize: v })} />
            <Slider label="Line height" value={settings.lineHeight} display={settings.lineHeight.toFixed(2)} min={1.3} max={2} step={0.05} onChange={(v) => updateSettings({ lineHeight: v })} />
            <Slider label="Width" value={settings.contentWidth} display={`${settings.contentWidth}rem`} min={32} max={56} step={1} onChange={(v) => updateSettings({ contentWidth: v })} />
          </section>

          <section className={`settings__section${paper ? '' : ' is-muted'}`}>
            <div className="settings__row">
              <div>
                <h3>Hand-drawn headings</h3>
                <p className="settings__hint">{paper ? 'Sketch-note headings on paper themes.' : 'Available on Sketch and Sepia themes.'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.useHeadingFont}
                className="switch"
                onClick={() => updateSettings({ useHeadingFont: !settings.useHeadingFont })}
                aria-label="Hand-drawn headings"
              >
                <span className="switch__thumb" />
              </button>
            </div>
            {settings.useHeadingFont && (
              <div className="chip-row chip-row--wrap">
                {HEADING_FONTS.filter((f) => f.id !== 'system').map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className="chip"
                    aria-pressed={settings.headingFont === f.id}
                    onClick={() => updateSettings({ headingFont: f.id })}
                    style={{ fontFamily: f.css, fontSize: '1.05rem' }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <footer className="settings__footer">
          <button type="button" className="btn btn--ghost" onClick={resetSettings}>
            <RotateCcw size={14} strokeWidth={2} /> Reset to defaults
          </button>
        </footer>
      </aside>
    </div>
  );
}
