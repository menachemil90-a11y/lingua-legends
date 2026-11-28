/**
 * "Choose how to play": pick a mode, then one of the ways that mode can be played (from the shared
 * PLAY_OPTIONS matrix), then its settings. Offline options never wait for the server; online options
 * say what they need and offer an offline alternative when the server is unavailable.
 */
import { useEffect, useState } from 'react';
import {
  BOT_TIERS,
  BRACKET_LEVELS,
  BRACKETS,
  bracketForLevel,
  MODES,
  NOT_OFFERED,
  playOptions,
  type Bracket,
  type BotTier,
  type GameModeId,
  type OnlineModeId,
  type PlayOption,
  type PlayStyle,
} from '@lingua/shared';
import { recommendedLevel } from '@lingua/learning';
import { WORD_BATTLE_SETS } from '@lingua/content';
import { Hero, Vehicle } from '../art/Art';
import { Icon, type IconName } from '../art/icons';
import { Button, Panel, Segmented } from '../design';
import { useT, useLang, type MessageKey } from '../i18n';
import { usePlayer } from '../state/player';
import { useNav } from '../state/nav';
import { TacticPicker } from '../games/wordBattle/TacticPicker';
import { connection } from '../net/connection';
import { refreshServer, useServerStatus, type ServerPhase } from '../net/serverStatus';

const STYLE_ICON: Record<PlayStyle, IconName> = {
  solo: 'user',
  bot: 'dice',
  local: 'users',
  cup: 'trophy',
  'online-casual': 'globe',
  'online-ranked': 'crown',
  'online-private': 'link',
  'online-coop': 'users',
};

const SERVER_MESSAGE: Record<ServerPhase, MessageKey> = {
  checking: 'play.serverChecking',
  waking: 'play.serverWaking',
  up: 'play.serverChecking',
  down: 'play.serverOffline',
  'no-network': 'play.noNetwork',
  'not-configured': 'play.serverNotConfigured',
};

const MODE_ART: Partial<Record<GameModeId, IconName>> = {
  'english-conquest': 'castle',
  'english-detective': 'search',
  'escape-room': 'door',
  'debate-arena': 'scroll',
  'real-life': 'chat',
};

