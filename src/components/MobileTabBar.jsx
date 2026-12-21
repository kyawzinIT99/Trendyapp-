import './mobile-tab-bar.css';
import { openNativeTranslateWeb } from '../services/nativeDownload.js';
import { readSavedTranslateCode } from '../translate/translateApi.js';
import { readStudioLang, tStudio } from '../services/studioLocale.js';

function haptic() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
    }
  } catch { /* ignore unsupported devices */ }
}

/**
 * Custom vivid, glossy vector icons for the native bottom tab bar.
 * Designed to feel playful, modern, and colorful rather than flat outlines.
 */
function VividTabIcon({ id }) {
  switch (id) {
    case 'studio':
      return (
        <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
          <defs>
            <linearGradient id="mt-studio-roof" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <path
            d="M4.5 13.1 13.2 5.4a1.2 1.2 0 0 1 1.6 0l8.7 7.7a1 1 0 0 1-.66 1.75H21.2v7.2a1.7 1.7 0 0 1-1.7 1.7h-3.6v-4.8a1.9 1.9 0 0 0-3.8 0v4.8H8.5a1.7 1.7 0 0 1-1.7-1.7v-7.2H5.16a1 1 0 0 1-.66-1.75Z"
            fill="#ffffff"
          />
          <circle cx="21.4" cy="7.2" r="2.2" fill="url(#mt-studio-roof)" />
          <path d="M14 9.7a2.05 2.05 0 0 1 2.05 2.05v.55h-4.1v-.55A2.05 2.05 0 0 1 14 9.7Z" fill="#059669" opacity="0.28" />
        </svg>
      );

    case 'paint':
      return (
        <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
          <path
            d="M14 4.2c-5.6 0-10 4.1-10 9.1 0 4.9 4.2 8.9 9.5 8.9h1.2c1.45 0 2.55-1.1 2.55-2.45 0-.62-.24-1.2-.65-1.64-.39-.42-.6-.95-.6-1.5 0-1.22 1-2.21 2.25-2.21h1.35c2.45 0 4.4-1.92 4.4-4.26 0-3.35-4.35-5.94-10-5.94Z"
            fill="#ffffff"
          />
          <circle cx="9.6" cy="12.2" r="1.75" fill="#f43f5e" />
          <circle cx="13.2" cy="8.7" r="1.75" fill="#f59e0b" />
          <circle cx="17.8" cy="9.6" r="1.75" fill="#06b6d4" />
          <circle cx="9.8" cy="16.9" r="1.65" fill="#8b5cf6" />
          <circle cx="14.5" cy="19.1" r="1.1" fill="#10b981" />
        </svg>
      );

    case 'draw':
      return (
        <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
          <defs>
            <linearGradient id="mt-draw-star" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <path
            d="M17.9 5.5a2.1 2.1 0 0 1 2.97 0l1.63 1.63a2.1 2.1 0 0 1 0 2.97L11.9 20.7l-5.7 1.25 1.25-5.7 10.45-10.75Z"
            fill="#ffffff"
          />
          <path d="m16.2 7.2 4.6 4.6" stroke="#8b5cf6" strokeWidth="1.9" strokeLinecap="round" opacity="0.4" />
          <path d="M6.2 21.95 9 21.3 6.85 19.15l-.65 2.8Z" fill="#fde047" />
          <path d="M9.4 5.2 10.1 7l1.8.7-1.8.7-.7 1.8-.7-1.8L6.9 7.7l1.8-.7.7-1.8Z" fill="url(#mt-draw-star)" />
          <circle cx="21.8" cy="17.8" r="1.5" fill="#fde047" />
        </svg>
      );

    case 'stories':
      return (
        <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
          <path
            d="M5.2 7.9c0-1 .82-1.8 1.82-1.8H11a3 3 0 0 1 3 3v12.8c-.7-.8-1.82-1.3-3-1.3H7.02A1.82 1.82 0 0 1 5.2 18.8V7.9Z"
            fill="#ffffff"
          />
          <path
            d="M22.8 7.9c0-1-.82-1.8-1.82-1.8H17a3 3 0 0 0-3 3v12.8c.7-.8 1.82-1.3 3-1.3h3.98a1.82 1.82 0 0 0 1.82-1.8V7.9Z"
            fill="#e0f2fe"
          />
          <rect x="7.6" y="10.2" width="4.1" height="1.45" rx="0.72" fill="#4f46e5" opacity="0.35" />
          <rect x="7.6" y="13.2" width="3.2" height="1.45" rx="0.72" fill="#4f46e5" opacity="0.25" />
          <path d="M18.9 8.7 19.6 10.6 21.5 11.3 19.6 12 18.9 13.9 18.2 12 16.3 11.3 18.2 10.6 18.9 8.7Z" fill="#facc15" />
        </svg>
      );

    case 'birthday':
      return (
        <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
          <path
            d="M14 3.4c.55 1.15 2 2.05 2 3.35a2 2 0 1 1-4 0c0-1.3 1.45-2.2 2-3.35Z"
            fill="#fef08a"
          />
          <rect x="12.75" y="8.2" width="2.5" height="4.2" rx="1.25" fill="#fff7ed" />
          <rect x="6" y="12.1" width="16" height="4.6" rx="2.3" fill="#ffffff" />
          <path
            d="M6.8 16.1h14.4v5.1a2.1 2.1 0 0 1-2.1 2.1H8.9a2.1 2.1 0 0 1-2.1-2.1v-5.1Z"
            fill="#ffe4e6"
          />
          <path
            d="M8.5 16.1c0 1.2 1.1 2 2.2 1.2.6-.4 1.3-.4 1.9 0 1 .7 2 .7 3 0 .6-.4 1.3-.4 1.9 0 1.1.8 2.2 0 2.2-1.2"
            fill="none"
            stroke="#fb7185"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'translate':
      return (
        <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
          <path
            d="M4.5 9.2A3.2 3.2 0 0 1 7.7 6h8.1A3.2 3.2 0 0 1 19 9.2v4.9a3.2 3.2 0 0 1-3.2 3.2h-4.7l-3.9 2.75a.65.65 0 0 1-1.03-.53v-2.22A3.2 3.2 0 0 1 4.5 14.1V9.2Z"
            fill="#ffffff"
          />
          <path
            d="M12.6 13.8a2.8 2.8 0 0 1 2.8-2.8h5.3a2.8 2.8 0 0 1 2.8 2.8v3.9a2.8 2.8 0 0 1-2.8 2.8v1.95a.6.6 0 0 1-.95.48l-3.35-2.43h-1.1a2.8 2.8 0 0 1-2.8-2.8v-3.9Z"
            fill="#fef08a"
          />
          <path d="M9 11.7h5.4M10.4 9.7v4" stroke="#0284c7" strokeWidth="1.65" strokeLinecap="round" />
          <circle cx="16.4" cy="15.8" r="1.05" fill="#0e7490" />
          <circle cx="19.6" cy="15.8" r="1.05" fill="#0e7490" />
        </svg>
      );

    default:
      return null;
  }
}

/**
 * Native-style Bottom Tab Bar with vivid, trendy gradient squircle icons
 * for iOS and Android builds.
 */
export default function MobileTabBar({ active = 'studio', lang = 'en', dark = false, basePrefix = './' }) {
  if (import.meta.env.VITE_MOBILE_APP !== '1') return null;
  const activeLang = readStudioLang(lang);
  const coloringBase = basePrefix === './' ? './index.html' : `${basePrefix}coloring/index.html`;
  const siblingBase = basePrefix === './' ? '../' : basePrefix;

  const tabs = [
    { id: 'studio', label: tStudio(activeLang, 'tab_studio'), href: `${coloringBase}?lang=${activeLang}` },
    { id: 'paint', label: tStudio(activeLang, 'tab_paint'), href: `${coloringBase}?paint=1&lang=${activeLang}&theme=all-pictures` },
    { id: 'draw', label: tStudio(activeLang, 'tab_draw'), href: `${coloringBase}?draw=1&lang=${activeLang}` },
    { id: 'stories', label: tStudio(activeLang, 'tab_stories'), href: `${coloringBase}?view=stories&lang=${activeLang}` },
    { id: 'birthday', label: tStudio(activeLang, 'tab_birthday'), href: `${siblingBase}birthday/index.html?lang=${activeLang}` },
    { id: 'translate', label: tStudio(activeLang, 'tab_translate'), href: `${siblingBase}translate/index.html?lang=${activeLang}` },
  ];

  return (
    <nav
      className={`mobile-tabbar${dark ? ' is-dark' : ''} is-native`}
      data-platform={window.Capacitor?.getPlatform?.()}
      aria-label="App navigation"
      data-testid="mobile-tab-bar"
    >
      {tabs.map(({ id, label, href }) => {
        const isActive = active === id;
        return (
          <a
            key={id}
            href={href}
            className={`mobile-tab is-tab-${id}${isActive ? ' is-active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            onClick={(e) => {
              haptic();
              if (id === 'translate' && import.meta.env.VITE_MOBILE_APP === '1') {
                if (openNativeTranslateWeb(readSavedTranslateCode())) {
                  e.preventDefault();
                }
              }
            }}
          >
            <span className="mobile-tab-icon">
              <VividTabIcon id={id} />
            </span>
            <span className="mobile-tab-label">{label}</span>
          </a>
        );
      })}
    </nav>
  );
}
