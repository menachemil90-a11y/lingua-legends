import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunningServer } from '../src/app';
import { guestToken, testServer, TestClient } from './helpers';
import { ESCAPE_ROOM_FOR_BRACKET, escapeRoomById, escapeRoomForBracket } from '@lingua/content';
import type { EscapeAnswer } from '@lingua/shared';

let server: RunningServer;
const clients: TestClient[] = [];

async function client(name: string): Promise<TestClient> {
  const c = await new TestClient(server.port, await guestToken(server.port, name)).connect();
  clients.push(c);
  return c;
}

/** Puts two clients into a live private Word Battle match. */
async function privateMatch(a: TestClient, b: TestClient, mode: 'word-battle' | 'grammar-race' | 'sentence-master' = 'word-battle') {
  a.send({ type: 'ROOM_CREATE', mode, bracket: 'core' });
  const room = await a.waitFor('ROOM_STATE', (m) => m.members.length === 1);
  b.send({ type: 'ROOM_JOIN', code: room.code });
  const foundA = await a.waitFor('MATCH_FOUND');
  const foundB = await b.waitFor('MATCH_FOUND');
  expect(foundA.matchId).toBe(foundB.matchId);
  a.send({ type: 'READY', matchId: foundA.matchId });
  b.send({ type: 'READY', matchId: foundA.matchId });
  await a.waitFor('MATCH_START');
  await b.waitFor('MATCH_START');
  return foundA.matchId;
}

function correctAndWrong(matchId: string, roundId: string) {
  const rq = server.matches.peekRound(matchId, roundId)!;
  const right = rq.key.correctOptionIds![0]!;
  const wrong = rq.question.options!.find((o) => o.id !== right)!.id;
  return { right, wrong };
}

beforeAll(async () => {
  server = await testServer();
});

afterAll(async () => {
  for (const c of clients) await c.close();
  await server.close();
});

describe('authentication', () => {
  it('issues guest tokens and rejects invalid ones', async () => {
    const a = await client('Alice');
    expect(a.playerId).toMatch(/^g_/);
    expect(a.friendCode).toMatch(/^[A-Z0-9]{8}$/);
    const bad = new TestClient(server.port, 'not-a-real-token-xxxxxxxxxxxx');
    await expect(bad.connect()).rejects.toThrow();
    await bad.close();
  });

  it('rejects disallowed origins and requires HELLO before any action', async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/health`, { headers: { origin: 'https://evil.example' } });
    expect(res.status).toBe(403);
    const { default: WebSocket } = await import('ws');
    const ws = new WebSocket(`ws://127.0.0.1:${server.port}/ws`, { headers: { origin: 'http://localhost:5173' } });
    const msg = await new Promise<string>((resolve) => {
      ws.on('open', () => ws.send(JSON.stringify({ type: 'QUEUE_LEAVE', msgId: 'abcdefgh1234' })));
      ws.on('message', (raw) => resolve(raw.toString()));
    });
    expect(JSON.parse(msg)).toMatchObject({ type: 'ERROR', code: 'UNAUTHENTICATED' });
    ws.close();
  });
});

