import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './coloring.css';
import { telegramShopTarget } from '../services/telegramShop.js';
import { guardOutsideLinks } from './grownUp.js';

const params = new URLSearchParams(location.search);
const admin = params.has('admin');
const draw = params.has('draw');
const editor = ['book', 'paint', 'theme', 'scene'].some(key => params.has(key));
const Page = admin
  ? lazy(() => import('./AdminIssuer.jsx'))
  : draw
    ? lazy(() => import('./DrawStudio.jsx'))
    : editor
      ? lazy(() => import('./ColoringStudio.jsx'))
      : lazy(() => import('./StudioHome.jsx'));

if (import.meta.env.VITE_MOBILE_APP === '1' && !admin) guardOutsideLinks();

const shopTarget = import.meta.env.VITE_MOBILE_APP !== '1' && telegramShopTarget(location);
if (admin && window.top !== window.self) {
  // A page that frames this one could trick the owner into pressing its buttons.
  document.getElementById('root').textContent = 'Open the owner page directly at trendyshop.app.';
} else if (shopTarget) {
  location.replace(shopTarget);
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Suspense fallback={<progress aria-label="Loading studio" />}>
        <Page />
      </Suspense>
    </StrictMode>,
  );
}
