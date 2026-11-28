import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/rubik/index.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/backdrop.css';
import './styles/screens.css';
import './styles/games.css';
import { App } from './App';
import { applyDocumentSettings } from './i18n';
import { registerServiceWorker } from './pwa';
import { applyPerfMode } from './perf';
import { isNativeApp } from './native/platform';
import { installNetworkWatch } from './net/serverStatus';
import { connection } from './net/connection';

applyDocumentSettings();
applyPerfMode();
installNetworkWatch(() => connection.wake());
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
if (isNativeApp()) {
  document.documentElement.dataset.app = 'android';
  void import('./native/android').then((m) => m.initAndroid()).catch((e: unknown) => console.warn('Android integration failed', e));
} else {
  registerServiceWorker();
}
