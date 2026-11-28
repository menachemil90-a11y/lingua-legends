/**
 * Which multiplayer server the client talks to.
 *
 * - The build decides the default: `VITE_MULTIPLAYER_URL` when set, otherwise the public production
 *   server in production builds (website and Android app), otherwise the local dev server.
 * - A player/developer may choose another server in Settings. That choice is stored as an *override*
 *   and is used only while it can actually work from this page: a loopback address only from a page
 *   served on this computer, and plain http only from a plain-http page (browsers and the app block
 *   mixed content). Anything else falls back to the build default.
 * - Older builds stored the build default itself (often http://localhost:2567) as "the server URL".
 *   Migration turns that into "no override", so those players follow the build again. Nothing else in
 *   storage is touched, so progress is kept.
 */

/** Public production server (Render, free plan). Not a secret: it is the address every client uses. */
export const PRODUCTION_SERVER = 'https://lingua-legends.onrender.com';
export const DEV_SERVER = 'http://localhost:2567';

const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/;

export interface PageContext {
  /** location.protocol, e.g. "https:" */
  protocol: string;
  /** location.hostname */
  host: string;
  /** Running inside the Android app (its page is https://localhost but it is not this computer). */
  native: boolean;
}

export function buildDefaultServer(env: { url?: string | undefined; prod: boolean }): string {
  const fromEnv = env.url?.trim();
  if (fromEnv) return normalizeServerUrl(fromEnv) ?? fromEnv;
  return env.prod ? PRODUCTION_SERVER : DEV_SERVER;
}

/** "https://host/" → "https://host"; null for anything that is not an http(s) URL. */
export function normalizeServerUrl(raw: string | null | undefined): string | null {
  const text = raw?.trim();
  if (!text) return null;
  try {
    const u = new URL(text);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

export function isLoopbackUrl(url: string): boolean {
  try {
    return LOOPBACK.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** Could this page reach that server at all? */
export function reachableFrom(url: string, page: PageContext): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const localPage = !page.native && LOOPBACK.test(page.host);
  if (LOOPBACK.test(u.hostname) && !localPage) return false;
  if (u.protocol === 'http:' && (page.protocol === 'https:' || page.native) && !LOOPBACK.test(u.hostname)) return false;
  return true;
}

/** The override to keep from a stored value (null = follow the build default). */
export function sanitizeOverride(stored: string | null | undefined, buildDefault: string, page: PageContext): string | null {
  const url = normalizeServerUrl(stored);
  if (!url) return null;
  if (url === normalizeServerUrl(buildDefault)) return null;
  if (!reachableFrom(url, page)) return null;
  return url;
}

export function effectiveServer(override: string | null | undefined, buildDefault: string, page: PageContext): string {
  return sanitizeOverride(override, buildDefault, page) ?? buildDefault;
}

export function currentPage(native: boolean): PageContext {
  const loc = globalThis.location as Location | undefined;
  return { protocol: loc?.protocol ?? 'https:', host: loc?.hostname ?? '', native };
}
