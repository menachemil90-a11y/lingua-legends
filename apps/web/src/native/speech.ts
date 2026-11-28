/**
 * Text-to-speech for listening tasks. Browsers use the on-device Web Speech API; the Android
 * WebView has none, so the app uses the device's own Android TTS engine through a plugin.
 * Nothing is sent to any server by us in either case.
 */
import { isNativeApp } from './platform';

const webTts = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

export function speechAvailable(): boolean {
  return isNativeApp() || webTts();
}

export async function speak(text: string, rate = 1): Promise<void> {
  if (isNativeApp()) {
    const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
    await TextToSpeech.stop().catch(() => {});
    await TextToSpeech.speak({ text, lang: 'en-US', rate, pitch: 1, volume: 1, category: 'playback' });
    return;
  }
  if (!webTts()) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (isNativeApp()) {
    void import('@capacitor-community/text-to-speech').then(({ TextToSpeech }) => TextToSpeech.stop()).catch(() => {});
    return;
  }
  if (webTts()) window.speechSynthesis.cancel();
}
