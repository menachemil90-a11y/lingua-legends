/**
 * Pass-and-play duel for two people on one device (Word Battle questions or Sentence Master
 * puzzles). Both players get the same item in turn; the next player's question stays hidden until
 * they confirm they hold the device. Works offline; no rating. Only the device owner's (player 1's)
 * answers feed the learning profile, and only the owner earns XP.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { gradeAnswer, prepareRoundQuestion, type CefrLevel, type ContentItem, type GradeResult, type RoundQuestion } from '@lingua/shared';
import { eventFromItem, selectItems } from '@lingua/learning';
import { sentencePool, wordBattlePool } from '@lingua/content';
import { Hero } from '../../art/Art';
import { Icon } from '../../art/icons';
import { Button, Chip, Dialog, En, Panel, Segmented, TimerRing } from '../../design';
import { useT, type MessageKey } from '../../i18n';
import { sfx } from '../../audio/sfx';
import { sanitizeNickname, usePlayer } from '../../state/player';
import { useNav } from '../../state/nav';
import { useMusic } from '../../audio/useMusic';
import { uid } from '../../state/storage';
import { Explanation, Prompt } from '../shared/components';
import { TileBoard } from '../sentenceMaster/TileBoard';
import { LOCAL_TURN_MS, localPoints, localWinner } from './scoring';

type DuelMode = 'word-battle' | 'sentence-master';
interface TurnResult {
  correct: boolean;
  points: number;
  answer: string;
  grade: GradeResult;
}

export function LocalDuel({ mode, levels }: { mode: DuelMode; levels: CefrLevel[] }) {
  const t = useT();
  const back = useNav((s) => s.back);
  const nickname = usePlayer((s) => s.nickname);
  const [guest, setGuest] = useState('');
  const [rounds, setRounds] = useState<'5' | '8'>(mode === 'word-battle' ? '8' : '5');
  const [started, setStarted] = useState(false);
  if (started) return <DuelPlay mode={mode} levels={levels} rounds={Number(rounds)} names={[nickname, sanitizeNickname(guest.trim() || t('local.player', { n: 2 }))]} />;
  return (
    <div className="page">
      <div className="page__head">
        <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
        <h1 className="page__title">{t(`mode.${mode}` as MessageKey)}</h1>
        <Chip tone="purple">{t('play.style.local')}</Chip>
      </div>
      <Panel gold className="stack">
        <p>{t('local.duelIntro')}</p>
        <label className="field">
          <span className="field__label">{t('local.nameOf', { n: 2 })}</span>
          <input className="input" maxLength={16} value={guest} placeholder={t('local.player', { n: 2 })} onChange={(e) => setGuest(e.target.value)} data-testid="local-name-2" />
        </label>
        <span className="field__label">{t('local.rounds')}</span>
        <Segmented label={t('local.rounds')} value={rounds} onChange={setRounds} options={(['5', '8'] as const).map((n) => ({ value: n, label: n }))} />
        <p className="tiny muted">{t('local.ownerNote')}</p>
        <Button variant="primary" size="lg" icon="play" onClick={() => setStarted(true)} data-testid="local-start">
          {t('common.start')}
        </Button>
      </Panel>
    </div>
  );
}

function DuelPlay({ mode, levels, rounds, names }: { mode: DuelMode; levels: CefrLevel[]; rounds: number; names: [string, string] }) {
  useMusic('battle');
  const t = useT();
  const back = useNav((s) => s.back);
  const learner = usePlayer((s) => s.learner);
  const loadout = usePlayer((s) => s.loadout);
  const recordLearning = usePlayer((s) => s.recordLearning);
  const recordMatch = usePlayer((s) => s.recordMatch);
  const limit = LOCAL_TURN_MS[mode];
  const items = useMemo<ContentItem[]>(() => {
    const pool = mode === 'word-battle' ? wordBattlePool(levels) : sentencePool(levels);
    return selectItems(pool, learner, { count: rounds, now: Date.now(), random: Math.random, levels });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const total = Math.min(rounds, items.length);
  const [round, setRound] = useState(0);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [phase, setPhase] = useState<'handoff' | 'answer' | 'reveal' | 'end'>('handoff');
  const [results, setResults] = useState<[TurnResult | null, TurnResult | null]>([null, null]);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [order, setOrder] = useState<string[]>([]);
  const [deadline, setDeadline] = useState(0);
  const startedAt = useRef(0);
  const recorded = useRef(false);
  const correctCount = useRef<[number, number]>([0, 0]);
  // Each player gets the same item but with independently shuffled options.
  const rq: RoundQuestion | null = useMemo(
    () => (items[round] ? prepareRoundQuestion(items[round]!, uid(`ld${turn}`), Math.random) : null),
    [items, round, turn],
  );

  const beginTurn = () => {
    startedAt.current = Date.now();
    setDeadline(Date.now() + limit);
    setOrder([]);
    setPhase('answer');
  };

  // Time is up: the turn ends with no answer.
  useEffect(() => {
    if (phase !== 'answer') return;
    const id = setTimeout(() => submit(null), Math.max(0, deadline - Date.now()) + 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, deadline]);

  const submit = (answer: { kind: 'option'; optionId: string } | { kind: 'tiles'; tileIds: string[] } | null) => {
    if (!rq || phase !== 'answer') return;
    const ms = Date.now() - startedAt.current;
    const grade = answer ? gradeAnswer(rq, answer) : gradeAnswer(rq, { kind: 'option', optionId: '' });
    const correct = !!answer && grade.correct && ms <= limit + 500;
    const points = localPoints(correct, ms, limit);
    sfx.play(correct ? 'correct' : 'wrong');
    const text =
      answer?.kind === 'option'
        ? (rq.question.options?.find((o) => o.id === answer.optionId)?.text ?? '')
        : answer?.kind === 'tiles'
          ? answer.tileIds.map((id) => rq.question.tiles?.find((x) => x.id === id)?.text ?? '').join(' ')
          : t('local.noAnswer');
    if (turn === 0)
      recordLearning([
        eventFromItem(rq.item, { id: uid('ev_'), playerId: '', mode, correct, responseMs: ms, timestamp: Date.now(), ...(grade.errorCategory ? { errorCategory: grade.errorCategory } : {}) }),
      ]);
    if (correct) correctCount.current[turn] += 1;
    setResults((r) => (turn === 0 ? [{ correct, points, answer: text, grade }, r[1]] : [r[0], { correct, points, answer: text, grade }]));
    setScores((s) => (turn === 0 ? [s[0] + points, s[1]] : [s[0], s[1] + points]));
    if (turn === 0) {
      setTurn(1);
      setPhase('handoff');
    } else setPhase('reveal');
  };

  const next = () => {
    if (round + 1 >= total) {
      setPhase('end');
      if (!recorded.current) {
        recorded.current = true;
        const w = localWinner(scores);
        sfx.play(w === null ? 'heal' : 'victory');
        recordMatch({
          mode,
          online: false,
          queue: 'local',
          opponent: { nickname: names[1], isBot: false, characterId: 'kael' },
          result: w === 0 ? 'win' : w === 1 ? 'loss' : 'draw',
          correct: correctCount.current[0],
          incorrect: total - correctCount.current[0],
          accuracy: total ? correctCount.current[0] / total : 0,
          bestCombo: 0,
          xp: 20 + correctCount.current[0] * 5,
          shards: 5,
        });
      }
      return;
    }
    setRound((r) => r + 1);
    setTurn(0);
    setResults([null, null]);
    setPhase('handoff');
  };

  const winner = localWinner(scores);
  const correctText = rq?.question.options?.find((o) => rq.key.correctOptionIds?.includes(o.id))?.text ?? rq?.key.acceptedSequences?.[0]?.join(' ') ?? '';

  return (
    <div className="page local-duel" data-testid="local-duel">
      <div className="local-duel__score" aria-live="polite">
        {[0, 1].map((i) => (
          <div key={i} className={`local-duel__player ${turn === i && phase !== 'reveal' && phase !== 'end' ? 'is-turn' : ''}`}>
            <Hero id={i === 0 ? loadout.characterId : 'kael'} flip={i === 1} className="local-duel__hero" />
            <span className="small">
              <strong>{names[i]}</strong>
            </span>
            <span className="local-duel__points num" dir="ltr">
              {scores[i]}
            </span>
          </div>
        ))}
        <Chip tone="gold">{t('match.round', { n: Math.min(round + 1, total) })} / <bdi dir="ltr">{total}</bdi></Chip>
      </div>

      {phase === 'answer' && rq && (
        <Panel className="stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <strong className="small">{t('local.turnOf', { name: names[turn] })}</strong>
            <TimerRing deadline={deadline} total={limit} size={46} />
          </div>
          {rq.question.context && (
            <En as="div" className="q-context">
              {rq.question.context}
            </En>
          )}
          {mode === 'word-battle' ? (
            <>
              <Prompt text={rq.question.prompt} fill={null} correct={null} />
              <div className="answer-grid">
                {rq.question.options?.map((o, k) => (
                  <button key={o.id} type="button" className="answer" onClick={() => submit({ kind: 'option', optionId: o.id })} data-testid="local-answer">
                    <span className="answer__key">{'ABCD'[k]}</span>
                    <En className="answer__text">{o.text}</En>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <En as="p" className="sm__prompt">
                {rq.question.prompt}
              </En>
              <TileBoard tiles={rq.question.tiles ?? []} value={order} onChange={setOrder} onSubmit={() => submit({ kind: 'tiles', tileIds: order })} disabled={false} state="idle" />
              <Button variant="secondary" icon="check" disabled={order.length !== (rq.question.tiles?.length ?? 0)} onClick={() => submit({ kind: 'tiles', tileIds: order })}>
                {t('common.check')}
              </Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => submit(null)}>
            {t('local.pass')}
          </Button>
        </Panel>
      )}

      {phase === 'reveal' && rq && (
        <Panel className="stack" data-testid="local-reveal">
          <strong>{t('local.answerWas')}</strong>
          <En as="p" className="q-context">
            {correctText}
          </En>
          <ul className="plain-list">
            {[0, 1].map((i) => {
              const r = results[i];
              return (
                <li key={i} className={`finding finding--${r?.correct ? 'good' : 'tip'}`}>
                  <Icon name={r?.correct ? 'check' : 'x'} />
                  <span>
                    <strong>{names[i]}</strong>: <En>{r?.answer ?? ''}</En> <bdi dir="ltr">+{r?.points ?? 0}</bdi>
                  </span>
                </li>
              );
            })}
          </ul>
          <Explanation exp={rq.item.explanation} feedback={results[0]?.grade.feedback ?? results[1]?.grade.feedback} compact />
          <Button variant="primary" iconEnd="forward" onClick={next} data-testid="local-next">
            {round + 1 >= total ? t('local.seeResult') : t('common.continue')}
          </Button>
        </Panel>
      )}

      <Dialog open={phase === 'handoff'} title={t('local.passTo', { name: names[turn] })} dismissible={false} onClose={() => {}}>
        <div className="stack">
          <p className="small muted">{t('local.passNote')}</p>
          <Button variant="primary" size="lg" icon="play" autoFocus onClick={beginTurn} data-testid="local-ready">
            {t('local.ready', { name: names[turn] })}
          </Button>
        </div>
      </Dialog>

      <Dialog open={phase === 'end'} title={winner === null ? t('result.draw') : t('local.winner', { name: names[winner] })} onClose={back}>
        <div className="stack" data-testid="local-end">
          <p className="num" dir="ltr">
            {names[0]} {scores[0]} — {scores[1]} {names[1]}
          </p>
          <p className="tiny muted">{t('local.ownerNote')}</p>
          <Button variant="primary" onClick={back}>
            {t('result.lobby')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
