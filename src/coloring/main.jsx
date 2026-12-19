import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './coloring.css';
import StudioHome from './StudioHome.jsx';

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
      : StudioHome;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<progress aria-label="Loading studio" />}>
      <Page />
    </Suspense>
  </StrictMode>,
);
