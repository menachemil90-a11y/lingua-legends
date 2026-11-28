/**
 * Shared, honest view of the multiplayer server for the UI.
 *
 * - "checking": first quick probe in flight.
 * - "waking": the quick probe failed but the server is configured; free-tier hosts sleep when idle
 *   and need up to about a minute to wake, so we keep probing with longer timeouts.
 * - "up": /health answered.
 * - "down": configured but not reachable after the whole wake schedule.
 * - "no-network": the device itself is offline.
 * - "not-configured": this build points at a loopback address it cannot reach (no server set up yet).
 *
 * Nothing here blocks offline play; screens show an offline alternative next to every state.
 */
import { create } from 'zustand';
import { checkServer, type ServerHealth } from './api';
import { serverUrl } from '../state/settings';
import { isNativeApp } from '../native/platform';

export type ServerPhase = 'checking' | 'up' | 'waking' | 'down' | 'no-network' | 'not-configured';

interface ServerStatusState {
  phase: ServerPhase;
  health: ServerHealth | null;
  checkedAt: number;
  /** Wake attempt number while phase is "waking" (1-based). */
  attempt: number;
}

export const useServerStatus = create<ServerStatusState>(() => ({ phase: 'checking', health: null, checkedAt: 0, attempt: 0 }));

/** Per-attempt timeouts. The first is quick; the rest give a sleeping server time to start. */
export const WAKE_TIMEOUTS_MS = [2500, 8000, 15000, 25000, 30000] as const;
/** Minimum spacing between attempts when the connection is refused instantly. */
const MIN_SPACING_MS = 3000;
/** How long an "up" answer is trusted before probing again. */
const FRESH_MS = 30_000;

const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/;

/**
 * A loopback server URL only makes sense when the page itself is served from this computer in a
 * browser (local development). On the public website or inside the Android app it means "no server
 * has been configured for this build".
 */
export function serverConfigured(serverUrl: string, pageHost: string, native: boolean): boolean {
  let host: string;
  try {
    host = new URL(serverUrl).hostname;
  } catch {
    return false;
  }
  if (!LOOPBACK.test(host)) return true;
  return !native && LOOPBACK.test(pageHost);
}

const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let running: Promise<void> | null = null;

/** Probes the server (deduplicated). `force` ignores a recent "up" answer. */
export function refreshServer(force = false): Promise<void> {
  if (running) return running;
  const s = useServerStatus.getState();
  if (!force && s.phase === 'up' && Date.now() - s.checkedAt < FRESH_MS) return Promise.resolve();
  running = (async () => {
    if (offline()) {
      useServerStatus.setState({ phase: 'no-network', health: null, checkedAt: Date.now(), attempt: 0 });
      return;
    }
    const configured = serverConfigured(serverUrl(), globalThis.location?.hostname ?? '', isNativeApp());
    useServerStatus.setState({ phase: 'checking', attempt: 0 });
    const schedule = configured ? WAKE_TIMEOUTS_MS : WAKE_TIMEOUTS_MS.slice(0, 1);
    for (let i = 0; i < schedule.length; i++) {
      if (i > 0) useServerStatus.setState({ phase: 'waking', attempt: i });
      const started = Date.now();
      const health = await checkServer(schedule[i]);
      if (health.ok) {
        useServerStatus.setState({ phase: 'up', health, checkedAt: Date.now(), attempt: 0 });
        return;
      }
      if (offline()) {
        useServerStatus.setState({ phase: 'no-network', health: null, checkedAt: Date.now(), attempt: 0 });
        return;
      }
      const spent = Date.now() - started;
      if (i < schedule.length - 1 && spent < MIN_SPACING_MS) await sleep(MIN_SPACING_MS - spent);
    }
    useServerStatus.setState({ phase: configured ? 'down' : 'not-configured', health: null, checkedAt: Date.now(), attempt: 0 });
  })().finally(() => {
    running = null;
  });
  return running;
}

let watching = false;
/** Reacts to the device going offline/online: re-probe, and let the caller wake its live connection. */
export function installNetworkWatch(onOnline: () => void): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  window.addEventListener('offline', () => useServerStatus.setState({ phase: 'no-network', health: null, checkedAt: Date.now(), attempt: 0 }));
  window.addEventListener('online', () => {
    void refreshServer(true).then(onOnline);
  });
}

/** The message for each server state (shared by Play, Friends, Online and Tournament screens). */
export const SERVER_PHASE_MESSAGE = {
  checking: 'play.serverChecking',
  waking: 'play.serverWaking',
  up: 'play.serverChecking',
  down: 'play.serverOffline',
  'no-network': 'play.noNetwork',
  'not-configured': 'play.serverNotConfigured',
} as const satisfies Record<ServerPhase, string>;
