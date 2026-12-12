import { describe, expect, it, vi } from 'vitest';
import { Card } from '../../../types/game';
import { Deck } from '../../Deck';
import { buildTableRenderModel } from '../../../table/buildTableRenderModel';
import { canKingEndRoundEarly } from '../../../utils/earlyRoundEnd';
import { resolveGameBoardFlow } from '../../../utils/gameFlowOrchestrator';
import { KingPtGame, festaOwner, gameLeader, getKingPtState } from '../KingPtGame';
import { KING_NEGATIVE_CONTRACTS, KING_TOTAL_NEGATIVE } from './kingContracts';
import { negativeTrickPenalty } from './kingScoring';

const NAMES = ['South', 'West', 'North', 'East'];

function engine(game: KingPtGame) {
  return game as unknown as { state: ReturnType<KingPtGame['getCurrentState']> };
}

function tableOf(game: KingPtGame) {
  const gameState = game.getCurrentState();
  return buildTableRenderModel({
    gameState,
    variant: 'king',
    rulesPresetId: 'king-pt-normal',
    localPlayerIndex: 0,
    usTeam: 1,
    themTeam: 2,
    boardFlow: resolveGameBoardFlow({
      variant: 'king',
      gameState,
      rulesPresetId: 'king-pt-normal'
    }),
    kingPt: getKingPtState(gameState)
  });
}

