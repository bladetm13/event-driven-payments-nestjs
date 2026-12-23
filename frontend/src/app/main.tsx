import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/app/App';
import { loadAppConfig } from '@/shared/config/app-config';
import '@/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
const rootElement = root;

// The app renders only after its runtime config: without it, every API call would go astray.
loadAppConfig().then(
  () => {
    createRoot(rootElement).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  },
  (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    rootElement.textContent = `The app cannot start: ${message}. Check /env.json against env.json.sample.`;
  },
);
