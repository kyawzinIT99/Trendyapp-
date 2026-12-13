import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './birthday.css';
import BirthdayStudio from './BirthdayStudio.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BirthdayStudio />
  </StrictMode>,
);
