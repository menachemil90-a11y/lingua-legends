/** Debate Arena — private practice: opening, prepared opposition, rebuttal, closing. Transparent checklist only, never a grade. */
import { useMemo, useState, type ReactNode } from 'react';
import { DEBATE_TOPICS, type DebateTopic } from '@lingua/content';
import { checkWriting, debateChecklist, type WritingReport } from '@lingua/learning';
import { Icon } from '../art/icons';
import { Button, Chip, Dialog, En, He, Panel, ProgressBar, Segmented, TileArt, copyText } from '../design';
import { SCENE_ICON } from '../art/sceneIcons';
import { useT, useLang, type MessageKey } from '../i18n';
import { usePlayer } from '../state/player';
import { useNav } from '../state/nav';
import { sfx } from '../audio/sfx';

const STEPS = ['opening', 'rebuttal', 'closing', 'review'] as const;
type Step = (typeof STEPS)[number];
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function Report({ report }: { report: WritingReport }) {
  const t = useT();
  const lang = useLang();
  return (
    <div className="stack">
      <div className="row small">
        <Chip>{t('bagrut.words', { n: report.words })}</Chip>
        <Chip>{t('debate.sentences', { n: report.sentences })}</Chip>
        <Chip>{t('debate.avgLength', { n: report.avgSentenceLength })}</Chip>
      </div>
      <ul className="plain-list findings">
        {report.findings.map((f) => (
          <li key={f.id} className={`finding finding--${f.kind}`}>
            <Icon name={f.kind === 'good' ? 'check' : f.kind === 'error' ? 'x' : 'info'} />
            <span>
              {lang === 'he' ? <He>{f.he}</He> : f.en}
              {f.matches && f.matches.length > 0 && (
                <span className="tiny muted">
                  {' '}
                  (<En>{f.matches.join(', ')}</En>)
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Structure markers highlighted in model openings. Each kind has its own underline style + legend label. */
const MARKERS: { kind: 'stance' | 'reason' | 'example' | 'concede' | 'answer' | 'close'; re: RegExp }[] = [
  { kind: 'stance', re: /\b(In my opinion|I strongly believe|I believe|I would argue|I am convinced|From my point of view)\b/ },
  { kind: 'concede', re: /\b(Some people argue|Some people say|It is true that|Admittedly|critics argue)\b/ },
  { kind: 'answer', re: /\b([Hh]owever|[Nn]evertheless)\b/ },
  { kind: 'example', re: /\b(For example|For instance)\b/ },
  { kind: 'close', re: /\b(For these reasons|Therefore|To sum up|In conclusion)\b/ },
  { kind: 'reason', re: /\b(because|since|which leads to)\b/ },
];
const MARKER_RE = new RegExp(MARKERS.map((m) => m.re.source).join('|'), 'g');

function marked(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MARKER_RE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const kind = MARKERS.find((k) => k.re.test(m[0]))?.kind ?? 'reason';
    out.push(
      <mark key={at} className={`mk mk--${kind}`}>
        {m[0]}
      </mark>,
    );
    last = at + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

/** One possible strong opening for comparison — never a grade, never "the" right answer. */
function ModelOpening({ topic, side }: { topic: DebateTopic; side: 'for' | 'against' }) {
  const t = useT();
  const other = side === 'for' ? 'against' : 'for';
  return (
    <section className="debate-model" data-testid="debate-model">
      <strong>{t('debate.modelTitle')}</strong>
      <p className="tiny muted">{t('debate.modelNote')}</p>
      <ul className="mk-legend plain-list" aria-label={t('debate.modelLegend')}>
        {(['stance', 'reason', 'example', 'concede', 'answer', 'close'] as const).map((k) => (
          <li key={k}>
            <mark className={`mk mk--${k}`}>{t(`debate.mk.${k}` as MessageKey)}</mark>
          </li>
        ))}
      </ul>
      <En as="p" className="debate-model__text">
        {marked(topic.modelOpening[side])}
      </En>
      <details>
        <summary className="small">{t('debate.modelOther')}</summary>
        <En as="p" className="debate-model__text">
          {marked(topic.modelOpening[other])}
        </En>
      </details>
    </section>
  );
}

function Workspace({ topic }: { topic: DebateTopic }) {
  const t = useT();
  const lang = useLang();
  const back = useNav((s) => s.back);
  const notes = usePlayer((s) => s.bagrut.notes);
  const saveBagrut = usePlayer((s) => s.saveBagrut);
  const recordMatch = usePlayer((s) => s.recordMatch);
  const recordDebate = usePlayer((s) => s.recordDebate);
  const [side, setSide] = useState<'for' | 'against'>('for');
  const [step, setStep] = useState<Step>('opening');
  const key = (part: string) => `debate:${topic.id}:${side}:${part}`;
  const [opening, setOpening] = useState(notes[key('opening')] ?? '');
  const [rebuttal, setRebuttal] = useState(notes[key('rebuttal')] ?? '');
  const [closing, setClosing] = useState(notes[key('closing')] ?? '');
  const persist = () =>
    saveBagrut({ notes: { ...usePlayer.getState().bagrut.notes, [key('opening')]: opening, [key('rebuttal')]: rebuttal, [key('closing')]: closing } });
  const openingReport = useMemo(() => checkWriting(opening, { minWords: topic.openingWords[0], maxWords: topic.openingWords[1] }), [opening, topic]);
  const rebuttalReport = useMemo(() => checkWriting(rebuttal, { minWords: topic.rebuttalWords[0], maxWords: topic.rebuttalWords[1], expectConcession: true }), [rebuttal, topic]);
  const closingReport = useMemo(() => checkWriting(closing, { minWords: topic.closingWords[0], maxWords: topic.closingWords[1], expectSummary: true }), [closing, topic]);
  const checklist = useMemo(() => debateChecklist({ opening: openingReport, rebuttal: rebuttalReport, closing: closingReport }), [openingReport, rebuttalReport, closingReport]);
  const stepIndex = STEPS.indexOf(step);
  const advance = (to: Step) => {
    persist();
    setStep(to);
    sfx.play('page');
  };
  const finish = () => {
    persist();
    setStep('review');
    sfx.play('correct');
    const met = checklist.filter((c) => c.met).length;
    recordDebate({ topicId: topic.id, side, met, total: checklist.length });
    // Practice is rewarded for completing it, never for the opinion or a "score".
    recordMatch({ mode: 'debate-arena', online: false, queue: 'solo', opponent: null, result: 'complete', correct: 0, incorrect: 0, accuracy: 0, bestCombo: 0, xp: 60, shards: 15 });
  };

  const editor = (part: 'opening' | 'rebuttal' | 'closing', value: string, set: (v: string) => void, range: [number, number], hint: MessageKey) => (
    <div className="stack">
      <strong>{t(`debate.${part}` as MessageKey)}</strong>
      <p className="small muted">{t(hint)}</p>
      <textarea className="input en" dir="ltr" lang="en" value={value} onChange={(e) => set(e.target.value)} onBlur={persist} disabled={step !== part} aria-label={t(`debate.${part}` as MessageKey)} spellCheck data-testid={`debate-${part}`} />
      <ProgressBar value={Math.min(1, words(value) / range[0])} tone="good" label={t('bagrut.words', { n: words(value) })} />
      <span className="tiny muted">{t('bagrut.wordTarget', { min: range[0], max: range[1] })}</span>
    </div>
  );

  return (
    <div className="page">
      <div className="page__head">
        <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
        <h1 className="page__title">{t('mode.debate-arena')}</h1>
        <Chip tone="purple">{topic.level}</Chip>
      </div>
      <Panel gold>
        <En as="h2" className="display debate-motion">
          {topic.motion}
        </En>
        {lang === 'he' && <He as="p" className="small muted">{topic.motionHe}</He>}
        <div className="row" style={{ marginTop: 10 }}>
          <span className="field__label">{t('debate.side')}</span>
          <Segmented label={t('debate.side')} value={side} onChange={(v) => step === 'opening' && setSide(v)} options={[{ value: 'for', label: t('debate.for') }, { value: 'against', label: t('debate.against') }]} />
        </div>
        <ol className="debate-steps" aria-label={t('debate.progress')}>
          {STEPS.map((s, i) => (
            <li key={s} className={`debate-step ${i < stepIndex ? 'debate-step--done' : i === stepIndex ? 'debate-step--now' : ''}`}>
              <Icon name={i < stepIndex ? 'check' : i === stepIndex ? 'pen' : 'lock'} />
              <span>{t(`debate.step.${s}` as MessageKey)}</span>
            </li>
          ))}
        </ol>
        <p className="tiny muted" style={{ marginTop: 8 }}>
          {t('debate.neutral')}
        </p>
      </Panel>

      <div className="reading">
        <Panel className="stack">
          {editor('opening', opening, setOpening, topic.openingWords, 'debate.openingHint')}
          {step === 'opening' && (
            <Button variant="primary" iconEnd="forward" disabled={words(opening) < Math.round(topic.openingWords[0] * 0.6)} onClick={() => advance('rebuttal')} data-testid="debate-next">
              {t('debate.showOpposition')}
            </Button>
          )}
          {stepIndex >= 1 && (
            <>
              <div className="debate-opp">
                <span className="tiny muted">{t('debate.opposition')}</span>
                <En as="p">{topic.opposition[side]}</En>
              </div>
              {editor('rebuttal', rebuttal, setRebuttal, topic.rebuttalWords, 'debate.rebuttalHint')}
              {step === 'rebuttal' && (
                <Button variant="primary" iconEnd="forward" disabled={words(rebuttal) < Math.round(topic.rebuttalWords[0] * 0.6)} onClick={() => advance('closing')} data-testid="debate-next">
                  {t('debate.showClosing')}
                </Button>
              )}
            </>
          )}
          {stepIndex >= 2 && (
            <>
              <div className="debate-opp">
                <span className="tiny muted">{t('debate.oppClosing')}</span>
                <En as="p">{topic.closingOpp[side]}</En>
              </div>
              {editor('closing', closing, setClosing, topic.closingWords, 'debate.closingHint')}
              {step === 'closing' && (
                <Button variant="primary" icon="check" disabled={words(closing) < Math.round(topic.closingWords[0] * 0.6)} onClick={finish} data-testid="debate-finish">
                  {t('debate.check')}
                </Button>
              )}
            </>
          )}
        </Panel>
        <Panel className="stack">
          {step === 'review' ? (
            <>
              <div className="notice">
                <Icon name="info" />
                <p className="small">{t('debate.disclaimer')}</p>
              </div>
              <strong>{t('debate.checklist')}</strong>
              <ul className="plain-list findings" data-testid="debate-checklist">
                {checklist.map((c) => (
                  <li key={c.id} className={`finding finding--${c.met ? 'good' : 'tip'}`}>
                    <Icon name={c.met ? 'check' : 'info'} />
                    <span>{lang === 'he' ? <He>{c.he}</He> : c.en}</span>
                  </li>
                ))}
              </ul>
              <p className="small">{t('debate.checklistCount', { n: checklist.filter((c) => c.met).length, total: checklist.length })}</p>
              <details>
                <summary className="small">{t('debate.details')}</summary>
                <strong>{t('debate.opening')}</strong>
                <Report report={openingReport} />
                <strong>{t('debate.rebuttal')}</strong>
                <Report report={rebuttalReport} />
                <strong>{t('debate.closing')}</strong>
                <Report report={closingReport} />
              </details>
              <ModelOpening topic={topic} side={side} />
              <Button icon="refresh" onClick={() => setStep('opening')}>
                {t('debate.revise')}
              </Button>
            </>
          ) : (
            <>
              <strong>{t('debate.phrases')}</strong>
              <ul className="plain-list">
                {topic.phrases.map((p) => (
                  <li key={p}>
                    <button type="button" className="chip" onClick={() => void copyText(p.replace('…', '').trim(), { copied: t('common.copied'), failed: t('common.copyFailed', { text: p.replace('…', '').trim() }) })}>
                      <En>{p}</En>
                    </button>
                  </li>
                ))}
              </ul>
              <strong>{t('debate.vocabulary')}</strong>
              <dl className="debate-vocab">
                {topic.vocabulary.map((v) => (
                  <div key={v.en}>
                    <dt className="en" dir="ltr" lang="en">
                      {v.en}
                    </dt>
                    <dd className="small muted" dir="rtl" lang="he">
                      {v.he}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** Two players on one device argue opposite sides; each gets the same transparent checklist. */
const LOCAL_TURNS: { player: 0 | 1; step: 'opening' | 'rebuttal' | 'closing' }[] = [
  { player: 0, step: 'opening' },
  { player: 1, step: 'opening' },
  { player: 0, step: 'rebuttal' },
  { player: 1, step: 'rebuttal' },
  { player: 0, step: 'closing' },
  { player: 1, step: 'closing' },
];

function DebateLocal({ topic }: { topic: DebateTopic }) {
  const t = useT();
  const lang = useLang();
  const back = useNav((s) => s.back);
  const nickname = usePlayer((s) => s.nickname);
  const recordMatch = usePlayer((s) => s.recordMatch);
  const [guest, setGuest] = useState('');
  const [firstSide, setFirstSide] = useState<'for' | 'against'>('for');
  const [turn, setTurn] = useState(-1); // -1 = setup, 0..5 = writing turns, 6 = review
  const [ready, setReady] = useState(false);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const names: [string, string] = [nickname, guest.trim() || t('local.player', { n: 2 })];
  const sides: ['for' | 'against', 'for' | 'against'] = [firstSide, firstSide === 'for' ? 'against' : 'for'];
  const key = (p: number, step: string) => `${p}:${step}`;
  const targets = { opening: topic.openingWords, rebuttal: topic.rebuttalWords, closing: topic.closingWords } as const;
  const reports = (p: 0 | 1) => ({
    opening: checkWriting(texts[key(p, 'opening')] ?? '', { minWords: topic.openingWords[0], maxWords: topic.openingWords[1] }),
    rebuttal: checkWriting(texts[key(p, 'rebuttal')] ?? '', { minWords: topic.rebuttalWords[0], maxWords: topic.rebuttalWords[1], expectConcession: true }),
    closing: checkWriting(texts[key(p, 'closing')] ?? '', { minWords: topic.closingWords[0], maxWords: topic.closingWords[1], expectSummary: true }),
  });
  const sideLabel = (side: 'for' | 'against') => t(side === 'for' ? 'debate.for' : 'debate.against');

  if (turn === -1) {
    return (
      <div className="page">
        <div className="page__head">
          <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
          <h1 className="page__title">{t('mode.debate-arena')}</h1>
          <Chip tone="purple">{t('play.style.local')}</Chip>
        </div>
        <Panel gold className="stack">
          <En as="h2" className="debate-motion display">
            {topic.motion}
          </En>
          {lang === 'he' && <p className="small muted">{topic.motionHe}</p>}
          <p className="small">{t('local.debateIntro')}</p>
          <label className="field">
            <span className="field__label">{t('local.nameOf', { n: 2 })}</span>
            <input className="input" maxLength={16} value={guest} placeholder={t('local.player', { n: 2 })} onChange={(e) => setGuest(e.target.value)} />
          </label>
          <span className="field__label">{t('local.debateSide', { name: nickname, side: '' })}</span>
          <Segmented label={t('debate.side')} value={firstSide} onChange={setFirstSide} options={[{ value: 'for', label: t('debate.for') }, { value: 'against', label: t('debate.against') }]} />
          <p className="tiny muted">{t('local.ownerNote')}</p>
          <Button variant="primary" size="lg" icon="play" onClick={() => setTurn(0)} data-testid="debate-local-start">
            {t('common.start')}
          </Button>
        </Panel>
      </div>
    );
  }

  if (turn >= LOCAL_TURNS.length) {
    return (
      <div className="page">
        <div className="page__head">
          <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
          <h1 className="page__title">{t('mode.debate-arena')}</h1>
        </div>
        <div className="notice">
          <Icon name="info" />
          <p className="small">{t('debate.disclaimer')}</p>
        </div>
        <div className="grid-auto" data-testid="debate-local-review">
          {([0, 1] as const).map((p) => {
            const list = debateChecklist(reports(p));
            return (
              <Panel key={p} title={`${names[p]} · ${sideLabel(sides[p])}`}>
                <ul className="plain-list findings">
                  {list.map((c) => (
                    <li key={c.id} className={`finding finding--${c.met ? 'good' : 'tip'}`}>
                      <Icon name={c.met ? 'check' : 'info'} />
                      <span>{lang === 'he' ? <He>{c.he}</He> : c.en}</span>
                    </li>
                  ))}
                </ul>
                <p className="small">{t('debate.checklistCount', { n: list.filter((c) => c.met).length, total: list.length })}</p>
              </Panel>
            );
          })}
        </div>
        <ModelOpening topic={topic} side={sides[0]} />
        <Button variant="primary" onClick={back}>
          {t('result.lobby')}
        </Button>
      </div>
    );
  }

  const cur = LOCAL_TURNS[turn]!;
  const other = (cur.player === 0 ? 1 : 0) as 0 | 1;
  const text = texts[key(cur.player, cur.step)] ?? '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const [minW, maxW] = targets[cur.step];
  const opponentOpening = texts[key(other, 'opening')];
  const finishTurn = () => {
    const nextTurn = turn + 1;
    setReady(false);
    setTurn(nextTurn);
    sfx.play('page');
    if (nextTurn >= LOCAL_TURNS.length)
      recordMatch({ mode: 'debate-arena', online: false, queue: 'local', opponent: { nickname: names[1], isBot: false, characterId: 'kael' }, result: 'complete', correct: 0, incorrect: 0, accuracy: 0, bestCombo: 0, xp: 50, shards: 10 });
  };
  return (
    <div className="page">
      <div className="page__head">
        <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
        <h1 className="page__title">{t('mode.debate-arena')}</h1>
        <Chip tone="gold">
          <bdi dir="ltr">
            {turn + 1}/{LOCAL_TURNS.length}
          </bdi>
        </Chip>
      </div>
      <Dialog open={!ready} title={t('local.passTo', { name: names[cur.player] })} dismissible={false} onClose={() => {}}>
        <div className="stack">
          <p className="small muted">{t('local.passNote')}</p>
          <Button variant="primary" size="lg" icon="play" autoFocus onClick={() => setReady(true)} data-testid="local-ready">
            {t('local.ready', { name: names[cur.player] })}
          </Button>
        </div>
      </Dialog>
      {ready && (
        <Panel className="stack">
          <p className="local-turn">{t('local.debateSide', { name: names[cur.player], side: sideLabel(sides[cur.player]) })}</p>
          <En as="p" className="debate-motion display">
            {topic.motion}
          </En>
          <strong>{t(`debate.${cur.step}` as MessageKey)}</strong>
          {cur.step !== 'opening' && opponentOpening && (
            <div className="stack">
              <span className="tiny muted">{t('local.otherSide', { name: names[other] })}</span>
              <En as="p" className="q-context">
                {opponentOpening}
              </En>
            </div>
          )}
          <textarea
            className="input en debate-text"
            dir="ltr"
            rows={7}
            value={text}
            onChange={(e) => setTexts((x) => ({ ...x, [key(cur.player, cur.step)]: e.target.value }))}
            data-testid="debate-local-text"
          />
          <ProgressBar value={Math.min(1, words / minW)} tone={words >= minW && words <= maxW ? 'good' : 'gold'} label={t('debate.target', { min: minW, max: maxW })} />
          <span className="tiny muted">{t('debate.target', { min: minW, max: maxW })}</span>
          <Button variant="primary" iconEnd="forward" disabled={words < 5} onClick={finishTurn} data-testid="debate-local-next">
            {turn + 1 >= LOCAL_TURNS.length ? t('debate.finish') : t('common.continue')}
          </Button>
        </Panel>
      )}
    </div>
  );
}

export function DebateScreen({ topicId, local }: { topicId?: string; local?: boolean }) {
  const t = useT();
  const lang = useLang();
  const back = useNav((s) => s.back);
  const go = useNav((s) => s.go);
  const history = usePlayer((s) => s.debates);
  const topic = DEBATE_TOPICS.find((x) => x.id === topicId);
  if (topic) return local ? <DebateLocal topic={topic} /> : <Workspace topic={topic} />;
  const best = (id: string) => history.filter((h) => h.topicId === id).reduce<{ met: number; total: number } | null>((b, h) => (!b || h.met > b.met ? { met: h.met, total: h.total } : b), null);
  return (
    <div className="page">
      <div className="page__head">
        <Button variant="ghost" icon="back" aria-label={t('common.back')} onClick={back} />
        <h1 className="page__title">{t('mode.debate-arena')}</h1>
        <Chip tone="purple">{local ? t('play.style.local') : t('debate.practice')}</Chip>
      </div>
      <p className="small muted">{local ? t('local.debateIntro') : t('debate.intro')}</p>
      <div className="grid-auto">
        {DEBATE_TOPICS.map((d) => {
          const b = best(d.id);
          return (
            <button key={d.id} type="button" className="tile" onClick={() => go({ id: 'debate', topicId: d.id, ...(local ? { local: true } : {}) })} data-testid={`debate-topic-${d.id}`}>
              <TileArt icon={SCENE_ICON[d.id] ?? 'chat'} tone="purple" />
              <span className="row">
                <Chip tone="purple">{d.level}</Chip>
                {b && (
                  <Chip tone="good" icon="check">
                    {b.met}/{b.total}
                  </Chip>
                )}
              </span>
              <En className="tile__title debate-tile">{d.motion}</En>
              {lang === 'he' && <span className="tile__sub">{d.motionHe}</span>}
            </button>
          );
        })}
      </div>
      <p className="tiny muted">{t('debate.pvpNote')}</p>
    </div>
  );
}
