import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installDevTools } from './lib/devTools';
// Listen for the browser's "install app" offer from the start, before any page asks for it.
import './lib/useInstallPrompt';

// Settings → Developer switches (npm run dev only; does nothing in the real app).
if (import.meta.env.DEV) installDevTools();

// Register PWA service worker in production builds so eKapitan can be installed and load the shell offline.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* ignore if blocked by browser privacy mode */
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