describe('F2.5A King dealing and negatives', () => {
  it('K-A01 K-A02 K-A03 K-A05 K-A09 K-A10 reveals K♥, deals once, and blocks play', () => {
    const game = new KingPtGame();
    const opened = game.initialize(NAMES, { localPlayerIndex: 0 });
    const reveal = getKingPtState(opened).kohReveal!;
    const koh = reveal.winnerIndex;
    expect(reveal.sequence[reveal.sequence.length - 1]).toMatchObject({
      playerIndex: koh,
      card: { rank: 'K', suit: 'hearts' }
    });
    expect(getKingPtState(opened).kohPlayerIndex).toBe(koh);
    expect(opened.players.every((player) => player.hand.length === 0)).toBe(true);
    expect(resolveGameBoardFlow({
      variant: 'king',
      gameState: opened,
      rulesPresetId: 'king-pt-normal'
    }).kind).toBe('king_koh_reveal');
    opened.players[0].hand = [{ id: 'x', rank: '2', suit: 'clubs' }];
    opened.currentPlayerIndex = 0;
    expect(game.canPlayCard(opened, 0, 0)).toBe(false);
    expect(tableOf(game).activeSeat).toBeNull();
    expect(tableOf(game).dealerSeat).toBe(opened.dealerIndex);

    game.confirmKohReveal();
    const dealt = game.getCurrentState();
    const ids = dealt.players.flatMap((player) => player.hand.map((card) => card.id));
    expect(ids).toHaveLength(52);
    expect(new Set(ids).size).toBe(52);
    expect(dealt.players.every((player) => player.hand.length === 13)).toBe(true);
    const before = ids.join(',');
    game.confirmKohReveal();
    const again = game.getCurrentState().players.flatMap((player) => player.hand.map((card) => card.id));
    expect(again.join(',')).toBe(before);

    const leader = gameLeader(koh, 0);
    expect(leader).toBe((koh + 2) % 4);
    expect(dealt.currentPlayerIndex).toBe(leader);
    expect(dealt.trickLeader).toBe(leader);
    expect(dealt.dealerIndex).toBe((leader + 3) % 4);
    expect(tableOf(game).activeSeat).toBe(leader);
    expect(tableOf(game).dealerSeat).toBe(dealt.dealerIndex);
    expect(tableOf(game).seats.filter((seat) => seat.isDealer).map((seat) => seat.index)).toEqual([
      dealt.dealerIndex
    ]);
  });

  it('K-A06 K-A18 K-A32 rotates the six negatives and then opens the first festa for the K♥ holder', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 1 });
    game.confirmKohReveal();
    const koh = 1;
    expect(getKingPtState(game.getCurrentState()).contract).toBe('no_tricks');
    expect(game.getCurrentState().currentPlayerIndex).toBe(gameLeader(koh, 0));

    for (let index = 0; index < 6; index++) {
      const state = game.getCurrentState();
      const king = getKingPtState(state);
      if (index < 6) {
        expect(king.gameIndex).toBe(index);
        expect(king.contract).toBe(KING_NEGATIVE_CONTRACTS[index].id);
        expect(state.currentPlayerIndex).toBe(gameLeader(koh, index));
        expect(state.dealerIndex).toBe((state.currentPlayerIndex + 3) % 4);
        expect(state.trumpSuit).toBeNull();
      }
      engine(game).state.waitingForRoundEnd = true;
      game.continueToNextRound(engine(game).state);
    }

    const festa = game.getCurrentState();
    const festaKing = getKingPtState(festa);
    expect(festaKing.gameIndex).toBe(6);
    expect(festaKing.contract).toBeNull();
    expect(festaKing.kohReveal).toBeNull();
    expect(festaKing.festaOwnerIndex).toBe(festaOwner(koh, 6));
    expect(festaKing.festaOwnerIndex).toBe(koh);
    expect(festa.players.every((player) => player.hand.length === 13)).toBe(true);
    expect(KING_NEGATIVE_CONTRACTS.reduce((sum, contract) => sum + contract.totalPoints, 0)).toBe(
      KING_TOTAL_NEGATIVE
    );
  });

  it('K-A11 K-A16 K-A19 K-A22 K-A23 assigns each negative penalty to the trick winner', () => {
    expect(negativeTrickPenalty('no_tricks', [], 1)).toBe(20);
    expect(negativeTrickPenalty('no_hearts', [{ id: 'h', rank: '2', suit: 'hearts' }, { id: 'c', rank: '3', suit: 'clubs' }], 1)).toBe(20);
    expect(negativeTrickPenalty('no_queens', [{ id: 'q', rank: 'Q', suit: 'spades' }], 1)).toBe(50);
    expect(negativeTrickPenalty('no_men', [{ id: 'j', rank: 'J', suit: 'clubs' }], 1)).toBe(30);
    expect(negativeTrickPenalty('no_men', [{ id: 'q', rank: 'Q', suit: 'clubs' }], 1)).toBe(0);
    expect(negativeTrickPenalty('no_king_hearts', [{ id: 'kh', rank: 'K', suit: 'hearts' }], 1)).toBe(160);
    expect(negativeTrickPenalty('no_last_two', [{ id: 'a', rank: 'A', suit: 'clubs' }], 11)).toBe(0);
    expect(negativeTrickPenalty('no_last_two', [{ id: 'a', rank: 'A', suit: 'clubs' }], 12)).toBe(90);
    expect(negativeTrickPenalty('no_last_two', [{ id: 'a', rank: 'A', suit: 'clubs' }], 13)).toBe(90);

    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0 });
    game.confirmKohReveal();
    const state = engine(game).state;
    state.waitingForRoundStart = false;
    state.currentPlayerIndex = 0;
    state.trickLeader = 0;
    state.currentTrick = [];
    state.players[0].hand = [{ id: 'c2', rank: '2', suit: 'clubs' }];
    state.players[1].hand = [{ id: 'cA', rank: 'A', suit: 'clubs' }];
    state.players[2].hand = [{ id: 'c3', rank: '3', suit: 'clubs' }];
    state.players[3].hand = [{ id: 'c4', rank: '4', suit: 'clubs' }];
    expect(game.playCard(state, 0, 0)).toBe(true);
    expect(game.playCard(state, 1, 0)).toBe(true);
    expect(game.playCard(state, 2, 0)).toBe(true);
    expect(game.playCard(state, 3, 0)).toBe(true);
    expect(state.lastTrickWinner).toBe(1);
    game.finishTrick(state);
    expect(getKingPtState(state).lastRoundDeltas).toEqual([0, -20, 0, 0]);
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.trickLeader).toBe(1);
  });

  it('K-A20 K-A24 K-A27 early end follows the contract, and other contracts may lead hearts', () => {
    const hearts = new KingPtGame();
    hearts.initialize(NAMES, { localPlayerIndex: 0 });
    hearts.confirmKohReveal();
    const heartsState = engine(hearts).state;
    const heartsKing = getKingPtState(heartsState);
    heartsKing.contract = 'no_hearts';
    heartsKing.gameIndex = 1;
    heartsKing.roundBreakdown.heartsTaken = [12, 0, 0, 0];
    heartsState.variantState = { ...heartsState.variantState, kingPt: heartsKing };
    heartsState.waitingForRoundStart = false;
    heartsState.waitingForTrickEnd = true;
    heartsState.nextTrickLeader = 2;
    heartsState.players[0].hand = [{ id: 'keep', rank: '2', suit: 'clubs' }];
    heartsState.currentTrick = [
      { id: 'h', rank: 'A', suit: 'hearts' },
      { id: 'c', rank: '2', suit: 'clubs' },
      { id: 'd', rank: '3', suit: 'diamonds' },
      { id: 's', rank: '4', suit: 'spades' }
    ];
    hearts.finishTrick(heartsState);
    expect(getKingPtState(heartsState).playerScores[2]).toBe(-20);
    expect(getKingPtState(heartsState).waitingForEarlyEnd).toBe(true);
    expect(getKingPtState(heartsState).gameHistory).toHaveLength(0);
    hearts.declineEarlyEnd();
    expect(getKingPtState(heartsState).scoringFrozen).toBe(true);
    heartsState.waitingForTrickEnd = true;
    heartsState.nextTrickLeader = 2;
    heartsState.currentTrick = [
      { id: 'h2', rank: 'K', suit: 'hearts' },
      { id: 'c2', rank: '5', suit: 'clubs' },
      { id: 'd2', rank: '6', suit: 'diamonds' },
      { id: 's2', rank: '7', suit: 'spades' }
    ];
    hearts.finishTrick(heartsState);
    expect(getKingPtState(heartsState).playerScores[2]).toBe(-20);

    const king = new KingPtGame();
    king.initialize(NAMES, { localPlayerIndex: 0 });
    king.confirmKohReveal();
    const kingState = engine(king).state;
    const kingPt = getKingPtState(kingState);
    kingPt.contract = 'no_king_hearts';
    kingPt.gameIndex = 4;
    kingState.variantState = { ...kingState.variantState, kingPt };
    kingState.waitingForRoundStart = false;
    kingState.waitingForTrickEnd = true;
    kingState.nextTrickLeader = 3;
    kingState.players[0].hand = [{ id: 'keep', rank: '2', suit: 'clubs' }];
    kingState.currentTrick = [
      { id: 'kh', rank: 'K', suit: 'hearts' },
      { id: 'c', rank: '2', suit: 'clubs' },
      { id: 'd', rank: '3', suit: 'diamonds' },
      { id: 's', rank: '4', suit: 'spades' }
    ];
    king.finishTrick(kingState);
    expect(getKingPtState(kingState).playerScores[3]).toBe(-160);
    expect(getKingPtState(kingState).waitingForEarlyEnd).toBe(true);
    king.acceptEarlyEnd();
    expect(getKingPtState(kingState).gameHistory).toHaveLength(1);
    expect(getKingPtState(kingState).playerScores[3]).toBe(-160);
    king.acceptEarlyEnd();
    king.finishTrick(kingState);
    expect(getKingPtState(kingState).playerScores[3]).toBe(-160);
    expect(getKingPtState(kingState).gameHistory).toHaveLength(1);

    const tricks = new KingPtGame();
    tricks.initialize(NAMES, { localPlayerIndex: 0 });
    tricks.confirmKohReveal();
    const tricksState = engine(tricks).state;
    tricksState.waitingForRoundStart = false;
    tricksState.waitingForTrickEnd = true;
    tricksState.nextTrickLeader = 0;
    tricksState.players[0].hand = [{ id: 'keep', rank: '2', suit: 'clubs' }];
    tricksState.currentTrick = [
      { id: '1', rank: '2', suit: 'clubs' },
      { id: '2', rank: '3', suit: 'clubs' },
      { id: '3', rank: '4', suit: 'clubs' },
      { id: '4', rank: '5', suit: 'clubs' }
    ];
    tricks.finishTrick(tricksState);
    expect(getKingPtState(tricksState).waitingForEarlyEnd).toBe(false);

    const queens = new KingPtGame();
    queens.initialize(NAMES, { localPlayerIndex: 0 });
    queens.confirmKohReveal();
    const queensState = engine(queens).state;
    const queensKing = getKingPtState(queensState);
    queensKing.contract = 'no_queens';
    queensKing.gameIndex = 2;
    queensState.variantState = { ...queensState.variantState, kingPt: queensKing };
    queensState.waitingForRoundStart = false;
    queensState.currentTrick = [];
    queensState.currentPlayerIndex = 0;
    queensState.players[0].hand = [
      { id: 'h', rank: 'A', suit: 'hearts' },
      { id: 'c', rank: '2', suit: 'clubs' }
    ];
    expect(queens.canPlayCard(queensState, 0, 0)).toBe(true);

    const last = new KingPtGame();
    last.initialize(NAMES, { localPlayerIndex: 0 });
    last.confirmKohReveal();
    const lastState = engine(last).state;
    const lastKing = getKingPtState(lastState);
    lastKing.contract = 'no_last_two';
    lastKing.gameIndex = 5;
    lastKing.trickNumber = 11;
    lastState.variantState = { ...lastState.variantState, kingPt: lastKing };
    lastState.waitingForRoundStart = false;
    lastState.waitingForTrickEnd = true;
    lastState.nextTrickLeader = 1;
    lastState.players[0].hand = [{ id: 'keep', rank: '2', suit: 'clubs' }];
    lastState.currentTrick = [
      { id: '1', rank: 'A', suit: 'clubs' },
      { id: '2', rank: 'K', suit: 'clubs' },
      { id: '3', rank: 'Q', suit: 'clubs' },
      { id: '4', rank: 'J', suit: 'clubs' }
    ];
    last.finishTrick(lastState);
    expect(getKingPtState(lastState).playerScores[1]).toBe(-90);
    expect(getKingPtState(lastState).waitingForEarlyEnd).toBe(false);
    expect(canKingEndRoundEarly(0, 'no_tricks', getKingPtState(lastState).roundBreakdown)).toBe(false);
    expect(canKingEndRoundEarly(3, 'no_men', { ...getKingPtState(lastState).roundBreakdown, menTaken: [8, 0, 0, 0] })).toBe(true);
    expect(canKingEndRoundEarly(2, 'no_queens', { ...getKingPtState(lastState).roundBreakdown, queensTaken: [4, 0, 0, 0] })).toBe(true);
  });

  it('K-A29 K-A30 K-A31 a second settlement does not score the same negative again', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0 });
    game.confirmKohReveal();
    const state = engine(game).state;
    state.waitingForRoundStart = false;
    state.waitingForTrickEnd = true;
    state.nextTrickLeader = 1;
    state.players.forEach((player) => {
      player.hand = [];
    });
    state.currentTrick = [
      { id: '1', rank: '2', suit: 'clubs' },
      { id: '2', rank: '3', suit: 'clubs' },
      { id: '3', rank: '4', suit: 'clubs' },
      { id: '4', rank: '5', suit: 'clubs' }
    ];
    game.finishTrick(state);
    expect(getKingPtState(state).playerScores).toEqual([0, -20, 0, 0]);
    expect(getKingPtState(state).gameHistory).toHaveLength(1);
    expect(state.waitingForRoundEnd).toBe(true);
    game.finishTrick(state);
    expect(getKingPtState(state).playerScores).toEqual([0, -20, 0, 0]);
    expect(getKingPtState(state).gameHistory).toHaveLength(1);
  });
});

