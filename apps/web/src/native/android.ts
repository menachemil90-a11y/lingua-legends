/**
 * Android app integration (loaded only inside the Capacitor app, as a lazy chunk).
 *
 * - Hardware back: closes an open dialog first, asks before leaving a running match, walks back
 *   through screens, and from the lobby sends the app to the background (progress is kept).
 * - Lifecycle: audio pauses in the background; on resume the online connection wakes up at once.
 * - Deep links: lingualegends://join?room=CODE (and verified https links) open the invitation.
 * - Keyboard: the bottom bar hides while typing so text fields stay visible.
 * - System bars: hidden during matches for an immersive stage, shown elsewhere.
 */
import { App } from '@capacitor/app';
import { Keyboard } from '@capacitor/keyboard';
import { SplashScreen } from '@capacitor/splash-screen';
import { SystemBars } from '@capacitor/core';
import { sfx } from '../audio/sfx';
import { connection } from '../net/connection';
import { useNav } from '../state/nav';
import { openInvite, parseInvite } from './invites';
import { backAction } from './back';

function openDialog(): Element | null {
  return document.querySelector('.dialog-backdrop');
}

export async function initAndroid(): Promise<void> {
  await App.addListener('backButton', () => {
    const nav = useNav.getState();
    const action = backAction({ dialogOpen: !!openDialog(), screen: nav.current.id, depth: nav.stack.length });
    document.documentElement.dataset.lastBack = action;
    if (action === 'close-dialog') window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    else if (action === 'leave-match') window.dispatchEvent(new CustomEvent('ll:request-leave'));
    else if (action === 'back') nav.back();
    else void App.minimizeApp();
  });

  await App.addListener('appStateChange', ({ isActive }) => {
    sfx.setForeground(isActive);
    if (isActive) connection.wake();
  });

  await App.addListener('appUrlOpen', ({ url }) => {
    const inv = parseInvite(url);
    if (inv) openInvite(inv);
  });
  const launch = await App.getLaunchUrl().catch(() => undefined);
  const launchInvite = parseInvite(launch?.url);
  if (launchInvite) openInvite(launchInvite);

  await Keyboard.addListener('keyboardWillShow', () => document.documentElement.classList.add('kb-open'));
  await Keyboard.addListener('keyboardWillHide', () => document.documentElement.classList.remove('kb-open'));

  // Immersive stage during matches; normal bars on menus.
  let immersive = false;
  const applyBars = (screen: string) => {
    const want = screen === 'match';
    if (want === immersive) return;
    immersive = want;
    void (want ? SystemBars.hide() : SystemBars.show()).catch(() => {});
  };
  // Markers for the emulator smoke test (no behaviour depends on them).
  const mark = (screen: string, depth: number) => {
    document.documentElement.dataset.screen = screen;
    document.documentElement.dataset.depth = String(depth);
  };
  applyBars(useNav.getState().current.id);
  mark(useNav.getState().current.id, useNav.getState().stack.length);
  useNav.subscribe((s) => {
    applyBars(s.current.id);
    mark(s.current.id, s.stack.length);
  });

  // The web app has rendered its first frame: replace the splash with the lobby.
  requestAnimationFrame(() => void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {}));
  // Marker for the emulator smoke test (no behaviour depends on it).
  document.documentElement.dataset.native = 'ready';
}
