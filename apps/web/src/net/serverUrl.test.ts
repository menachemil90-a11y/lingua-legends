import { describe, expect, it } from 'vitest';
import { buildDefaultServer, DEV_SERVER, effectiveServer, normalizeServerUrl, PRODUCTION_SERVER, reachableFrom, sanitizeOverride, type PageContext } from './serverUrl';

const SITE: PageContext = { protocol: 'https:', host: 'lingua-legends.pages.dev', native: false };
const APP: PageContext = { protocol: 'https:', host: 'localhost', native: true };
const DEV: PageContext = { protocol: 'http:', host: 'localhost', native: false };

describe('build default', () => {
  it('uses VITE_MULTIPLAYER_URL, else the production server in production builds, else the dev server', () => {
    expect(buildDefaultServer({ url: 'https://my-server.example.com/', prod: true })).toBe('https://my-server.example.com');
    expect(buildDefaultServer({ url: undefined, prod: true })).toBe(PRODUCTION_SERVER);
    // An unset GitHub variable arrives as an empty string in the Android CI build.
    expect(buildDefaultServer({ url: '  ', prod: true })).toBe(PRODUCTION_SERVER);
    expect(buildDefaultServer({ url: undefined, prod: false })).toBe(DEV_SERVER);
    expect(PRODUCTION_SERVER.startsWith('https://')).toBe(true);
  });
});

describe('stored server choice (migration of v1 settings)', () => {
  it('drops the stale localhost URL saved by an older build on the public site and in the app (the bug seen on a real phone)', () => {
    expect(sanitizeOverride('http://localhost:2567', PRODUCTION_SERVER, SITE)).toBeNull();
    expect(sanitizeOverride('http://localhost:2567', PRODUCTION_SERVER, APP)).toBeNull();
    expect(effectiveServer('http://localhost:2567', PRODUCTION_SERVER, SITE)).toBe(PRODUCTION_SERVER);
  });

  it('treats the build default itself as "no override", so future server moves are followed', () => {
    expect(sanitizeOverride('https://lingua-legends.onrender.com/', PRODUCTION_SERVER, SITE)).toBeNull();
  });

  it('keeps an explicit, usable custom server — in development and in production', () => {
    expect(sanitizeOverride('http://192.168.1.20:2567', DEV_SERVER, DEV)).toBe('http://192.168.1.20:2567');
    expect(sanitizeOverride('http://localhost:3000', DEV_SERVER, DEV)).toBe('http://localhost:3000');
    expect(sanitizeOverride('https://staging.example.com', PRODUCTION_SERVER, SITE)).toBe('https://staging.example.com');
    expect(effectiveServer('https://staging.example.com', PRODUCTION_SERVER, APP)).toBe('https://staging.example.com');
  });

  it('ignores choices that can never work from this page: mixed content, garbage, other schemes', () => {
    expect(sanitizeOverride('http://my-server.example.com', PRODUCTION_SERVER, SITE)).toBeNull();
    expect(sanitizeOverride('http://my-server.example.com', PRODUCTION_SERVER, APP)).toBeNull();
    expect(sanitizeOverride('not a url', PRODUCTION_SERVER, SITE)).toBeNull();
    expect(sanitizeOverride('ftp://example.com', PRODUCTION_SERVER, SITE)).toBeNull();
    expect(sanitizeOverride('', PRODUCTION_SERVER, SITE)).toBeNull();
    expect(sanitizeOverride(null, PRODUCTION_SERVER, SITE)).toBeNull();
  });

  it('normalises and checks reachability', () => {
    expect(normalizeServerUrl(' https://a.example.com/// ')).toBe('https://a.example.com');
    expect(normalizeServerUrl('https://a.example.com:8443/base/')).toBe('https://a.example.com:8443/base');
    expect(reachableFrom('https://a.example.com', SITE)).toBe(true);
    expect(reachableFrom('http://localhost:2567', DEV)).toBe(true);
    expect(reachableFrom('http://127.0.0.1:2567', APP)).toBe(false);
  });
});

describe('settings store migration (v0/v1 → v2)', () => {
  it('turns the old stored serverUrl into "no override" and keeps every other setting', async () => {
    const { useSettings } = await import('../state/settings');
    const migrate = useSettings.persist.getOptions().migrate!;
    const v1 = { language: 'en', muted: true, musicVolume: 0.1, serverUrl: 'http://localhost:2567' };
    const migrated = (await migrate(v1, 0)) as Record<string, unknown>;
    expect(migrated).toMatchObject({ language: 'en', muted: true, musicVolume: 0.1, serverOverride: null });
    expect(migrated).not.toHaveProperty('serverUrl');
    const custom = (await migrate({ serverUrl: 'https://staging.example.com' }, 1)) as Record<string, unknown>;
    expect(custom.serverOverride).toBe('https://staging.example.com');
  });
});