function sequencedCards(start: number, count: number): Card[] {
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
  const suits = ['clubs', 'diamonds', 'hearts', 'spades'] as const;
  return Array.from({ length: count }, (_, offset) => {
    const n = start + offset;
    return { id: `c${n}`, rank: ranks[n % 13], suit: suits[n % 4] };
  });
}

describe('F2.5A King dealer and dealing', () => {
  it('deals clockwise after the dealer for every K♥ seat and rotates both phases', () => {
    let cursor = 0;
    const spy = vi.spyOn(Deck.prototype, 'deal').mockImplementation((count: number) => {
      const taken = sequencedCards(cursor, count);
      cursor += count;
      return taken;
    });
    try {
      for (const koh of [0, 1, 2, 3]) {
        cursor = 0;
        const game = new KingPtGame();
        game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: koh });
        cursor = 0;
        game.confirmKohReveal();
        const dealt = game.getCurrentState();
        const dealer = (koh + 1) % 4;
        const leader = (koh + 2) % 4;
        expect(dealt.dealerIndex).toBe(dealer);
        expect(dealt.currentPlayerIndex).toBe(leader);
        expect(dealt.trickLeader).toBe(leader);
        const first = (dealer + 1) % 4;
        expect(first).toBe(leader);
        const ids = dealt.players.flatMap((player) => player.hand.map((card) => card.id));
        expect(new Set(ids).size).toBe(52);
        for (let n = 0; n < 52; n++) {
          const seat = (first + n) % 4;
          expect(dealt.players[seat].hand.some((card) => card.id === `c${n}`)).toBe(true);
        }
        expect(dealt.players[dealer].hand.some((card) => card.id === 'c51')).toBe(true);
        const view = tableOf(game);
        expect(view.dealerSeat).toBe(dealer);
        expect(view.activeSeat).toBe(leader);
        expect(view.seats.filter((seat) => seat.isDealer).map((seat) => seat.index)).toEqual([dealer]);

        const before = ids.join(',');
        game.confirmKohReveal();
        expect(game.getCurrentState().players.flatMap((player) => player.hand.map((card) => card.id)).join(',')).toBe(before);

        for (let index = 0; index < 6; index++) {
          const state = game.getCurrentState();
          expect(state.dealerIndex).toBe((koh + 1 + index) % 4);
          expect(state.currentPlayerIndex).toBe((koh + 2 + index) % 4);
          expect(tableOf(game).dealerSeat).toBe(state.dealerIndex);
          engine(game).state.waitingForRoundEnd = true;
          cursor = 0;
          game.continueToNextRound(engine(game).state);
        }

        for (let festa = 0; festa < 4; festa++) {
          const state = game.getCurrentState();
          const king = getKingPtState(state);
          const owner = (koh + festa) % 4;
          const festaDealer = (owner + 3) % 4;
          expect(king.gameIndex).toBe(6 + festa);
          expect(king.festaOwnerIndex).toBe(owner);
          expect(state.dealerIndex).toBe(festaDealer);
          expect(state.players.every((player) => player.hand.length === 13)).toBe(true);
          const festaFirst = (festaDealer + 1) % 4;
          for (let n = 0; n < 52; n++) {
            const seat = (festaFirst + n) % 4;
            expect(state.players[seat].hand.some((card) => card.id === `c${n}`)).toBe(true);
          }
          expect(state.players[festaDealer].hand.some((card) => card.id === 'c51')).toBe(true);
          const festaView = tableOf(game);
          expect(festaView.dealerSeat).toBe(festaDealer);
          expect(festaView.variantUi.king?.festaOwnerIndex).toBe(owner);
          if (festa < 3) {
            engine(game).state.waitingForRoundEnd = true;
            cursor = 0;
            game.continueToNextRound(engine(game).state);
          }
        }
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('a chosen festa opener does not move the dealer or deal again', () => {
    const game = new KingPtGame();
    game.initialize(NAMES, { localPlayerIndex: 0, kohPlayerIndex: 0 });
    game.confirmKohReveal();
    const state = engine(game).state;
    const ids = state.players.map((player) => player.hand.map((card) => card.id).join(','));
    const dealer = state.dealerIndex;
    const king = getKingPtState(state);
    king.gameIndex = 6;
    king.festaMode = 'positive';
    king.waitingForFestaSetup = true;
    king.festaOwnerIndex = 0;
    state.variantState = { ...state.variantState, kingPt: king };
    const chosen = (dealer + 2) % 4;
    game.setupFesta(null, true, chosen);
    const after = game.getCurrentState();
    expect(after.dealerIndex).toBe(dealer);
    expect(after.currentPlayerIndex).toBe(chosen);
    expect(after.trickLeader).toBe(chosen);
    expect(after.players.map((player) => player.hand.map((card) => card.id).join(','))).toEqual(ids);
    expect(tableOf(game).dealerSeat).toBe(dealer);
  });
});
