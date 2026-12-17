import { Card, GameState, LastCompletedTrick, Suit } from '../../types/game';
import { asSeat, seatAtOffset } from './suecaRules';

function isCard(value: unknown): value is Card {
  if (!value || typeof value !== 'object') return false;
  const card = value as Card;
  return typeof card.id === 'string' && typeof card.rank === 'string' && typeof card.suit === 'string';
}

function isSeat(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3;
}

/** Accept only a four-card trick whose seats are the four players. */
export function readLastCompletedTrick(value: unknown): LastCompletedTrick | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as LastCompletedTrick;
  if (!Number.isInteger(raw.round) || raw.round < 1) return null;
  if (!Number.isInteger(raw.trickNumber) || raw.trickNumber < 1) return null;
  if (!isSeat(raw.winnerSeat)) return null;
  if (!Array.isArray(raw.cards) || raw.cards.length !== 4) return null;
  const seats = new Set<number>();
  for (const entry of raw.cards) {
    if (!entry || !isSeat(entry.seat) || !isCard(entry.card)) return null;
    seats.add(entry.seat);
  }
  if (seats.size !== 4 || !seats.has(raw.winnerSeat)) return null;
  return {
    round: raw.round,
    trickNumber: raw.trickNumber,
    winnerSeat: raw.winnerSeat,
    cards: raw.cards.map((entry) => ({
      seat: entry.seat,
      card: { id: entry.card.id, rank: entry.card.rank, suit: entry.card.suit as Suit }
    }))
  };
}

/**
 * Record the trick that is still in currentTrick, before the engine clears it.
 * Sueca walks by playDirection. The 52-card games walk clockwise, as trickWinnerIndex does.
 */
export function captureLastCompletedTrick(
  state: GameState,
  order: 'sueca' | 'clockwise'
): void {
  const trick = state.currentTrick;
  if (!Array.isArray(trick) || trick.length !== 4 || !isSeat(state.lastTrickWinner)) return;
  if (!isSeat(state.trickLeader)) return;
  const cards = trick.map((card, index) => ({
    seat:
      order === 'sueca'
        ? seatAtOffset(asSeat(state.trickLeader), index, state.playDirection === 'left' ? 'left' : 'right')
        : (state.trickLeader + index) % 4,
    card: { id: card.id, rank: card.rank, suit: card.suit }
  }));
  // Game.finishTrick records from the engine object. That object has no variant:
  // getState() clones and SuecaGame stamps variant only on the snapshot.
  // With the field absent, a 10-trick hand was counted as 13 and trick 1
  // was stored as 4 (13 − 9). The caller already names the Sueca walk.
  const sueca =
    state.variant === 'sueca' || (state.variant == null && order === 'sueca');
  const total = sueca ? 10 : 13;
  const maxHand = Math.max(0, ...state.players.map((player) => player.hand?.length ?? 0));
  const trickNumber = Math.min(total, Math.max(1, total - maxHand));
  const snapshot = readLastCompletedTrick({
    round: state.round,
    trickNumber,
    winnerSeat: state.lastTrickWinner,
    cards
  });
  if (snapshot) state.lastCompletedTrick = snapshot;
}

export function clearLastCompletedTrick(state: GameState): void {
  delete state.lastCompletedTrick;
}
