import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ClerkProvider } from '@clerk/clerk-react';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);

const isPlaceholderKey =
  !PUBLISHABLE_KEY ||
  PUBLISHABLE_KEY === 'YOUR_PUBLISHABLE_KEY' ||
  PUBLISHABLE_KEY.includes('PLACEHOLDER') ||
  PUBLISHABLE_KEY === 'pk_test_abcdefghijklmnopqrstuvwxyz';

if (isPlaceholderKey) {
  console.warn('Clerk publishable key is missing or appears to be a placeholder. Rendering app without ClerkProvider.');
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} else {
  root.render(
    <React.StrictMode>
      <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
        <App />
      </ClerkProvider>
    </React.StrictMode>
  );
}
