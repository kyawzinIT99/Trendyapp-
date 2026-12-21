import { Languages } from 'lucide-react';
import { STUDIO_LANGS, saveStudioLang } from '../services/studioLocale.js';

export default function StudioLangPicker({ lang = 'en', onChange, className = '' }) {
  return (
    <label
      className={`studio-lang-nav studio-lang-select-wrap ${className}`}
      aria-label="Choose language"
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}
    >
      <Languages size={15} aria-hidden="true" />
      <select
        value={lang}
        onChange={(e) => {
          const next = saveStudioLang(e.target.value);
          onChange?.(next);
        }}
        aria-label="Language"
        style={{
          appearance: 'none',
          WebkitAppearance: 'none',
          border: 0,
          background: 'transparent',
          color: 'inherit',
          font: 'inherit',
          fontWeight: 800,
          fontSize: 13,
          padding: '0 4px 0 0',
          cursor: 'pointer',
          outline: 'none',
        }}
      >
        {STUDIO_LANGS.map((opt) => (
          <option key={opt.id} value={opt.id} style={{ color: '#0d1f23', background: '#ffffff' }}>
            {opt.native}
          </option>
        ))}
      </select>
    </label>
  );
}
