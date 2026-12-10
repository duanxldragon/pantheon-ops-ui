import { createRoot } from 'react-dom/client';
import { FoundationProvider } from '@pantheon/base-ui/foundation';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <FoundationProvider>
    <App />
  </FoundationProvider>,
);
