import { describe, expect, it } from 'vitest';
import { Card } from '../../types/game';
import { HeartsGame, getHeartsState } from './HeartsGame';

const NAMES = ['South', 'West', 'North', 'East'];

function card(rank: Card['rank'], suit: Card['suit'], id = `${rank}${suit}`): Card {
  return { id, rank, suit };
}

function allIds(game: HeartsGame): string[] {
  return game.getCurrentState().players.flatMap((player) => player.hand.map((c) => c.id));
}

function installRound(round: number): HeartsGame {
  const game = new HeartsGame();
  const internal = game as unknown as {
    createRoundState: (
      names: string[],
      opts: Record<string, unknown> | undefined,
      round: number,
      scores: number[]
    ) => ReturnType<HeartsGame['getCurrentState']>;
    state: ReturnType<HeartsGame['getCurrentState']>;
  };
  internal.state = internal.createRoundState(NAMES, {}, round, [0, 0, 0, 0]);
  return game;
}

describe('F2.4B Hearts deal and pass', () => {
  it('H01 H02 deals 52 unique cards, 13 to each player', () => {
    const game = new HeartsGame();
    const state = game.initialize(NAMES, {});
    const ids = state.players.flatMap((player) => player.hand.map((c) => c.id));
    expect(ids).toHaveLength(52);
    expect(new Set(ids).size).toBe(52);
    expect(state.players.every((player) => player.hand.length === 13)).toBe(true);
    expect(ids.filter((id) => id.endsWith('-hearts') || id.includes('hearts')).length).toBeGreaterThan(0);
    const hearts = state.players.flatMap((player) => player.hand).filter((c) => c.suit === 'hearts');
    const queen = state.players.flatMap((player) => player.hand).filter((c) => c.rank === 'Q' && c.suit === 'spades');
    expect(hearts).toHaveLength(13);
    expect(queen).toHaveLength(1);
  });

  it('H03 H04 H05 H06 H07 passes exactly three cards to the left, right, and across once', () => {
    const targets = [
      { round: 1, direction: 'left', to: 1 },
      { round: 2, direction: 'right', to: 3 },
      { round: 3, direction: 'across', to: 2 }
    ] as const;

    for (const { round, direction, to } of targets) {
      const game = installRound(round);
      const before = allIds(game);
      expect(getHeartsState(game.getCurrentState()).passDirection).toBe(direction);
      expect(game.confirmPass(0)).toBe(false);
      game.togglePassCard(0, 0);
      game.togglePassCard(1, 0);
      expect(game.confirmPass(0)).toBe(false);
      const chosen = game.getCurrentState().players[0].hand.slice(0, 3).map((c) => c.id);
      game.togglePassCard(2, 0);
      expect(game.confirmPass(0)).toBe(true);
      expect(game.confirmPass(0)).toBe(false);
      const after = game.getCurrentState();
      expect(after.players.every((player) => player.hand.length === 13)).toBe(true);
      const ids = allIds(game);
      expect(ids).toHaveLength(52);
      expect(new Set(ids).size).toBe(52);
      expect(new Set(ids)).toEqual(new Set(before));
      const destination = new Set(after.players[to].hand.map((c) => c.id));
      expect(chosen.every((id) => destination.has(id))).toBe(true);
      expect(after.players[0].hand.some((c) => chosen.includes(c.id))).toBe(false);
    }
  });

  it('H03 H08 a hold hand moves no cards and opens on the two of clubs', () => {
    const game = installRound(4);
    const before = allIds(game);
    const hearts = getHeartsState(game.getCurrentState());
    expect(hearts.passDirection).toBe('hold');
    expect(hearts.waitingForPass).toBe(false);
    expect(game.confirmPass(0)).toBe(false);
    expect(allIds(game)).toEqual(before);
    const state = game.getCurrentState();
    const leader = state.currentPlayerIndex;
    expect(state.players[leader].hand.some((c) => c.rank === '2' && c.suit === 'clubs')).toBe(true);
    expect(state.waitingForRoundStart).toBe(false);
  });
});