export function Play({ initialMode }: { initialMode?: GameModeId }) {
  const preferredTactic = usePlayer((s) => s.preferredTactic);
  const setTactic = usePlayer((s) => s.setTactic);
  const t = useT();
  const lang = useLang();
  const go = useNav((s) => s.go);
  const back = useNav((s) => s.back);
  const learner = usePlayer((s) => s.learner);
  const loadout = usePlayer((s) => s.loadout);
  const playable = MODES.filter((m) => m.status === 'playable');
  const [mode, setMode] = useState<GameModeId>(playable.find((m) => m.id === initialMode)?.id ?? 'word-battle');
  const options = playOptions(mode);
  const [style, setStyle] = useState<PlayStyle>(options[0]!.style);
  const option: PlayOption = options.find((o) => o.style === style) ?? options[0]!;
  const [bracket, setBracket] = useState<Bracket>(bracketForLevel(recommendedLevel(learner)));
  const [tier, setTier] = useState<BotTier>('adept');
  const [setId, setSetId] = useState<string>('');
  const [racers, setRacers] = useState<'2' | '3' | '4'>('4');
  const server = useServerStatus((s) => s.phase);
  const health = useServerStatus((s) => s.health);

  // Keep the chosen style valid when the mode changes.
  useEffect(() => {
    if (!playOptions(mode).some((o) => o.style === style)) setStyle(playOptions(mode)[0]!.style);
  }, [mode, style]);

  // Only online options need the server; check it in the background without blocking anything.
  useEffect(() => {
    void refreshServer();
  }, []);

  const levels = [...BRACKET_LEVELS[bracket]];
  const rankedOff = health?.ok && health.ranked?.source === 'disabled';
  const onlineBlocked = option.online && (server !== 'up' || (style === 'online-ranked' && rankedOff));

  const start = async () => {
    switch (style) {
      case 'solo':
        if (mode === 'sentence-master') return go({ id: 'sentence-practice', levels });
        if (mode === 'english-detective') return go({ id: 'detective' });
        if (mode === 'escape-room') return go({ id: 'escape-room' });
        if (mode === 'debate-arena') return go({ id: 'debate' });
        if (mode === 'real-life') return go({ id: 'real-life' });
        return;
      case 'bot':
        if (mode === 'english-conquest') return go({ id: 'conquest', style: 'bot' });
        return go({
          id: 'match',
          params: {
            kind: 'local',
            mode: mode as OnlineModeId,
            levels,
            botTier: tier,
            ...(setId && mode === 'word-battle' ? { setId } : {}),
            ...(mode === 'word-battle' ? { tactic: preferredTactic } : {}),
            ...(mode === 'grammar-race' ? { racers: Number(racers) } : {}),
          },
        });
      case 'local':
        if (mode === 'english-conquest') return go({ id: 'conquest', style: 'local' });
        if (mode === 'debate-arena') return go({ id: 'debate', local: true });
        return go({ id: 'local-duel', mode: mode as 'word-battle' | 'sentence-master', levels });
      case 'cup':
        return go({ id: 'tournament', tab: 'cup' });
      case 'online-coop':
        return go({ id: 'escape-room' });
      default: {
        const ok = await connection.connect();
        if (!ok) {
          void refreshServer(true);
          return;
        }
        if (style === 'online-private') return go({ id: 'online', mode: mode as OnlineModeId, flow: 'room', bracket });
        return go({ id: 'online', mode: mode as OnlineModeId, flow: 'queue', queue: style === 'online-ranked' ? 'ranked' : 'casual', bracket });
      }
    }
  };

  const notOffered = Object.entries(NOT_OFFERED[mode] ?? {}) as [PlayStyle, string][];
  const offlineAlt = options.find((o) => !o.online && !o.needsPartner);

  return (
    <div className="page">
      <div className="page__head">
        <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
        <h1 className="page__title">{t('play.title')}</h1>
      </div>

      <div className="mode-picker" role="radiogroup" aria-label={t('play.mode')}>
        {playable.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className={`mode-big ${mode === m.id ? 'mode-big--on' : ''}`} onClick={() => setMode(m.id)} data-testid={`mode-${m.id}`}>
            <div className="mode-big__art">
              {m.id === 'grammar-race' ? (
                <Vehicle id={loadout.vehicleId} />
              ) : m.id === 'word-battle' || m.id === 'sentence-master' ? (
                <Hero id={m.id === 'sentence-master' ? 'kael' : loadout.characterId} />
              ) : (
                <span className="mode-big__icon" aria-hidden="true">
                  <Icon name={MODE_ART[m.id] ?? 'star'} />
                </span>
              )}
            </div>
            <strong className="mode-big__name display">{t(`mode.${m.id}` as MessageKey)}</strong>
            <span className="tiny muted">{t(`mode.${m.id}.desc` as MessageKey)}</span>
          </button>
        ))}
      </div>
      <p className="small muted mode-picker__desc" aria-live="polite">
        <strong><bdi>{t(`mode.${mode}` as MessageKey)}</bdi></strong> — {t(`mode.${mode}.desc` as MessageKey)}
      </p>

      <Panel title={t('play.how')}>
        <div className="styles" role="radiogroup" aria-label={t('play.how')}>
          {options.map((o) => (
            <button
              key={o.style}
              type="button"
              role="radio"
              aria-checked={style === o.style}
              className={`style-card ${style === o.style ? 'style-card--on' : ''}`}
              onClick={() => setStyle(o.style)}
              data-testid={`style-${o.style}`}
            >
              <span className="style-card__icon">
                <Icon name={STYLE_ICON[o.style]} />
              </span>
              <span className="style-card__text">
                <strong>{t(`play.style.${o.style}` as MessageKey)}</strong>
                <span className="tiny muted">{t(`play.styleDesc.${o.style}` as MessageKey)}</span>
                <span className="style-card__badges">
                  {o.online ? (
                    <span className="badge badge--net">
                      <Icon name="wifiOff" /> {t('play.badge.internet')}
                    </span>
                  ) : (
                    <span className="badge badge--offline">
                      <Icon name="check" /> {t('play.badge.offline')}
                    </span>
                  )}
                  {o.needsPartner && (
                    <span className="badge">
                      <Icon name="users" /> {t('play.badge.partner')}
                    </span>
                  )}
                  {(o.style === 'bot' || o.style === 'cup') && (
                    <span className="badge">
                      <Icon name="dice" /> {t('play.badge.bots')}
                    </span>
                  )}
                  {o.players[1] > 1 && (
                    <span className="badge">
                      <bdi dir="ltr">{o.players[0] === o.players[1] ? o.players[0] : `${o.players[0]}–${o.players[1]}`}</bdi> {t('play.badge.players')}
                    </span>
                  )}
                </span>
              </span>
            </button>
          ))}
        </div>
        {notOffered.length > 0 && (
          <ul className="plain-list tiny muted not-offered">
            {notOffered.map(([s, why]) => (
              <li key={s}>
                <Icon name="info" /> {t(`play.notOffered.${why}` as MessageKey)}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={t('play.settings')}>
        <div className="stack">
          {style !== 'solo' && style !== 'cup' && style !== 'online-coop' && (
            <div className="field">
              <span className="field__label">{t('play.bracket')}</span>
              <Segmented label={t('play.bracket')} value={bracket} onChange={setBracket} options={BRACKETS.map((b) => ({ value: b, label: t(`play.bracket.${b}` as MessageKey) }))} />
            </div>
          )}
          {style === 'bot' && mode !== 'english-conquest' && (
            <div className="field">
              <span className="field__label">{t('play.botLevel')}</span>
              <Segmented label={t('play.botLevel')} value={tier} onChange={setTier} options={BOT_TIERS.map((b) => ({ value: b, label: t(`bot.${b}` as MessageKey) }))} />
            </div>
          )}
          {style === 'bot' && mode === 'grammar-race' && (
            <div className="field">
              <span className="field__label">{t('play.racers')}</span>
              <Segmented label={t('play.racers')} value={racers} onChange={setRacers} options={(['2', '3', '4'] as const).map((n) => ({ value: n, label: n }))} />
            </div>
          )}
          {style === 'bot' && mode === 'word-battle' && (
            <div className="field">
              <label className="field__label" htmlFor="set">
                {t('play.set')}
              </label>
              <select id="set" className="input" value={setId} onChange={(e) => setSetId(e.target.value)}>
                <option value="">{t('play.anySet')}</option>
                {WORD_BATTLE_SETS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {lang === 'he' ? s.nameHe : s.name} ({s.levels.join('–')})
                  </option>
                ))}
              </select>
            </div>
          )}
          {mode === 'word-battle' && (style === 'bot' || style.startsWith('online')) && (
            <div className="field">
              <span className="field__label">{t('tactic.title')}</span>
              <TacticPicker value={preferredTactic} onChange={setTactic} compact />
            </div>
          )}
          {(mode === 'english-conquest' || style === 'cup' || style === 'online-coop' || (style === 'solo' && mode !== 'sentence-master')) && (
            <p className="small muted">{t('play.moreOnNext')}</p>
          )}

          {onlineBlocked ? (
            <div className="notice notice--warn" role="status" data-testid="online-blocked">
              <Icon name="wifiOff" />
              <div className="stack">
                <p className="small" data-phase={server}>{server === 'up' && rankedOff ? t('play.rankedOff') : t(SERVER_MESSAGE[server])}</p>
                <div className="row">
                  {(server === 'down' || server === 'no-network') && (
                    <Button size="sm" variant="ghost" icon="refresh" onClick={() => void refreshServer(true)} data-testid="server-retry">
                      {t('common.retry')}
                    </Button>
                  )}
                  {offlineAlt && server !== 'checking' && (
                    <Button size="sm" icon={STYLE_ICON[offlineAlt.style]} onClick={() => setStyle(offlineAlt.style)} data-testid="offline-alternative">
                      {t('play.tryInstead', { what: t(`play.style.${offlineAlt.style}` as MessageKey) })}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
          <Button variant="primary" size="lg" icon="play" disabled={onlineBlocked} onClick={() => void start()} data-testid="start-bot">
            {t('common.start')}
          </Button>
          {option.online && !onlineBlocked && <p className="tiny muted">{t('queue.noBots').split('?')[0]}.</p>}
        </div>
      </Panel>
    </div>
  );
}
