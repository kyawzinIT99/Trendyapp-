import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './coloring.css';
import ColoringStudio from './ColoringStudio.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ColoringStudio />
  </StrictMode>,
);
