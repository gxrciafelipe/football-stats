import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { setupGlobalErrorReporting } from './utils/reportError.js';
import './styles/global.css';

// Errors outside React (script errors, unhandled promises) go to the server log too
setupGlobalErrorReporting();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
