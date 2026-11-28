import { describe, expect, it } from 'vitest';
import { backAction } from './back';
import { appIntentLink, parseInvite } from './invites';

describe('invitation links', () => {
  it('reads website links and app deep links, rejecting anything malformed', () => {
    expect(parseInvite('https://lingua-legends.pages.dev/?room=ab12cd')).toEqual({ kind: 'room', code: 'AB12CD' });
    expect(parseInvite('https://lingua-legends.pages.dev/?tournament=XY34ZW')).toEqual({ kind: 'tournament', code: 'XY34ZW' });
    expect(parseInvite('lingualegends://join?room=QWERTY')).toEqual({ kind: 'room', code: 'QWERTY' });
    expect(parseInvite('https://lingua-legends.pages.dev/?room=TOO-LONG-CODE')).toBeNull();
    expect(parseInvite('https://lingua-legends.pages.dev/')).toBeNull();
    expect(parseInvite('not a url')).toBeNull();
    expect(parseInvite(undefined)).toBeNull();
  });
  it('builds a Chrome intent link that opens the app or falls back to the page', () => {
    const link = appIntentLink({ kind: 'room', code: 'AB12CD' }, 'https://lingua-legends.pages.dev/?room=AB12CD');
    expect(link).toContain('intent://join?room=AB12CD#Intent;scheme=lingualegends;package=com.lingualegends.game;');
    expect(link).toContain('S.browser_fallback_url=https%3A%2F%2Flingua-legends.pages.dev%2F%3Froom%3DAB12CD');
  });
});

describe('Android back button', () => {
  it('closes dialogs first, protects matches, walks back, and backgrounds from the lobby', () => {
    expect(backAction({ dialogOpen: true, screen: 'match', depth: 3 })).toBe('close-dialog');
    expect(backAction({ dialogOpen: false, screen: 'match', depth: 3 })).toBe('leave-match');
    expect(backAction({ dialogOpen: false, screen: 'profile', depth: 1 })).toBe('back');
    expect(backAction({ dialogOpen: false, screen: 'lobby', depth: 0 })).toBe('background');
  });
});
