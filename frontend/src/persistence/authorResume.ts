import type { GameState } from '../types/game';
import { SuecaGame } from '../models/games/SuecaGame';

const NAMES = ['Ana', 'Bruno', 'Carla', 'Duarte'];

function playLegal(game: SuecaGame): boolean {
  const state = game.getCurrentState();
  const seat = state.currentPlayerIndex;
  const hand = state.players[seat]?.hand ?? [];
  for (let index = 0; index < hand.length; index += 1) {
    if (!game.canPlayCard(state, seat, index)) continue;
    if (game.playCard(state, seat, index)) return true;
  }
  return false;
}

/**
 * Sueca after the third trick has been played and is waiting.
 * Scores match the author's observed table. The cards and the phase
 * come from the real engine.
 */
export function authorSuecaThirdTrick(): GameState {
  const game = new SuecaGame();
  const initial = game.initialize(NAMES, {
    playDirection: 'right',
    aiDifficulty: 'medium',
    rulesPresetId: 'sueca-pt-normal'
  });
  game.startRound(initial);
  let finished = 0;
  for (let guard = 0; guard < 80 && finished < 3; guard += 1) {
    const state = game.getCurrentState();
    if (state.waitingForTrickEnd) {
      finished += 1;
      if (finished === 3) break;
      game.finishTrick(state);
      continue;
    }
    if (!playLegal(game)) break;
  }
  const held = game.getCurrentState();
  if (!held.waitingForTrickEnd) {
    throw new Error('author scenario did not finish the third trick');
  }
  held.scores.team1 = 15;
  held.scores.team2 = 21;
  return game.restoreState(held);
}
