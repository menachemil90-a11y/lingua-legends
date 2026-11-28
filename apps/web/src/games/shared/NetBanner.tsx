/**
 * Connection state during an online match: "reconnecting" with a reconnect-now button when the socket
 * dropped, and a quiet "weak connection" note when the round trip is slow. Never blocks the game —
 * the server keeps the match and its timers, and resumes us on reconnect.
 */
import { Icon } from '../../art/icons';
import { Button } from '../../design';
import { useT } from '../../i18n';
import { connection, useConnection } from '../../net/connection';

/** Round trip above which we tell the player their connection is weak. */
export const WEAK_RTT_MS = 450;

export function NetBanner() {
  const t = useT();
  const status = useConnection((s) => s.status);
  const latency = useConnection((s) => s.latencyMs);
  if (status === 'reconnecting' || status === 'unavailable') {
    return (
      <div className="net-banner net-banner--lost" role="status" aria-live="polite" data-testid="net-banner">
        <Icon name="wifiOff" />
        <span>{t('match.reconnecting')}</span>
        <Button size="sm" variant="ghost" icon="refresh" onClick={() => connection.wake()}>
          {t('net.retryNow')}
        </Button>
      </div>
    );
  }
  if (status === 'connected' && latency !== null && latency > WEAK_RTT_MS) {
    return (
      <div className="net-banner" role="status" data-testid="net-weak">
        <Icon name="wifiOff" />
        <span>{t('match.weakConnection')}</span>
        <bdi dir="ltr" className="tiny">
          {latency} ms
        </bdi>
      </div>
    );
  }
  return null;
}
