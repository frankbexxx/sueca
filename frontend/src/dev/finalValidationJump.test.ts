import { describe, expect, it, afterEach } from 'vitest';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingGame } from '../models/games/KingGame';
import { getKingPtState } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import { buildKingScoreSheet } from '../models/games/king/kingScoreSheet';
import { resolveTrickProgress } from '../utils/trickProgress';
import {
  applyDevFinalFixture,
  isDevFinalJumpEnabled,
  parseDevFinalParams
} from './finalValidationJump';

const NAMES = ['Ana', 'Bruno', 'Carla', 'Dario'];

function finishedHand(
  state: ReturnType<KingGame['getCurrentState']>,
  variant: 'hearts' | 'spades' | 'sueca'
) {
  expect(state.players.every((player) => player.hand.length === 0)).toBe(true);
  return resolveTrickProgress(state, variant);
}

function sheetTotals(state: ReturnType<KingGame['getCurrentState']>): number[] {
  const sheet = buildKingScoreSheet(state, 'pt');
  expect(sheet.rows).toHaveLength(10);
  expect(sheet.rows.every((row) => row.isCompleted)).toBe(true);
  const summed = [0, 0, 0, 0];
  sheet.rows.forEach((row) => {
    row.deltas.forEach((delta, index) => {
      summed[index] += delta ?? 0;
    });
  });
  expect(summed.reduce((total, value) => total + value, 0)).toBe(0);
  expect(sheet.totals).toEqual(summed);
  return sheet.totals;
}
const originalEnv = process.env.NODE_ENV;

afterEach(() => {
  process.env.NODE_ENV = originalEnv;
});

