import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppOpenSplash} from './components/AppOpenSplash.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AppOpenSplash />
    <App />
  </ErrorBoundary>
);
