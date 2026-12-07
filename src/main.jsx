import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './trendy-visual-refresh.css'
import App from './App.jsx'
import { LanguageProvider } from './services/i18n.jsx'
import { initTelegramMiniApp } from './services/telegramMiniApp.js'

initTelegramMiniApp()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
)
