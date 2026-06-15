import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { PdfProvider } from './state/PdfContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PdfProvider>
      <App />
    </PdfProvider>
  </StrictMode>,
);
