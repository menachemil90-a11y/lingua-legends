/** Share an invitation: Android share sheet in the app, Web Share where supported, else copy. */
import { copyText } from '../design';
import { isNativeApp } from './platform';

export async function shareLink(opts: { title: string; text: string; url: string; copied: string; failed: string }): Promise<void> {
  if (isNativeApp()) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: opts.title, text: opts.text, url: opts.url, dialogTitle: opts.title });
      return;
    } catch {
      // Cancelled or unavailable: fall back to copying.
    }
  } else if (navigator.share) {
    try {
      await navigator.share({ title: opts.title, text: opts.text, url: opts.url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  await copyText(opts.url, { copied: opts.copied, failed: opts.failed });
}
