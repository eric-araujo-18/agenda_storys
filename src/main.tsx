import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './engine/fonts';
import './index.css';
import { App } from './App';
import { bootstrap } from './bootstrap';

const root = createRoot(document.getElementById('root')!);

bootstrap()
  .catch((err) => console.error('Falha ao iniciar', err))
  .finally(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    const splash = document.getElementById('splash');
    if (splash) {
      splash.classList.add('hide');
      setTimeout(() => splash.remove(), 400);
    }
  });
