/**
 * Website ↔ Android app in the same room. The two clients differ only in their Origin header — the
 * website sends its own origin, the Capacitor app always sends https://localhost — so this proves the
 * server lets both into one authoritative match (private room, reconnect, rematch, casual queue) while
 * still refusing every origin it was not configured for.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RunningServer } from '../src/app';
import { guestToken, testServer, TestClient } from './helpers';

const WEB = 'https://lingua-legends.pages.dev';
const APP = 'https://localhost';

let server: RunningServer;
const clients: TestClient[] = [];

async function client(name: string, origin: string): Promise<TestClient> {
  const c = await new TestClient(server.port, await guestToken(server.port, name), origin).connect();
  clients.push(c);
  return c;
}

beforeAll(async () => {
  server = await testServer({ ALLOWED_ORIGINS: `${WEB},${APP}` });
});

afterAll(async () => {
  for (const c of clients) await c.close();
  await server.close();
});

describe('origins', () => {
  it('answers CORS for the website and the app, and refuses everything else', async () => {
    for (const origin of [WEB, APP]) {
      const res = await fetch(`http://127.0.0.1:${server.port}/health`, { headers: { origin } });
      expect(res.status).toBe(200);
      expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    }
    const pre = await fetch(`http://127.0.0.1:${server.port}/api/auth/guest`, { method: 'OPTIONS', headers: { origin: APP, 'access-control-request-method': 'POST' } });
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe(APP);
    for (const origin of ['https://evil.example', 'http://localhost', 'capacitor://localhost', 'https://lingua-legends.pages.dev.evil.example']) {
      const res = await fetch(`http://127.0.0.1:${server.port}/health`, { headers: { origin } });
      expect(res.status, origin).toBe(403);
      await expect(new TestClient(server.port, 'x'.repeat(40), origin).connect(), origin).rejects.toThrow();
    }
  });
});

describe('website and app together', () => {
  it('plays a private room created on the website and joined from the app, with reconnect and rematch', async () => {
    const web = await client('Webby', WEB);
    const app = await client('Droid', APP);
    web.send({ type: 'ROOM_CREATE', mode: 'word-battle', bracket: 'core' });
    const room = await web.waitFor('ROOM_STATE', (m) => m.members.length === 1);
    app.send({ type: 'ROOM_JOIN', code: room.code });
    const found = await web.waitFor('MATCH_FOUND');
    expect((await app.waitFor('MATCH_FOUND')).matchId).toBe(found.matchId);
    expect(found.players.every((p) => !p.isBot)).toBe(true);
    web.send({ type: 'READY', matchId: found.matchId });
    app.send({ type: 'READY', matchId: found.matchId });
    const round = await app.waitFor('ROUND_START', () => true, 9000);
    await web.waitFor('ROUND_START');
    expect(JSON.stringify(round)).not.toContain('correctOptionIds');

    // The app answers correctly; the server (not the app) decides that it was right.
    const rq = server.matches.peekRound(found.matchId, round.roundId)!;
    const right = rq.key.correctOptionIds![0]!;
    const wrong = rq.question.options!.find((o) => o.id !== right)!.id;
    app.send({ type: 'ANSWER_SUBMIT', matchId: found.matchId, roundId: round.roundId, answer: { kind: 'option', optionId: right } });
    web.send({ type: 'ANSWER_SUBMIT', matchId: found.matchId, roundId: round.roundId, answer: { kind: 'option', optionId: wrong } });
    const result = await web.waitFor('ANSWER_RESULT');
    expect(result.results.find((r) => r.playerId === app.playerId)!.correct).toBe(true);
    expect(result.results.find((r) => r.playerId === web.playerId)!.correct).toBe(false);

    // The phone drops off (e.g. the app went to the background) and comes back with the same token.
    await app.close();
    await web.waitFor('PLAYER_STATE', (m) => m.state.mode === 'word-battle' && m.state.players.some((p) => !p.connected));
    const back = await new TestClient(server.port, app.token, APP).connect();
    clients.push(back);
    expect((await back.waitFor('MATCH_FOUND')).matchId).toBe(found.matchId);
    await web.waitFor('PLAYER_STATE', (m) => m.state.mode === 'word-battle' && m.state.players.every((p) => p.connected));

    // Finish (forfeit), then both ask for a rematch from their own platform.
    web.send({ type: 'MATCH_LEAVE', matchId: found.matchId });
    const end = await back.waitFor('MATCH_END');
    expect(end.winnerId).toBe(back.playerId);
    expect(end.ranked).toBe(false);
    web.send({ type: 'REMATCH_REQUEST', matchId: found.matchId });
    back.send({ type: 'REMATCH_REQUEST', matchId: found.matchId });
    const re = await back.waitFor('REMATCH_STATE', (m) => !!m.newMatchId);
    expect((await web.waitFor('MATCH_FOUND', (m) => m.matchId === re.newMatchId)).queue).toBe('private');
  }, 40_000);

  it('matches a website player with an app player in the casual queue', async () => {
    const web = await client('Quinn', WEB);
    const app = await client('Pia', APP);
    web.send({ type: 'QUEUE_JOIN', mode: 'sentence-master', queue: 'casual', bracket: 'foundation' });
    app.send({ type: 'QUEUE_JOIN', mode: 'sentence-master', queue: 'casual', bracket: 'foundation' });
    const found = await app.waitFor('MATCH_FOUND', () => true, 6000);
    expect(found.queue).toBe('casual');
    expect(found.players.map((p) => p.playerId).sort()).toEqual([web.playerId, app.playerId].sort());
    web.send({ type: 'QUEUE_LEAVE' });
  });
});
