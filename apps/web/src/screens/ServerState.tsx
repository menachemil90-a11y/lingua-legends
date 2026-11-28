/**
 * What an online screen shows while it has no live connection: "connecting / the server is waking up"
 * while that is in progress, otherwise the real reason (server down, device offline, not configured)
 * with a Retry. Never a bare "offline".
 */
import { Button, StateMessage } from '../design';
import { useT } from '../i18n';
import { connection, useConnection } from '../net/connection';
import { refreshServer, SERVER_PHASE_MESSAGE, useServerStatus } from '../net/serverStatus';

export function ServerState({ onBack }: { onBack?: () => void }) {
  const t = useT();
  const phase = useServerStatus((s) => s.phase);
  const status = useConnection((s) => s.status);
  const busy = status === 'connecting' || status === 'reconnecting' || phase === 'checking' || phase === 'waking';
  const message = SERVER_PHASE_MESSAGE[phase === 'up' && !busy ? 'down' : phase];
  const retry = () => {
    void refreshServer(true).then(() => connection.connect());
  };
  return (
    <StateMessage
      icon={busy ? 'refresh' : 'wifiOff'}
      title={busy ? t('net.connecting') : t('common.offline')}
      error={!busy}
      action={
        <div className="row">
          {!busy && (
            <Button variant="primary" icon="refresh" onClick={retry} data-testid="online-retry">
              {t('common.retry')}
            </Button>
          )}
          {onBack && <Button onClick={onBack}>{t('common.back')}</Button>}
        </div>
      }
    >
      <span data-testid="server-state" data-phase={phase}>
        {t(message)}
      </span>
    </StateMessage>
  );
}
