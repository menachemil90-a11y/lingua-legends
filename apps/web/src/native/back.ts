/** What the Android hardware back button does in a given state (pure; unit-tested). */
export type BackAction = 'close-dialog' | 'leave-match' | 'back' | 'background';

export function backAction(state: { dialogOpen: boolean; screen: string; depth: number }): BackAction {
  // An open dialog closes first (dialogs that require a decision ignore it, as with Escape).
  if (state.dialogOpen) return 'close-dialog';
  // Never drop out of a running match silently: the match asks for confirmation.
  if (state.screen === 'match') return 'leave-match';
  if (state.depth > 0) return 'back';
  // From the lobby the app goes to the background instead of closing, so nothing is lost.
  return 'background';
}
