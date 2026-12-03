import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installDevTools } from './lib/devTools';

// Settings → Developer switches (npm run dev only; does nothing in the real app).
if (import.meta.env.DEV) installDevTools();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
