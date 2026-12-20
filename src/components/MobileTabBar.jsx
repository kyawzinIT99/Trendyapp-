import { BookOpen, CakeSlice, Globe, Home, Paintbrush, Pencil } from 'lucide-react';
import './mobile-tab-bar.css';

function haptic() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
    }
  } catch { /* ignore unsupported devices */ }
}

/**
 * Native-style frosted-glass Bottom Tab Bar for iOS, Android, and mobile web.
 * Hidden automatically on wide desktop browsers (>= 900px) outside native builds.
 */
export default function MobileTabBar({ active = 'studio', lang = 'en', dark = false, basePrefix = './' }) {
  if (import.meta.env.VITE_MOBILE_APP !== '1') return null;
  const my = lang === 'my';
  const coloringBase = basePrefix === './' ? './' : `${basePrefix}coloring/`;
  const siblingBase = basePrefix === './' ? '../' : basePrefix;

  const tabs = [
    { id: 'studio', icon: Home, label: my ? 'စတူဒီယို' : 'Studio', href: `${coloringBase}${my ? '?lang=my' : ''}` },
    { id: 'paint', icon: Paintbrush, label: my ? 'ဆေးခြယ်' : 'Paint', href: `${coloringBase}?paint=1&lang=${my ? 'my' : 'en'}&theme=all-pictures` },
    { id: 'draw', icon: Pencil, label: my ? 'ခြစ်ဆွဲ' : 'Draw', href: `${coloringBase}?draw=1&lang=${my ? 'my' : 'en'}` },
    { id: 'stories', icon: BookOpen, label: my ? 'ပုံပြင်' : 'Stories', href: `${coloringBase}${my ? '?lang=my' : ''}#books` },
    { id: 'birthday', icon: CakeSlice, label: my ? 'မွေးနေ့' : 'Birthday', href: `${siblingBase}birthday/` },
    { id: 'translate', icon: Globe, label: my ? 'ဘာသာပြန်' : 'Translate', href: `${siblingBase}translate/` },
  ];

  return (
    <nav
      className={`mobile-tabbar${dark ? ' is-dark' : ''} is-native`}
      aria-label="App navigation"
      data-testid="mobile-tab-bar"
    >
      {tabs.map(({ id, icon: Icon, label, href }) => {
        const isActive = active === id;
        return (
          <a
            key={id}
            href={href}
            className={`mobile-tab${isActive ? ' is-active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            onClick={(e) => {
              haptic();
              if (id === 'stories' && active === 'studio') {
                const el = document.getElementById('books');
                if (el) {
                  e.preventDefault();
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }
            }}
          >
            <span className="mobile-tab-icon">
              <Icon size={20} strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
            </span>
            <span className="mobile-tab-label">{label}</span>
          </a>
        );
      })}
    </nav>
  );
}
