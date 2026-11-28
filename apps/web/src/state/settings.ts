import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage, STORAGE_PREFIX } from './storage';
import { buildDefaultServer, currentPage, effectiveServer, sanitizeOverride } from '../net/serverUrl';
import { isNativeApp } from '../native/platform';

export type UiLanguage = 'he' | 'en';
export type ExplanationLanguage = 'he' | 'en' | 'both';

export interface SettingsState {
  language: UiLanguage;
  explanations: ExplanationLanguage;
  immersion: boolean;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  visualCues: boolean;
  /** A server the player chose in Settings; null = the build's server. Read it through `serverUrl()`. */
  serverOverride: string | null;
  set: (patch: Partial<Omit<SettingsState, 'set'>>) => void;
}

/** The build's multiplayer server (see net/serverUrl.ts). */
export const DEFAULT_SERVER = buildDefaultServer({ url: import.meta.env.VITE_MULTIPLAYER_URL as string | undefined, prod: import.meta.env.PROD });

function prefersReducedMotion(): boolean {
  try {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

/** Hebrew is the default interface for the primary (Israeli) audience; English is one tap away. */
function defaultLanguage(): UiLanguage {
  return 'he';
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      language: defaultLanguage(),
      explanations: 'both',
      immersion: false,
      musicVolume: 0.35,
      sfxVolume: 0.7,
      muted: false,
      reducedMotion: prefersReducedMotion(),
      highContrast: false,
      visualCues: true,
      serverOverride: null,
      set: (patch) => set(patch),
    }),
    {
      name: `${STORAGE_PREFIX}settings`,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ set: _set, ...rest }) => rest,
      version: 2,
      // v1 stored the build's default URL as `serverUrl` (often http://localhost:2567). Keep only a real,
      // usable choice as an override; every other setting (and all progress, stored elsewhere) is kept.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as Record<string, unknown>;
        if (version < 2) {
          const { serverUrl: legacyUrl, ...rest } = old;
          return { ...rest, serverOverride: sanitizeOverride(typeof legacyUrl === 'string' ? legacyUrl : null, DEFAULT_SERVER, currentPage(isNativeApp())) };
        }
        return old;
      },
    },
  ),
);

/** Effective UI language (immersion forces English). */
export function effectiveLanguage(s: Pick<SettingsState, 'language' | 'immersion'>): UiLanguage {
  return s.immersion ? 'en' : s.language;
}

export function effectiveExplanations(s: Pick<SettingsState, 'explanations' | 'immersion'>): ExplanationLanguage {
  return s.immersion ? 'en' : s.explanations;
}

/** The multiplayer server to use now: the player's usable choice, else the build's server. */
export function serverUrl(): string {
  return effectiveServer(useSettings.getState().serverOverride, DEFAULT_SERVER, currentPage(isNativeApp()));
}