describe('F2.4B Hearts play and score', () => {
  it('H08 H09 H10 the opening lead must be the two of clubs, and play stays locked during the receipt', () => {
    const game = new HeartsGame();
    game.initialize(NAMES, {});
    game.togglePassCard(0, 0);
    game.togglePassCard(1, 0);
    game.togglePassCard(2, 0);
    expect(game.confirmPass(0)).toBe(true);
    const state = game.getCurrentState();
    const leader = state.currentPlayerIndex;
    expect(state.players[leader].hand.some((c) => c.rank === '2' && c.suit === 'clubs')).toBe(true);
    expect(game.canPlayCard(state, leader, 0)).toBe(false);
    const hearts = getHeartsState((game as unknown as { state: typeof state }).state);
    hearts.passExchangeUntilMs = null;
    const live = (game as unknown as { state: typeof state }).state;
    live.variantState = { ...live.variantState, hearts };
    const two = live.players[leader].hand.findIndex((c) => c.rank === '2' && c.suit === 'clubs');
    const other = live.players[leader].hand.findIndex((_, index) => index !== two);
    expect(game.canPlayCard(live, leader, other)).toBe(false);
    expect(game.playCard(live, leader, two)).toBe(true);
    expect(game.getCurrentState().currentTrick).toHaveLength(1);
    expect(game.getCurrentState().currentPlayerIndex).toBe((leader + 1) % 4);
  });

  it('H11 H12 H13 H14 follow suit, closed hearts, the only-hearts exception, and the queen', () => {
    const game = new HeartsGame();
    game.initialize(NAMES, {});
    const live = (game as unknown as { state: ReturnType<HeartsGame['getCurrentState']> }).state;
    live.waitingForRoundStart = false;
    live.isFirstTrick = false;
    live.currentTrick = [];
    live.currentPlayerIndex = 0;
    live.trickLeader = 0;
    const hearts = getHeartsState(live);
    hearts.waitingForPass = false;
    hearts.passExchangeUntilMs = null;
    hearts.heartsBroken = false;
    live.variantState = { ...live.variantState, hearts };
    live.players[0].hand = [card('2', 'hearts', 'h2'), card('Q', 'spades', 'qs')];
    expect(game.canPlayCard(live, 0, 0)).toBe(false);
    expect(game.playCard(live, 0, 1)).toBe(true);
    expect(getHeartsState(game.getCurrentState()).heartsBroken).toBe(true);

    const only = new HeartsGame();
    only.initialize(NAMES, {});
    const onlyState = (only as unknown as { state: ReturnType<HeartsGame['getCurrentState']> }).state;
    onlyState.waitingForRoundStart = false;
    onlyState.isFirstTrick = false;
    onlyState.currentTrick = [];
    onlyState.currentPlayerIndex = 0;
    const onlyHearts = getHeartsState(onlyState);
    onlyHearts.waitingForPass = false;
    onlyHearts.passExchangeUntilMs = null;
    onlyHearts.heartsBroken = false;
    onlyState.variantState = { ...onlyState.variantState, hearts: onlyHearts };
    onlyState.players[0].hand = [card('2', 'hearts', 'h2'), card('A', 'hearts', 'ha')];
    expect(only.canPlayCard(onlyState, 0, 0)).toBe(true);
  });

  it('H15 H16 H17 H18 the ace of the led suit wins, the next seat leads, and points are 1 and 13', () => {
    const game = new HeartsGame();
    game.initialize(NAMES, {});
    const live = (game as unknown as { state: ReturnType<HeartsGame['getCurrentState']> }).state;
    live.waitingForRoundStart = false;
    live.isFirstTrick = false;
    live.currentTrick = [];
    live.trickLeader = 0;
    live.currentPlayerIndex = 0;
    const hearts = getHeartsState(live);
    hearts.waitingForPass = false;
    hearts.passExchangeUntilMs = null;
    hearts.heartsBroken = true;
    hearts.roundPoints = [0, 0, 0, 0];
    live.variantState = { ...live.variantState, hearts };
    live.players[0].hand = [card('2', 'clubs', 'c2'), card('3', 'diamonds', 'd3')];
    live.players[1].hand = [card('A', 'clubs', 'ca'), card('5', 'hearts', 'h5')];
    live.players[2].hand = [card('5', 'hearts', 'h5')];
    live.players[3].hand = [card('Q', 'spades', 'qs')];

    expect(game.playCard(live, 0, 0)).toBe(true);
    expect(game.playCard(game.getCurrentState(), 1, 0)).toBe(true);
    expect(game.playCard(game.getCurrentState(), 2, 0)).toBe(true);
    expect(game.playCard(game.getCurrentState(), 3, 0)).toBe(true);
    const done = game.getCurrentState();
    expect(done.waitingForTrickEnd).toBe(true);
    expect(done.nextTrickLeader).toBe(1);
    game.finishTrick(done);
    const scored = getHeartsState(game.getCurrentState());
    expect(scored.roundPoints).toEqual([0, 14, 0, 0]);
    expect(game.getCurrentState().currentPlayerIndex).toBe(1);
    expect(game.getCurrentState().trickLeader).toBe(1);
    const again = [...scored.playerScores];
    game.finishTrick(game.getCurrentState());
    expect(getHeartsState(game.getCurrentState()).roundPoints).toEqual([0, 14, 0, 0]);
    expect(getHeartsState(game.getCurrentState()).playerScores).toEqual(again);
  });

  it('H19 H20 H21 H22 H23 H24 moon applies once, and 100 ends on the lowest score', () => {
    const game = new HeartsGame();
    game.initialize(NAMES, {});
    const internal = game as unknown as {
      state: ReturnType<HeartsGame['getCurrentState']>;
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
    };
    const hearts = getHeartsState(internal.state);
    hearts.playerScores = [40, 10, 20, 30];
    hearts.roundPoints = [26, 0, 0, 0];
    internal.state.variantState = { ...internal.state.variantState, hearts };
    internal.state.players.forEach((player) => {
      player.hand = [];
    });
    internal.endRound(internal.state);
    expect(getHeartsState(game.getCurrentState()).playerScores).toEqual([40, 36, 46, 56]);
    expect(getHeartsState(game.getCurrentState()).lastRoundDeltas).toEqual([0, 26, 26, 26]);
    internal.endRound(internal.state);
    expect(getHeartsState(game.getCurrentState()).playerScores).toEqual([40, 36, 46, 56]);

    const below = new HeartsGame();
    below.initialize(NAMES, {});
    const belowInternal = below as unknown as {
      state: ReturnType<HeartsGame['getCurrentState']>;
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
    };
    const belowHearts = getHeartsState(belowInternal.state);
    belowHearts.playerScores = [98, 4, 8, 12];
    belowHearts.roundPoints = [1, 0, 0, 0];
    belowInternal.state.variantState = { ...belowInternal.state.variantState, hearts: belowHearts };
    belowInternal.endRound(belowInternal.state);
    expect(below.getCurrentState().isGameOver).toBe(false);

    const over = new HeartsGame();
    over.initialize(NAMES, {});
    const overInternal = over as unknown as {
      state: ReturnType<HeartsGame['getCurrentState']>;
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
    };
    const overHearts = getHeartsState(overInternal.state);
    overHearts.playerScores = [99, 4, 8, 12];
    overHearts.roundPoints = [1, 0, 0, 0];
    overInternal.state.variantState = { ...overInternal.state.variantState, hearts: overHearts };
    overInternal.endRound(overInternal.state);
    const finished = over.getCurrentState();
    expect(finished.isGameOver).toBe(true);
    expect(getHeartsState(finished).playerScores).toEqual([100, 4, 8, 12]);
    expect(finished.matchResult).toEqual({ kind: 'individual', winnerSeats: [1], draw: false });

    const tied = new HeartsGame();
    tied.initialize(NAMES, {});
    const tiedInternal = tied as unknown as {
      state: ReturnType<HeartsGame['getCurrentState']>;
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
    };
    const tiedHearts = getHeartsState(tiedInternal.state);
    tiedHearts.playerScores = [99, 5, 5, 40];
    tiedHearts.roundPoints = [1, 0, 0, 0];
    tiedInternal.state.variantState = { ...tiedInternal.state.variantState, hearts: tiedHearts };
    tiedInternal.endRound(tiedInternal.state);
    const tiedState = tied.getCurrentState();
    expect(tiedState.isGameOver).toBe(false);
    expect(tiedState.matchResult).toBeNull();
    expect(tiedState.waitingForRoundEnd).toBe(true);
    expect(getHeartsState(tiedState).playerScores).toEqual([100, 5, 5, 40]);
  });
});