describe('F2.6B final validation fixtures', () => {
  it('production ignores every scene', () => {
    process.env.NODE_ENV = 'production';
    expect(isDevFinalJumpEnabled()).toBe(false);
    expect(parseDevFinalParams('?devFinal=vf01')).toBeNull();
    expect(parseDevFinalParams('?devFinal=vf09')).toBeNull();
    const king = new KingGame();
    expect(applyDevFinalFixture(king, NAMES, {
      id: 'vf02',
      variant: 'king',
      rulesPresetId: 'king-pt-normal'
    })).toBeNull();
  });

  it('vf01 opens the finished synthetic sheet with five games', () => {
    process.env.NODE_ENV = 'development';
    const jump = parseDevFinalParams('?devFinal=vf01');
    expect(jump?.rulesPresetId).toBe('king-pt-synthetic');
    const state = applyDevFinalFixture(new KingGame(), NAMES, jump!)!;
    const sheet = buildKingScoreSheet(state, 'pt');
    expect(state.isGameOver).toBe(true);
    expect(getKingPtState(state).showScorePopup).toBe('round');
    expect(sheet.rows.map((row) => row.gameIndex)).toEqual([0, 6, 7, 8, 9]);
    expect(sheet.rows.every((row) => row.isCompleted)).toBe(true);
    expect(sheet.rows[1].label).toContain('2/5');
    expect(sheet.rows[2].label).toContain('3/5');
    expect(sheet.rows[3].label).toContain('4/5');
    expect(sheet.rows[4].label).toContain('5/5');
    expect(sheet.rows.some((row) => row.label.includes('/10'))).toBe(false);
    expect(sheet.totals.reduce((sum, value) => sum + value, 0)).toBe(0);
  });

  it('vf02 and vf03 finish through the individual result', () => {
    process.env.NODE_ENV = 'development';
    const unique = applyDevFinalFixture(new KingGame(), NAMES, parseDevFinalParams('?devFinal=vf02')!)!;
    expect(unique.isGameOver).toBe(true);
    expect(unique.winner).toBeNull();
    expect(unique.matchResult).toEqual({ kind: 'individual', winnerSeats: [0], draw: false });
    expect(getKingPtState(unique).playerScores).toEqual([300, 100, -150, -250]);
    expect(getKingPtState(unique).showScorePopup).toBeNull();
    expect(sheetTotals(unique)).toEqual([300, 100, -150, -250]);

    const tied = applyDevFinalFixture(new KingGame(), NAMES, parseDevFinalParams('?devFinal=vf03')!)!;
    expect(tied.isGameOver).toBe(true);
    expect(tied.winner).toBeNull();
    expect(tied.matchResult).toEqual({ kind: 'individual', winnerSeats: [0, 1], draw: true });
    expect(getKingPtState(tied).playerScores).toEqual([250, 250, -175, -325]);
    expect(getKingPtState(tied).showScorePopup).toBeNull();
    expect(sheetTotals(tied)).toEqual([250, 250, -175, -325]);
  });

  it('vf04 shows the synthetic ranking without the sheet in front', () => {
    process.env.NODE_ENV = 'development';
    const state = applyDevFinalFixture(new KingGame(), NAMES, parseDevFinalParams('?devFinal=vf04')!)!;
    expect(state.isGameOver).toBe(true);
    expect(state.winner).toBeNull();
    expect(state.matchResult?.kind).toBe('individual');
    expect(getKingPtState(state).showScorePopup).toBeNull();
    expect(getKingPtState(state).gameHistory).toHaveLength(5);
    expect(getKingPtState(state).playerScores.reduce((sum, value) => sum + value, 0)).toBe(0);
  });

  it('vf05 continues a shared Hearts low score and vf06 ends on one winner', () => {
    process.env.NODE_ENV = 'development';
    const shared = applyDevFinalFixture(new HeartsGame(), NAMES, parseDevFinalParams('?devFinal=vf05')!)!;
    expect(shared.isGameOver).toBe(false);
    expect(shared.matchResult).toBeNull();
    expect(shared.waitingForRoundEnd).toBe(true);
    expect(getHeartsState(shared).playerScores).toEqual([100, 26, 26, 50]);
    expect(getHeartsState(shared).roundPoints).toEqual([0, 0, 0, 26]);
    expect(getHeartsState(shared).lastRoundDeltas).toEqual([26, 26, 26, 0]);
    expect(finishedHand(shared, 'hearts')).toEqual({ current: 13, total: 13 });

    const won = applyDevFinalFixture(new HeartsGame(), NAMES, parseDevFinalParams('?devFinal=vf06')!)!;
    expect(won.isGameOver).toBe(true);
    expect(won.matchResult).toEqual({ kind: 'individual', winnerSeats: [1], draw: false });
    expect(getHeartsState(won).playerScores).toEqual([100, 26, 34, 40]);
    expect(getHeartsState(won).roundPoints.reduce((sum, value) => sum + value, 0)).toBe(26);
    expect(finishedHand(won, 'hearts')).toEqual({ current: 13, total: 13 });
  });

  it('vf07 keeps a 500 Spades tie open and vf08 ends on one team', () => {
    process.env.NODE_ENV = 'development';
    const tied = applyDevFinalFixture(new SpadesGame(), NAMES, parseDevFinalParams('?devFinal=vf07')!)!;
    expect(tied.isGameOver).toBe(false);
    expect(tied.matchResult).toBeNull();
    expect(tied.waitingForRoundEnd).toBe(true);
    expect(tied.gameScore).toEqual({ team1: 510, team2: 510 });
    expect(getSpadesState(tied).playerBids).toEqual([3, 4, 3, 3]);
    expect(getSpadesState(tied).team1Bid).toBe(6);
    expect(getSpadesState(tied).team2Bid).toBe(7);
    expect(getSpadesState(tied).team1Tricks).toBe(6);
    expect(getSpadesState(tied).team2Tricks).toBe(7);
    expect(finishedHand(tied, 'spades')).toEqual({ current: 13, total: 13 });

    const won = applyDevFinalFixture(new SpadesGame(), NAMES, parseDevFinalParams('?devFinal=vf08')!)!;
    expect(won.isGameOver).toBe(true);
    expect(won.winner).toBe(1);
    expect(won.matchResult).toEqual({ kind: 'team', winnerTeam: 1, draw: false });
    expect(won.gameScore).toEqual({ team1: 510, team2: 420 });
    expect(getSpadesState(won).playerBids.every((bid) => typeof bid === 'number' && bid > 0)).toBe(true);
    expect(finishedHand(won, 'spades')).toEqual({ current: 13, total: 13 });
  });

  it('vf09 ends Sueca on a capote for team 1', () => {
    process.env.NODE_ENV = 'development';
    const state = applyDevFinalFixture(new SuecaGame(), NAMES, parseDevFinalParams('?devFinal=vf09')!)!;
    expect(state.isGameOver).toBe(true);
    expect(state.winner).toBe(1);
    expect(state.matchResult).toEqual({ kind: 'team', winnerTeam: 1, draw: false });
    expect(state.gameScore.team1).toBe(4);
    expect(state.gameScore.team2).toBe(0);
    expect(state.scores).toEqual({ team1: 120, team2: 0 });
    expect(finishedHand(state, 'sueca')).toEqual({ current: 10, total: 10 });
  });
});
