/** Invitation links: parsing (website, app deep link) and building (shareable https link). */
import { useNav } from '../state/nav';
import { ANDROID_APP_ID, isNativeApp, PUBLIC_WEB_URL } from './platform';

export interface Invite {
  kind: 'room' | 'tournament';
  code: string;
}

const CODE = /^[A-Z0-9]{6}$/;

/** Accepts https://…/?room=CODE, ?tournament=CODE and lingualegends://join?room=CODE. */
export function parseInvite(raw: string | null | undefined): Invite | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const room = url.searchParams.get('room')?.toUpperCase();
  if (room && CODE.test(room)) return { kind: 'room', code: room };
  const tour = url.searchParams.get('tournament')?.toUpperCase();
  if (tour && CODE.test(tour)) return { kind: 'tournament', code: tour };
  return null;
}

export function openInvite(inv: Invite): void {
  const nav = useNav.getState();
  if (inv.kind === 'room') nav.go({ id: 'online', mode: 'word-battle', flow: 'room', bracket: 'core', roomCode: inv.code });
  else nav.go({ id: 'tournament', tab: 'friends', code: inv.code });
}

/** The link friends receive. Inside the app it points at the public website (which also offers the app). */
export function inviteLink(inv: Invite): string {
  const base = isNativeApp() ? PUBLIC_WEB_URL : `${window.location.origin}${window.location.pathname}`.replace(/\/$/, '');
  return `${base}/?${inv.kind}=${inv.code}`;
}

/** Chrome-on-Android link that opens the installed app, or falls back to the current page. */
export function appIntentLink(inv: Invite, fallbackUrl: string): string {
  return `intent://join?${inv.kind}=${inv.code}#Intent;scheme=lingualegends;package=${ANDROID_APP_ID};S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`;
}
