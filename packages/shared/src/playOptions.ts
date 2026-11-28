/**
 * How each game mode can be played — the single source of truth behind the "Play" screen and the
 * play-options table in docs/GAME_DESIGN.md.
 *
 * Principles: everything that makes sense alone or against bots works offline without an account;
 * online is offered only where a real partner adds something; bots are always labelled and never
 * affect a real rating; modes that need a real partner say so and point to an offline alternative.
 */
import type { GameModeId } from './content/schema';

export type PlayStyle =
  | 'solo' // single-player practice / story
  | 'bot' // against labelled bots, offline
  | 'local' // two or more people on one device
  | 'cup' // offline knockout cup against labelled bots
  | 'online-casual' // matchmaking, unranked
  | 'online-ranked' // matchmaking, rated (needs a private ranked pool on the server)
  | 'online-private' // private room with an invite code/link
  | 'online-coop'; // private co-op room

export interface PlayOption {
  style: PlayStyle;
  /** Needs the multiplayer server (and a connection). */
  online: boolean;
  /** Needs another real person (online or on the same device). */
  needsPartner: boolean;
  /** Player counts the option supports. */
  players: [number, number];
}

const OFFLINE = (style: PlayStyle, players: [number, number] = [1, 1], needsPartner = false): PlayOption => ({ style, online: false, needsPartner, players });
const ONLINE = (style: PlayStyle, players: [number, number]): PlayOption => ({ style, online: true, needsPartner: true, players });

export const PLAY_OPTIONS: Record<GameModeId, PlayOption[]> = {
  'word-battle': [OFFLINE('bot'), OFFLINE('local', [2, 2], true), OFFLINE('cup'), ONLINE('online-casual', [2, 2]), ONLINE('online-ranked', [2, 2]), ONLINE('online-private', [2, 2])],
  'grammar-race': [OFFLINE('bot', [2, 4]), OFFLINE('cup'), ONLINE('online-casual', [2, 2]), ONLINE('online-ranked', [2, 2]), ONLINE('online-private', [2, 4])],
  'sentence-master': [OFFLINE('solo'), OFFLINE('bot'), OFFLINE('local', [2, 2], true), OFFLINE('cup'), ONLINE('online-casual', [2, 2]), ONLINE('online-ranked', [2, 2]), ONLINE('online-private', [2, 2])],
  'english-conquest': [OFFLINE('bot', [2, 4]), OFFLINE('local', [2, 4], true), ONLINE('online-private', [2, 4])],
  'english-detective': [OFFLINE('solo')],
  'escape-room': [OFFLINE('solo'), ONLINE('online-coop', [2, 4])],
  'debate-arena': [OFFLINE('solo'), OFFLINE('local', [2, 2], true)],
  'real-life': [OFFLINE('solo')],
};

/** Why a style is NOT offered for a mode (shown instead of a fake button). */
export const NOT_OFFERED: Partial<Record<GameModeId, Partial<Record<PlayStyle, 'no-free-text' | 'story' | 'realtime-one-screen'>>>> = {
  'debate-arena': { 'online-private': 'no-free-text', 'online-casual': 'no-free-text' },
  'real-life': { local: 'story', 'online-private': 'story' },
  'english-detective': { 'online-private': 'story' },
  'grammar-race': { local: 'realtime-one-screen' },
};

export function playOptions(mode: GameModeId): PlayOption[] {
  return PLAY_OPTIONS[mode];
}

/** Offline styles of a mode: these must never require a server or an account. */
export function offlineOptions(mode: GameModeId): PlayOption[] {
  return PLAY_OPTIONS[mode].filter((o) => !o.online);
}
