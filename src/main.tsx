import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { setupIonicReact } from '@ionic/react';
import './index.css';
import App from './App';
import { applyTheme, readStoredTheme } from './context/ThemeContext';

setupIonicReact({ mode: 'md' });

// Apply the saved theme before the first paint to avoid a flash.
applyTheme(readStoredTheme());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
