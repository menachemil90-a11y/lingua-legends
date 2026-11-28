/**
 * Platform detection without importing Capacitor into the website bundle: the Android app's native
 * bridge defines `window.Capacitor` before our code runs.
 */
interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

export function isNativeApp(): boolean {
  const cap = (globalThis as { Capacitor?: CapacitorGlobal }).Capacitor;
  return !!cap?.isNativePlatform?.();
}

/** Public address of the website, used for invitation links shared from inside the app. */
export const PUBLIC_WEB_URL = ((import.meta.env.VITE_PUBLIC_WEB_URL as string | undefined) || 'https://lingua-legends.pages.dev').replace(/\/$/, '');

/** Android package id (must match apps/mobile/capacitor.config.json). */
export const ANDROID_APP_ID = 'com.lingualegends.game';

/** A phone/tablet browser on Android (not our app), where "Open in the app" makes sense. */
export function isAndroidBrowser(): boolean {
  return !isNativeApp() && typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
}
