import { afterEach, describe, expect, it, vi } from 'vitest';
import { refreshServer, serverConfigured, useServerStatus, WAKE_TIMEOUTS_MS } from './serverStatus';
import { useSettings } from '../state/settings';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  useServerStatus.setState({ phase: 'checking', health: null, checkedAt: 0, attempt: 0 });
});

describe('serverConfigured', () => {
  it('treats a loopback server as "not configured" outside local development', () => {
    expect(serverConfigured('https://ll-server.example.com', 'lingua-legends.pages.dev', false)).toBe(true);
    expect(serverConfigured('http://localhost:2567', 'localhost', false)).toBe(true); // dev in a browser
    expect(serverConfigured('http://localhost:2567', 'lingua-legends.pages.dev', false)).toBe(false); // public site, no server
    expect(serverConfigured('http://127.0.0.1:2567', 'localhost', true)).toBe(false); // the app's own localhost
    expect(serverConfigured('not a url', 'localhost', false)).toBe(false);
  });
});

describe('refreshServer', () => {
  it('reports "up" with the health payload', async () => {
    useSettings.setState({ serverOverride: 'https://ll-server.example.com' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, ranked: { source: 'disabled', size: 0 } }), { status: 200 })));
    await refreshServer(true);
    expect(useServerStatus.getState()).toMatchObject({ phase: 'up', health: { ok: true, ranked: { source: 'disabled' } } });
  });

  it('keeps waking a sleeping server with longer timeouts before giving up', async () => {
    vi.useFakeTimers();
    useSettings.setState({ serverOverride: 'https://ll-server.example.com' });
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1;
        if (calls < 3) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }),
    );
    const done = refreshServer(true);
    await vi.advanceTimersByTimeAsync(3000);
    expect(useServerStatus.getState().phase).toBe('waking');
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    expect(calls).toBe(3);
    expect(useServerStatus.getState().phase).toBe('up');
  });

  it('says "down" after the whole schedule, and "not configured" at once for a loopback build', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    useSettings.setState({ serverOverride: 'https://ll-server.example.com' });
    const done = refreshServer(true);
    await vi.advanceTimersByTimeAsync(WAKE_TIMEOUTS_MS.length * 3000);
    await done;
    expect(useServerStatus.getState().phase).toBe('down');

    useSettings.setState({ serverOverride: null }); // the dev build's default is http://localhost:2567
    await refreshServer(true);
    expect(useServerStatus.getState().phase).toBe('not-configured');
    expect(fetch).toHaveBeenCalledTimes(WAKE_TIMEOUTS_MS.length + 1);
  });

  it('reports "no network" without probing when the device is offline', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await refreshServer(true);
    expect(useServerStatus.getState().phase).toBe('no-network');
    expect(f).not.toHaveBeenCalled();
  });
});