function settleHearts(scores: number[], round: number[]) {
  const game = new HeartsGame();
  game.initialize(NAMES, {});
  const internal = game as unknown as {
    state: ReturnType<HeartsGame['getCurrentState']>;
    endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
  };
  const hearts = getHeartsState(internal.state);
  hearts.playerScores = [...scores];
  hearts.roundPoints = [...round];
  internal.state.variantState = { ...internal.state.variantState, hearts };
  internal.state.players.forEach((player) => {
    player.hand = [];
  });
  internal.endRound(internal.state);
  return game;
}

describe('H25 Hearts final tie', () => {
  it('1 below 100 the match continues', () => {
    const state = settleHearts([10, 20, 30, 40], [1, 0, 0, 0]).getCurrentState();
    expect(state.isGameOver).toBe(false);
    expect(state.matchResult).toBeNull();
    expect(state.waitingForRoundEnd).toBe(true);
    expect(getHeartsState(state).playerScores).toEqual([11, 20, 30, 40]);
  });

  it('2 at 100 with one lowest score the match ends', () => {
    const state = settleHearts([99, 4, 8, 12], [1, 0, 0, 0]).getCurrentState();
    expect(state.isGameOver).toBe(true);
    expect(state.waitingForGameStart).toBe(true);
    expect(state.waitingForRoundEnd).toBe(false);
    expect(state.matchResult).toEqual({ kind: 'individual', winnerSeats: [1], draw: false });
    expect(state.players).toHaveLength(4);
  });

  it('3 4 5 a shared lowest score continues for two, three, or four players', () => {
    for (const scores of [
      [99, 5, 5, 40],
      [99, 5, 5, 5],
      [99, 99, 99, 99]
    ]) {
      const state = settleHearts(scores, [1, 1, 1, 1]).getCurrentState();
      expect(state.isGameOver).toBe(false);
      expect(state.matchResult).toBeNull();
      expect(state.winner).toBeNull();
      expect(state.waitingForGameStart).toBe(false);
      expect(state.waitingForRoundEnd).toBe(true);
      expect(state.players).toHaveLength(4);
    }
  });

  it('6 7 8 a tie can last several hands and a later hand can be won by someone outside it', () => {
    const game = settleHearts([99, 10, 10, 40], [1, 0, 0, 0]);
    expect(game.getCurrentState().isGameOver).toBe(false);
    expect(getHeartsState(game.getCurrentState()).playerScores).toEqual([100, 10, 10, 40]);
    game.continueToNextRound(game.getCurrentState());
    const again = game as unknown as {
      state: ReturnType<HeartsGame['getCurrentState']>;
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
    };
    const mid = getHeartsState(again.state);
    expect(mid.playerScores).toEqual([100, 10, 10, 40]);
    mid.roundPoints = [0, 1, 1, 0];
    again.state.variantState = { ...again.state.variantState, hearts: mid };
    again.endRound(again.state);
    expect(again.state.isGameOver).toBe(false);
    expect(getHeartsState(again.state).playerScores).toEqual([100, 11, 11, 40]);

    game.continueToNextRound(game.getCurrentState());
    const later = getHeartsState(again.state);
    later.roundPoints = [0, 40, 40, 0];
    again.state.variantState = { ...again.state.variantState, hearts: later };
    again.endRound(again.state);
    const done = game.getCurrentState();
    expect(done.isGameOver).toBe(true);
    expect(getHeartsState(done).playerScores).toEqual([100, 51, 51, 40]);
    expect(done.matchResult).toEqual({ kind: 'individual', winnerSeats: [3], draw: false });
    expect(done.players.map((player) => player.name)).toEqual(NAMES);
  });

  it('9 Shoot the Moon during a tie applies once and can leave the tie in place', () => {
    const game = settleHearts([100, 8, 8, 30], [26, 0, 0, 0]);
    const state = game.getCurrentState();
    expect(state.isGameOver).toBe(false);
    expect(getHeartsState(state).playerScores).toEqual([100, 34, 34, 56]);
    expect(getHeartsState(state).lastRoundDeltas).toEqual([0, 26, 26, 26]);
    const internal = game as unknown as {
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
      state: ReturnType<HeartsGame['getCurrentState']>;
    };
    internal.endRound(internal.state);
    expect(getHeartsState(game.getCurrentState()).playerScores).toEqual([100, 34, 34, 56]);
  });

  it('10 a repeated settlement does not score the same hand twice', () => {
    const game = settleHearts([99, 4, 8, 12], [1, 0, 0, 0]);
    const internal = game as unknown as {
      endRound: (s: ReturnType<HeartsGame['getCurrentState']>) => void;
      state: ReturnType<HeartsGame['getCurrentState']>;
    };
    internal.endRound(internal.state);
    expect(getHeartsState(game.getCurrentState()).playerScores).toEqual([100, 4, 8, 12]);
    expect(game.getCurrentState().matchResult).toEqual({
      kind: 'individual',
      winnerSeats: [1],
      draw: false
    });
  });
});