describe('private room Word Battle', () => {
  it('runs an authoritative round: hidden answers, server damage, duplicate/replay/unauthorized protection', async () => {
    const a = await client('Ari');
    const b = await client('Bea');
    const intruder = await client('Ivan');
    const matchId = await privateMatch(a, b);
    const round = await a.waitFor('ROUND_START', () => true, 9000);
    await b.waitFor('ROUND_START');
    const raw = JSON.stringify(round);
    expect(raw).not.toContain('acceptedAnswers');
    expect(raw).not.toContain('explanation');

    const { right, wrong } = correctAndWrong(matchId, round.roundId);
    // Intruder cannot act in someone else's match.
    intruder.send({ type: 'ANSWER_SUBMIT', matchId, roundId: round.roundId, answer: { kind: 'option', optionId: right } });
    expect((await intruder.waitFor('ERROR')).code).toBe('NOT_IN_MATCH');

    // Clients cannot set damage: extra fields are stripped by the schema.
    a.sendRaw({ type: 'ANSWER_SUBMIT', msgId: 'replay-test-0001', matchId, roundId: round.roundId, answer: { kind: 'option', optionId: right }, damage: 999 });
    // Replay of the same msgId is rejected.
    a.sendRaw({ type: 'ANSWER_SUBMIT', msgId: 'replay-test-0001', matchId, roundId: round.roundId, answer: { kind: 'option', optionId: right } });
    expect((await a.waitFor('ERROR')).code).toBe('DUPLICATE');
    // A second answer with a fresh msgId is also rejected (one answer per round).
    a.send({ type: 'ANSWER_SUBMIT', matchId, roundId: round.roundId, answer: { kind: 'option', optionId: wrong } });
    expect((await a.waitFor('ERROR', (e) => e.code === 'DUPLICATE')).code).toBe('DUPLICATE');

    b.send({ type: 'ANSWER_SUBMIT', matchId, roundId: round.roundId, answer: { kind: 'option', optionId: wrong } });
    const resultB = await b.waitFor('ANSWER_RESULT');
    expect(resultB.results.find((r) => r.playerId === b.playerId)!.correct).toBe(false);
    expect(resultB.results.find((r) => r.playerId === a.playerId)!.correct).toBe(true);
    // B only sees their own answer text, never A's.
    expect(resultB.results.find((r) => r.playerId === a.playerId)!.answerText).toBeUndefined();
    const state = await b.waitFor('PLAYER_STATE', (m) => m.state.mode === 'word-battle' && m.state.players.some((p) => p.hp < 100));
    if (state.state.mode !== 'word-battle') throw new Error('mode');
    const hpB = state.state.players.find((p) => p.playerId === b.playerId)!.hp;
    expect(hpB).toBeLessThan(100);
    expect(hpB).toBeGreaterThanOrEqual(86); // base 10 + at most 4 speed bonus

    // Forfeit ends the match for both players.
    b.send({ type: 'MATCH_LEAVE', matchId });
    const endA = await a.waitFor('MATCH_END');
    expect(endA.reason).toBe('forfeit');
    expect(endA.winnerId).toBe(a.playerId);
    expect(endA.ranked).toBe(false);
    expect(endA.ratingChange).toBeNull();
  }, 30_000);

  it('lets a disconnected player reconnect and resume', async () => {
    const a = await client('Rex');
    const b = await client('Sam');
    const matchId = await privateMatch(a, b);
    await a.waitFor('ROUND_START', () => true, 9000);
    await b.close();
    const st = await a.waitFor('PLAYER_STATE', (m) => m.state.mode === 'word-battle' && m.state.players.some((p) => !p.connected));
    expect(st).toBeTruthy();
    const b2 = await new TestClient(server.port, b.token).connect();
    clients.push(b2);
    expect(b2.playerId).toBe(b.playerId);
    const found = await b2.waitFor('MATCH_FOUND');
    expect(found.matchId).toBe(matchId);
    await b2.waitFor('MATCH_START');
    await b2.waitFor('PLAYER_STATE');
    await a.waitFor('PLAYER_STATE', (m) => m.state.mode === 'word-battle' && m.state.players.every((p) => p.connected));
    b2.send({ type: 'MATCH_LEAVE', matchId });
    await a.waitFor('MATCH_END');
  }, 30_000);

  it('closes the room once full and supports rematch requests', async () => {
    const a = await client('Una');
    const b = await client('Vic');
    const c = await client('Wes');
    a.send({ type: 'ROOM_CREATE', mode: 'sentence-master', bracket: 'foundation' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    b.send({ type: 'ROOM_JOIN', code: room.code });
    const found = await a.waitFor('MATCH_FOUND');
    await b.waitFor('MATCH_FOUND');
    c.send({ type: 'ROOM_JOIN', code: room.code });
    // The room started as soon as it was full; a late friend is told it is full, not that it never existed.
    expect((await c.waitFor('ERROR')).code).toBe('ROOM_FULL');
    a.send({ type: 'READY', matchId: found.matchId });
    b.send({ type: 'READY', matchId: found.matchId });
    await a.waitFor('ROUND_START', () => true, 9000);
    a.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    await b.waitFor('MATCH_END');
    a.send({ type: 'REMATCH_REQUEST', matchId: found.matchId });
    b.send({ type: 'REMATCH_REQUEST', matchId: found.matchId });
    const re = await a.waitFor('REMATCH_STATE', (m) => !!m.newMatchId);
    const found2 = await b.waitFor('MATCH_FOUND', (m) => m.matchId === re.newMatchId);
    expect(found2.queue).toBe('private');
  }, 30_000);
});

describe('Grammar Race rooms', () => {
  it('lets the host start a 3-racer race; only the host may start', async () => {
    const a = await client('Hana');
    const b = await client('Ido');
    const c = await client('Jon');
    a.send({ type: 'ROOM_CREATE', mode: 'grammar-race', bracket: 'core' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    expect(room.capacity).toBe(4);
    b.send({ type: 'ROOM_JOIN', code: room.code });
    c.send({ type: 'ROOM_JOIN', code: room.code });
    await a.waitFor('ROOM_STATE', (m) => m.members.length === 3);
    b.send({ type: 'ROOM_START' });
    expect((await b.waitFor('ERROR', (e) => e.code === 'FORBIDDEN')).code).toBe('FORBIDDEN');
    a.send({ type: 'ROOM_START' });
    const found = await c.waitFor('MATCH_FOUND');
    expect(found.players).toHaveLength(3);
    for (const p of [a, b, c]) p.send({ type: 'READY', matchId: found.matchId });
    const start = await b.waitFor('MATCH_START');
    expect(start.players).toHaveLength(3);
    const q = await c.waitFor('ROUND_START', () => true, 9000);
    expect(q.question.options!.length).toBeGreaterThanOrEqual(2);
    for (const p of [a, b]) p.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    const end = await c.waitFor('MATCH_END', () => true, 9000);
    expect(end.winnerId).toBe(c.playerId);
  }, 30_000);
});

describe('full rooms', () => {
  it('starts a co-op room automatically with 4 players and tells a fifth friend it is full', async () => {
    const [a, b, c, d, e] = await Promise.all(['Ana', 'Ben', 'Cai', 'Dov', 'Eli'].map((n) => client(n)));
    a!.send({ type: 'ROOM_CREATE', mode: 'escape-room', bracket: 'foundation' });
    const room = await a!.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    for (const p of [b!, c!]) p.send({ type: 'ROOM_JOIN', code: room.code });
    await a!.waitFor('ROOM_STATE', (m) => m.members.length === 3);
    d!.send({ type: 'ROOM_JOIN', code: room.code });
    const found = await d!.waitFor('MATCH_FOUND');
    expect(found.players).toHaveLength(4);
    e!.send({ type: 'ROOM_JOIN', code: room.code });
    expect((await e!.waitFor('ERROR', (x) => x.code === 'ROOM_FULL')).code).toBe('ROOM_FULL');
    for (const p of [a!, b!, c!, d!]) p.send({ type: 'READY', matchId: found.matchId });
    const start = await c!.waitFor('MATCH_START');
    expect(start.players).toHaveLength(4);
    expect(start.players.every((p) => !p.isBot)).toBe(true);
  }, 30_000);
});

describe('English Conquest rooms', () => {
  it('runs a 3-player conquest on the server: private questions, validated actions, leavers', async () => {
    const a = await client('Lia');
    const b = await client('Max');
    const c = await client('Noa');
    // Conquest is private-room only: the queue rejects it at validation.
    a.sendRaw({ type: 'QUEUE_JOIN', msgId: a.id(), mode: 'english-conquest', queue: 'casual', bracket: 'core' });
    expect((await a.waitFor('ERROR', (e) => e.code === 'BAD_MESSAGE')).code).toBe('BAD_MESSAGE');
    a.send({ type: 'ROOM_CREATE', mode: 'english-conquest', bracket: 'core' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    expect(room.capacity).toBe(4);
    b.send({ type: 'ROOM_JOIN', code: room.code });
    c.send({ type: 'ROOM_JOIN', code: room.code });
    await a.waitFor('ROOM_STATE', (m) => m.members.length === 3);
    a.send({ type: 'ROOM_START' });
    const found = await a.waitFor('MATCH_FOUND');
    expect(found.mode).toBe('english-conquest');
    for (const p of [a, b, c]) p.send({ type: 'READY', matchId: found.matchId });
    const st0 = await b.waitFor('PLAYER_STATE', (m) => m.state.mode === 'english-conquest');
    if (st0.state.mode !== 'english-conquest') throw new Error('mode');
    const first = st0.state.state.players[0]!.id;
    const active = [a, b, c].find((x) => x.playerId === first)!;
    const others = [a, b, c].filter((x) => x !== active) as [TestClient, TestClient];
    const q = await active.waitFor('ROUND_START', () => true, 9000);
    // Only the active player receives the question, and never the key.
    expect(JSON.stringify(q)).not.toContain('acceptedAnswers');
    await new Promise((r) => setTimeout(r, 200));
    for (const o of others) expect(o.messages.some((m) => m.type === 'ROUND_START')).toBe(false);
    // Another player cannot answer or act for the active player.
    others[0].send({ type: 'ANSWER_SUBMIT', matchId: found.matchId, roundId: q.roundId, answer: { kind: 'option', optionId: q.question.options![0]!.id } });
    expect((await others[0].waitFor('ERROR', (e) => e.code === 'FORBIDDEN')).code).toBe('FORBIDDEN');
    const key = server.matches.peekRound(found.matchId, q.roundId)!.key.correctOptionIds![0]!;
    active.send({ type: 'ANSWER_SUBMIT', matchId: found.matchId, roundId: q.roundId, answer: { kind: 'option', optionId: key } });
    const res = await active.waitFor('ANSWER_RESULT');
    expect(res.results[0]).toMatchObject({ playerId: active.playerId, correct: true });
    const afterAnswer = await others[1].waitFor('PLAYER_STATE', (m) => m.state.mode === 'english-conquest' && m.state.state.phase === 'actions');
    if (afterAnswer.state.mode !== 'english-conquest') throw new Error('mode');
    const capital = afterAnswer.state.state.players.find((p) => p.id === active.playerId)!.capital;
    // A forged, illegal action (recruiting on someone else's island) is rejected by the server rules.
    const foreign = afterAnswer.state.state.players.find((p) => p.id !== active.playerId)!.capital;
    active.send({ type: 'CONQUEST_ACTION', matchId: found.matchId, action: { type: 'recruit', at: foreign } });
    expect((await active.waitFor('ERROR', (e) => e.code === 'INVALID_STATE')).code).toBe('INVALID_STATE');
    active.send({ type: 'CONQUEST_ACTION', matchId: found.matchId, action: { type: 'recruit', at: capital } });
    await others[0].waitFor('PLAYER_STATE', (m) => m.state.mode === 'english-conquest' && m.state.state.territories[capital]!.troops === 4);
    active.send({ type: 'CONQUEST_ACTION', matchId: found.matchId, action: { type: 'end' } });
    const nextQ = await others[0].waitFor('ROUND_START', () => true, 9000);
    expect(nextQ.roundId).not.toBe(q.roundId);
    // One player leaves: the conquest continues for the other two; then a second leaves and the last one wins.
    active.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    const st = await others[1].waitFor('PLAYER_STATE', (m) => m.state.mode === 'english-conquest' && m.state.state.players.some((p) => p.id === active.playerId && !p.alive));
    if (st.state.mode !== 'english-conquest') throw new Error('mode');
    expect(Object.values(st.state.state.territories).some((t) => t.owner === active.playerId)).toBe(false);
    others[0].send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    const end = await others[1].waitFor('MATCH_END', () => true, 9000);
    expect(end.winnerId).toBe(others[1].playerId);
    expect(end.ranked).toBe(false);
    expect(end.outcomes.filter((o) => o.result === 'loss')).toHaveLength(2);
    const endLeaver = await active.waitFor('MATCH_END', () => true, 9000).catch(() => null);
    // The first leaver was released from the match and earns no shards if they still get the result.
    if (endLeaver) expect(endLeaver.shardsEarned).toBe(0);
  }, 40_000);
});

describe('co-op Escape Room', () => {
  it('two players share one server-checked room and escape together', async () => {
    const a = await client('Ori');
    const b = await client('Gal');
    a.send({ type: 'ROOM_CREATE', mode: 'escape-room', bracket: 'foundation' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    expect(room.capacity).toBe(4);
    b.send({ type: 'ROOM_JOIN', code: room.code });
    await a.waitFor('ROOM_STATE', (m) => m.members.length === 2);
    a.send({ type: 'ROOM_START' });
    const found = await a.waitFor('MATCH_FOUND');
    for (const p of [a, b]) p.send({ type: 'READY', matchId: found.matchId });
    await b.waitFor('MATCH_START');
    const er = escapeRoomForBracket('foundation');
    // Wait until the room is open (after the countdown).
    await new Promise((r) => setTimeout(r, 3300));
    const [p1, p2, ...rest] = er.puzzles;
    const answerFor = (p: (typeof er.puzzles)[number]): EscapeAnswer =>
      p.kind === 'choice' ? { kind: 'choice', index: p.answer } : p.kind === 'text' ? { kind: 'text', text: p.accepted[0]! } : { kind: 'order', order: p.steps };
    // A wrong answer is checked on the server and shared with the teammate.
    const wrong: EscapeAnswer = p1!.kind === 'choice' ? { kind: 'choice', index: (p1!.answer + 1) % p1!.options.length } : { kind: 'text', text: 'definitely wrong' };
    a.send({ type: 'ESCAPE_ACTION', matchId: found.matchId, action: { type: 'answer', puzzleId: p1!.id, answer: wrong } });
    const tried = await b.waitFor('PLAYER_STATE', (m) => m.state.mode === 'escape-room' && m.state.last?.by === a.playerId);
    if (tried.state.mode !== 'escape-room') throw new Error('mode');
    expect(tried.state.last!.correct).toBe(false);
    // Unknown locks are rejected.
    b.send({ type: 'ESCAPE_ACTION', matchId: found.matchId, action: { type: 'hint', puzzleId: 'not-a-lock' } });
    expect((await b.waitFor('ERROR', (e) => e.code === 'BAD_MESSAGE')).code).toBe('BAD_MESSAGE');
    b.send({ type: 'ESCAPE_ACTION', matchId: found.matchId, action: { type: 'answer', puzzleId: p1!.id, answer: answerFor(p1!) } });
    await a.waitFor('PLAYER_STATE', (m) => m.state.mode === 'escape-room' && m.state.solved.some((x) => x.puzzleId === p1!.id && x.by === b.playerId));
    for (const p of [p2!, ...rest]) a.send({ type: 'ESCAPE_ACTION', matchId: found.matchId, action: { type: 'answer', puzzleId: p.id, answer: answerFor(p) } });
    const end = await b.waitFor('MATCH_END', () => true, 9000);
    expect(end.mode).toBe('escape-room');
    expect(end.ranked).toBe(false);
    expect(end.outcomes.every((o) => o.result === 'win')).toBe(true);
    expect(end.shardsEarned).toBeGreaterThan(0);
  }, 30_000);

  it('plays the room the host picked; unknown or misplaced room ids are ignored', async () => {
    const a = await client('Noa');
    const b = await client('Tal');
    // A made-up room id, and a room id on a non-escape mode, never reach a match.
    a.send({ type: 'ROOM_CREATE', mode: 'escape-room', bracket: 'core', escapeRoomId: 'escape-not-real' });
    expect((await a.waitFor('ROOM_STATE', (m) => m.members.length === 1)).escapeRoomId).toBeUndefined();
    a.send({ type: 'ROOM_CREATE', mode: 'word-battle', bracket: 'core', escapeRoomId: 'escape-observatory' });
    expect((await a.waitFor('ROOM_STATE', (m) => m.mode === 'word-battle')).escapeRoomId).toBeUndefined();
    // The observatory is not any bracket's default room, so solving one of its locks proves it was chosen.
    a.send({ type: 'ROOM_CREATE', mode: 'escape-room', bracket: 'core', escapeRoomId: 'escape-observatory' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.mode === 'escape-room' && m.escapeRoomId === 'escape-observatory');
    b.send({ type: 'ROOM_JOIN', code: room.code });
    expect((await b.waitFor('ROOM_STATE', (m) => m.members.length === 2)).escapeRoomId).toBe('escape-observatory');
    a.send({ type: 'ROOM_START' });
    const found = await a.waitFor('MATCH_FOUND');
    for (const p of [a, b]) p.send({ type: 'READY', matchId: found.matchId });
    await b.waitFor('MATCH_START');
    await new Promise((r) => setTimeout(r, 3300));
    const obs = escapeRoomById('escape-observatory')!;
    expect(Object.values(ESCAPE_ROOM_FOR_BRACKET)).not.toContain(obs.id);
    const p1 = obs.puzzles[0]!;
    const answer: EscapeAnswer = p1.kind === 'choice' ? { kind: 'choice', index: p1.answer } : p1.kind === 'text' ? { kind: 'text', text: p1.accepted[0]! } : { kind: 'order', order: p1.steps };
    a.send({ type: 'ESCAPE_ACTION', matchId: found.matchId, action: { type: 'answer', puzzleId: p1.id, answer } });
    await b.waitFor('PLAYER_STATE', (m) => m.state.mode === 'escape-room' && m.state.solved.some((x) => x.puzzleId === p1.id));
  }, 30_000);
});

describe('Word Battle tactics online', () => {
  it('applies the tactics chosen in the ready check on the server and shows them to both players', async () => {
    const a = await client('Eden');
    const b = await client('Yoav');
    a.send({ type: 'ROOM_CREATE', mode: 'word-battle', bracket: 'core' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    b.send({ type: 'ROOM_JOIN', code: room.code });
    const found = await a.waitFor('MATCH_FOUND');
    await b.waitFor('MATCH_FOUND');
    // An unknown tactic is rejected by validation.
    b.sendRaw({ type: 'READY', msgId: b.id(), matchId: found.matchId, tactic: 'berserker' });
    expect((await b.waitFor('ERROR', (e) => e.code === 'BAD_MESSAGE')).code).toBe('BAD_MESSAGE');
    a.send({ type: 'READY', matchId: found.matchId, tactic: 'scholar' });
    b.send({ type: 'READY', matchId: found.matchId, tactic: 'guardian' });
    const st = await b.waitFor('PLAYER_STATE', (m) => m.state.mode === 'word-battle');
    if (st.state.mode !== 'word-battle') throw new Error('mode');
    expect(st.state.players.find((p) => p.playerId === a.playerId)).toMatchObject({ tactic: 'scholar', maxHp: 90 });
    expect(st.state.players.find((p) => p.playerId === b.playerId)).toMatchObject({ tactic: 'guardian', shield: true });
    a.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    await b.waitFor('MATCH_END', () => true, 9000);
  }, 30_000);
});

describe('friends tournaments', () => {
  it('runs a 3-player bracket with a bye, walkovers and a champion with server rewards', async () => {
    const a = await client('Tal');
    const b = await client('Roni');
    const c = await client('Shir');
    a.send({ type: 'TOURNAMENT_CREATE', mode: 'word-battle', bracket: 'core' });
    const open = await a.waitFor('TOURNAMENT_STATE', (m) => m.status === 'open');
    b.send({ type: 'TOURNAMENT_JOIN', code: open.code });
    await a.waitFor('TOURNAMENT_STATE', (m) => m.players.length === 2);
    // Too few players and non-host starts are refused.
    a.send({ type: 'TOURNAMENT_START' });
    expect((await a.waitFor('ERROR', (e) => e.code === 'INVALID_STATE')).code).toBe('INVALID_STATE');
    c.send({ type: 'TOURNAMENT_JOIN', code: open.code });
    await a.waitFor('TOURNAMENT_STATE', (m) => m.players.length === 3);
    b.send({ type: 'TOURNAMENT_START' });
    expect((await b.waitFor('ERROR', (e) => e.code === 'FORBIDDEN')).code).toBe('FORBIDDEN');
    // Members cannot wander off into queues while the tournament is active.
    c.send({ type: 'QUEUE_JOIN', mode: 'word-battle', queue: 'casual', bracket: 'core' });
    expect((await c.waitFor('ERROR', (e) => e.code === 'INVALID_STATE')).code).toBe('INVALID_STATE');
    a.send({ type: 'TOURNAMENT_START' });
    const running = await a.waitFor('TOURNAMENT_STATE', (m) => m.status === 'running');
    expect(running.rounds[0]!.filter((m) => m.status === 'bye')).toHaveLength(1);
    const byClient = (id: string | null) => [a, b, c].find((x) => x.playerId === id)!;
    // Semi-final: the two non-bye players meet; one leaves the match → the other advances.
    const semi = running.rounds[0]!.find((m) => m.status === 'pending')!;
    const p1 = byClient(semi.a);
    const p2 = byClient(semi.b);
    const found = await p1.waitFor('MATCH_FOUND', () => true, 9000);
    for (const p of [p1, p2]) p.send({ type: 'READY', matchId: found.matchId });
    await p1.waitFor('MATCH_START', () => true, 9000);
    p2.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    await p1.waitFor('MATCH_END', () => true, 9000);
    const afterSemi = await a.waitFor('TOURNAMENT_STATE', (m) => m.rounds[1]![0]!.a !== null && m.rounds[1]![0]!.b !== null);
    expect([afterSemi.rounds[1]![0]!.a, afterSemi.rounds[1]![0]!.b]).toContain(p1.playerId);
    // Final: the bye seed against the semi-final winner; the bye seed misses nothing, the other leaves the tournament.
    const finalA = byClient(afterSemi.rounds[1]![0]!.a);
    const finalB = byClient(afterSemi.rounds[1]![0]!.b);
    const fin = await finalA.waitFor('MATCH_FOUND', (m) => m.matchId !== found.matchId, 9000);
    finalA.send({ type: 'READY', matchId: fin.matchId });
    finalB.send({ type: 'READY', matchId: fin.matchId });
    await finalA.waitFor('MATCH_START', (m) => m.matchId === fin.matchId, 9000);
    finalB.send({ type: 'TOURNAMENT_LEAVE' });
    const done = await finalA.waitFor('TOURNAMENT_STATE', (m) => m.status === 'finished', 9000);
    expect(done.championId).toBe(finalA.playerId);
    await new Promise((r) => setTimeout(r, 300));
    const wallet = (await (await fetch(`http://127.0.0.1:${server.port}/api/me/wallet`, { headers: { authorization: `Bearer ${finalA.token}` } })).json()) as { shards: number; achievements: string[] };
    expect(wallet.achievements).toContain('tournament-champion');
    expect(wallet.shards).toBeGreaterThanOrEqual(30);
  }, 45_000);
});

describe('ranked matchmaking', () => {
  it('matches two real players, updates MMR server-side and shows them on the leaderboard', async () => {
    const a = await client('Rina');
    const b = await client('Tom');
    a.send({ type: 'QUEUE_JOIN', mode: 'word-battle', queue: 'ranked', bracket: 'advanced' });
    b.send({ type: 'QUEUE_JOIN', mode: 'word-battle', queue: 'ranked', bracket: 'advanced' });
    const found = await a.waitFor('MATCH_FOUND', () => true, 6000);
    expect(found.queue).toBe('ranked');
    expect(found.players.every((p) => !p.isBot)).toBe(true);
    a.send({ type: 'READY', matchId: found.matchId });
    b.send({ type: 'READY', matchId: found.matchId });
    const round = await a.waitFor('ROUND_START', () => true, 9000);
    // Ranked questions come from the server-only pool.
    const rq = server.matches.peekRound(found.matchId, round.roundId)!;
    expect(rq.item.id.startsWith('rk-')).toBe(true);
    b.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    const end = await a.waitFor('MATCH_END');
    expect(end.ranked).toBe(true);
    expect(end.ratingChange!.delta).toBe(32);
    expect(end.ratingChange!.placement).toEqual({ played: 1, total: 5 });
    const endB = await b.waitFor('MATCH_END');
    expect(endB.ratingChange!.delta).toBe(-32);
    const lb = (await (await fetch(`http://127.0.0.1:${server.port}/api/leaderboard?mode=word-battle&bracket=advanced`)).json()) as { rows: { playerId: string; rating: number }[] };
    expect(lb.rows[0]).toMatchObject({ playerId: a.playerId, rating: 1032 });
    const mine = (await (await fetch(`http://127.0.0.1:${server.port}/api/me/ratings`, { headers: { authorization: `Bearer ${a.token}` } })).json()) as { ratings: { rating: number }[] };
    expect(mine.ratings[0]!.rating).toBe(1032);
    // Rewards are computed and stored by the server; the forfeiting player gets no shards.
    expect(end.xpEarned).toBeGreaterThan(0);
    expect(end.shardsEarned).toBeGreaterThan(0);
    expect(end.achievements).toContain('first-victory');
    expect(endB.shardsEarned).toBe(0);
    const wallet = (await (await fetch(`http://127.0.0.1:${server.port}/api/me/wallet`, { headers: { authorization: `Bearer ${a.token}` } })).json()) as { xp: number; shards: number; achievements: string[] };
    expect(wallet).toMatchObject({ xp: end.xpEarned, shards: end.shardsEarned });
    expect(wallet.achievements).toContain('first-victory');
  }, 30_000);

  it('cancels a match when a player never readies up', async () => {
    const a = await client('Ola');
    const b = await client('Pia');
    a.send({ type: 'QUEUE_JOIN', mode: 'grammar-race', queue: 'casual', bracket: 'foundation' });
    b.send({ type: 'QUEUE_JOIN', mode: 'grammar-race', queue: 'casual', bracket: 'foundation' });
    const found = await a.waitFor('MATCH_FOUND', () => true, 6000);
    a.send({ type: 'READY', matchId: found.matchId });
    const cancelled = await a.waitFor('MATCH_CANCELLED', () => true, 8000);
    expect(cancelled.reason).toBe('ready-timeout');
  }, 30_000);
});

describe('friends and safety', () => {
  it('handles friend requests, challenges and blocking', async () => {
    const a = await client('Lia');
    const b = await client('Max');
    b.send({ type: 'FRIEND_REQUEST', friendCode: a.friendCode });
    const st = await a.waitFor('FRIENDS_STATE', (m) => m.incoming.length === 1);
    a.send({ type: 'FRIEND_RESPOND', requestId: st.incoming[0]!.requestId, accept: true });
    await b.waitFor('FRIENDS_STATE', (m) => m.friends.some((f) => f.playerId === a.playerId && f.online));
    b.send({ type: 'FRIEND_CHALLENGE', playerId: a.playerId, mode: 'grammar-race', bracket: 'core' });
    const invite = await a.waitFor('INVITE');
    expect(invite.from.playerId).toBe(b.playerId);
    a.send({ type: 'INVITE_RESPOND', inviteId: invite.inviteId, accept: true });
    const found = await b.waitFor('MATCH_FOUND');
    expect(found.mode).toBe('grammar-race');
    a.send({ type: 'MATCH_LEAVE', matchId: found.matchId });

    // Blocking removes the friendship and prevents joining the blocker's rooms.
    a.send({ type: 'BLOCK', playerId: b.playerId });
    await a.waitFor('FRIENDS_STATE', (m) => m.blocked.some((x) => x.playerId === b.playerId) && m.friends.length === 0);
    a.send({ type: 'ROOM_CREATE', mode: 'word-battle', bracket: 'core' });
    const room = await a.waitFor('ROOM_STATE', (m) => m.status === 'open');
    b.send({ type: 'ROOM_JOIN', code: room.code });
    expect((await b.waitFor('ERROR', (e) => e.code === 'ROOM_NOT_FOUND')).code).toBe('ROOM_NOT_FOUND');
    // Reports are accepted silently.
    b.send({ type: 'REPORT', playerId: a.playerId, reason: 'other', details: 'test' });
  }, 30_000);

  it('rate-limits message floods and rejects malformed messages', async () => {
    const a = await client('Zed');
    a.sendRaw({ type: 'HACK', msgId: 'abcdefgh99' });
    expect((await a.waitFor('ERROR')).code).toBe('BAD_MESSAGE');
    for (let i = 0; i < 80; i++) a.send({ type: 'PING', clientTime: Date.now() });
    expect((await a.waitFor('ERROR', (e) => e.code === 'RATE_LIMITED')).code).toBe('RATE_LIMITED');
  }, 15_000);
});
