import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { RULES_PRESETS } from '../../constants/rulesPresets';
import { Card } from '../../types/game';
import { Deck } from '../Deck';
import { buildTableRenderModel } from '../../table/buildTableRenderModel';
import { resolveGameBoardFlow } from '../../utils/gameFlowOrchestrator';
import { SpadesGame, SpadesVariantState, getSpadesState } from './SpadesGame';

const NAMES = ['South', 'West', 'North', 'East'];

function spadesOf(game: SpadesGame): SpadesVariantState {
  return (game as unknown as { state: { variantState?: { spades?: SpadesVariantState } } }).state
    .variantState!.spades!;
}

function engine(game: SpadesGame) {
  return game as unknown as {
    state: ReturnType<SpadesGame['getCurrentState']>;
    endRound: (s: ReturnType<SpadesGame['getCurrentState']>) => void;
  };
}

function fixedDeck(): Card[] {
  const suits = ['clubs', 'diamonds', 'hearts', 'spades'] as const;
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
  const cards: Card[] = [];
  for (const suit of suits) {
    for (const rank of ranks) cards.push({ id: `${suit}-${rank}`, suit, rank });
  }
  return cards;
}

function auctionView(game: SpadesGame) {
  const gameState = game.getCurrentState();
  return buildTableRenderModel({
    gameState,
    variant: 'spades',
    localPlayerIndex: 0,
    usTeam: 1,
    themTeam: 2,
    boardFlow: resolveGameBoardFlow({ variant: 'spades', gameState }),
    spadesState: getSpadesState(gameState)
  });
}

describe('F2.4C Spades', () => {
  it('deals 52 unique cards, 13 each, from the dealer’s left', () => {
    const cards = fixedDeck();
    let cursor = 0;
    const spy = vi.spyOn(Deck.prototype, 'deal').mockImplementation((count: number) => {
      const taken = cards.slice(cursor, cursor + count);
      cursor += count;
      return taken;
    });
    try {
      for (const opening of [0, 0.25, 0.5, 0.75]) {
        cursor = 0;
        const game = new SpadesGame(() => opening);
        const dealt = game.initialize(NAMES, {});
        const dealer = dealt.dealerIndex;
        const first = (dealer + 1) % 4;
        expect(dealer).toBe(Math.floor(opening * 4));
        expect(dealt.players.every((player) => player.hand.length === 13)).toBe(true);
        for (let n = 0; n < 52; n++) {
          const seat = (first + n) % 4;
          expect(dealt.players[seat].hand.some((card) => card.id === cards[n].id)).toBe(true);
        }
        expect(dealt.players[dealer].hand.some((card) => card.id === cards[51].id)).toBe(true);
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('draws each opening dealer, bids to the left, and rotates through four hands', () => {
    for (const opening of [0, 0.25, 0.5, 0.75]) {
      const game = new SpadesGame(() => opening);
      const first = game.initialize(NAMES, {});
      const dealer0 = first.dealerIndex;
      const bidder0 = (dealer0 + 1) % 4;
      expect(spadesOf(game).bidLeaderIndex).toBe(bidder0);
      expect(spadesOf(game).currentBidderIndex).toBe(bidder0);
      expect(first.currentPlayerIndex).toBe(bidder0);
      expect(first.trickLeader).toBe(bidder0);
      const duringBids = auctionView(game);
      expect(duringBids.dealerSeat).toBe(dealer0);
      expect(duringBids.seats.filter((seat) => seat.isDealer).map((seat) => seat.index)).toEqual([dealer0]);
      expect(duringBids.activeSeat).toBe(bidder0);
      expect(duringBids.leaderSeat).toBe(bidder0);

      expect(game.submitBid((bidder0 + 1) % 4, 1, 'normal')).toBe(false);
      for (let step = 0; step < 4; step++) {
        const seat = (bidder0 + step) % 4;
        expect(spadesOf(game).currentBidderIndex).toBe(seat);
        expect(game.submitBid(seat, step, 'normal')).toBe(true);
      }
      const opened = game.getCurrentState();
      expect(opened.currentPlayerIndex).toBe(bidder0);
      expect(opened.trickLeader).toBe(bidder0);
      expect(auctionView(game).activeSeat).toBe(bidder0);
      expect(auctionView(game).leaderSeat).toBe(bidder0);

      let dealer = dealer0;
      for (let hand = 0; hand < 4; hand++) {
        const internal = engine(game);
        internal.state.waitingForRoundEnd = true;
        internal.state.waitingForGameStart = false;
        internal.state.isGameOver = false;
        game.continueToNextRound(internal.state);
        dealer = (dealer + 1) % 4;
        const next = game.getCurrentState();
        expect(next.dealerIndex).toBe(dealer);
        expect(spadesOf(game).bidLeaderIndex).toBe((dealer + 1) % 4);
        expect(next.currentPlayerIndex).toBe((dealer + 1) % 4);
        expect(auctionView(game).dealerSeat).toBe(dealer);
        expect(auctionView(game).activeSeat).toBe((dealer + 1) % 4);
      }
      expect(game.getCurrentState().dealerIndex).toBe(dealer0);
    }
  });

  it('rejects a bid outside the integers 0–13 without changing the auction', () => {
    const game = new SpadesGame(() => 0);
    game.initialize(NAMES, {});
    const bidder = spadesOf(game).currentBidderIndex;
    const before = JSON.stringify(game.getCurrentState().variantState);
    const rejected = [-1, 14, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, '4', null, undefined, {}];
    for (const bid of rejected) {
      expect(game.submitBid(bidder, bid as number, 'normal')).toBe(false);
    }
    expect(game.submitBid(bidder, 0, 'nil')).toBe(false);
    expect(game.submitBid(bidder, 4, 'blindNil')).toBe(false);
    expect(JSON.stringify(game.getCurrentState().variantState)).toBe(before);
    expect(spadesOf(game).currentBidderIndex).toBe(bidder);
    expect(spadesOf(game).team1Bid).toBe(0);
    expect(spadesOf(game).team2Bid).toBe(0);

    expect(game.submitBid(bidder, 0, 'normal')).toBe(true);
    expect(spadesOf(game).playerBids[bidder]).toBe(0);
    expect(spadesOf(game).playerBidTypes[bidder]).toBe('normal');
    expect(game.submitBid(bidder, 13, 'normal')).toBe(false);
    const nextBidder = spadesOf(game).currentBidderIndex;
    expect(game.submitBid(nextBidder, 13, 'normal')).toBe(true);
    expect(spadesOf(game).playerBids[nextBidder]).toBe(13);

    const nil = new SpadesGame(() => 0);
    nil.initialize(NAMES, { rulesPresetId: 'spades-pt-nil' });
    const nilBidder = spadesOf(nil).currentBidderIndex;
    expect(nil.submitBid(nilBidder, 3, 'nil')).toBe(false);
    expect(nil.submitBid(nilBidder, 3, 'blindNil')).toBe(false);
    expect(spadesOf(nil).playerBids[nilBidder]).toBeNull();
    expect(nil.submitBid(nilBidder, 0, 'blindNil')).toBe(true);
    expect(spadesOf(nil).playerBidTypes[nilBidder]).toBe('blindNil');
    expect(spadesOf(nil).playerBids[nilBidder]).toBe(0);

    const numeric = new SpadesGame(() => 0);
    numeric.initialize(NAMES, { rulesPresetId: 'spades-pt-nil' });
    const numericBidder = spadesOf(numeric).currentBidderIndex;
    expect(numeric.declineBlindNil(numericBidder)).toBe(true);
    expect(numeric.submitBid(numericBidder, 0, 'normal')).toBe(true);
    expect(spadesOf(numeric).playerBidTypes[numericBidder]).toBe('normal');

    const madeNil = new SpadesGame(() => 0);
    madeNil.initialize(NAMES, { rulesPresetId: 'spades-pt-nil' });
    const madeBidder = spadesOf(madeNil).currentBidderIndex;
    expect(madeNil.declineBlindNil(madeBidder)).toBe(true);
    expect(madeNil.submitBid(madeBidder, 0, 'nil')).toBe(true);
    expect(spadesOf(madeNil).playerBidTypes[madeBidder]).toBe('nil');
  });

  it('states the approved dealer, bid and closed-spades rules in PT and EN', () => {
    const official = readFileSync(resolve(process.cwd(), '../docs/rules/spades.md'), 'utf8');
    expect(official).toContain('à esquerda do distribuidor');
    expect(official).toContain('abre a primeira vaza');
    expect(official).toContain('não se pode sair a Espadas');
    expect(official).toContain('só tiver Espadas');
    expect(official).not.toContain('1.º bidder por sorteio');

    for (const id of ['spades-pt-normal', 'spades-pt-nil'] as const) {
      const preset = RULES_PRESETS[id];
      const text = [...preset.bullets, ...preset.bulletsPt].join('\n');
      expect(text).toMatch(/left/i);
      expect(text).toMatch(/esquerda/);
      expect(text).toMatch(/closed|fechadas/i);
      expect(text).toMatch(/rejected|recusado/);
      expect(text).not.toMatch(/first bidder drawn|por sorteio/);
    }
  });

  it('P10 P12 P14 a bid is accepted once, and a spade lead is legal only when broken or forced', () => {
    const game = new SpadesGame();
    game.initialize(NAMES, {});
    const bidder = spadesOf(game).currentBidderIndex;
    expect(game.submitBid(bidder, 3, 'normal')).toBe(true);
    expect(game.submitBid(bidder, 4, 'normal')).toBe(false);
    expect(spadesOf(game).playerBids[bidder]).toBe(3);

    const internal = engine(game);
    internal.state.waitingForRoundStart = false;
    spadesOf(game).waitingForBids = false;
    spadesOf(game).playerBids = [3, 3, 3, 3];
    spadesOf(game).spadesBroken = false;
    internal.state.currentTrick = [];
    internal.state.currentPlayerIndex = 0;
    internal.state.players[0].hand = [
      { id: 's2', rank: '2', suit: 'spades' },
      { id: 'c5', rank: '5', suit: 'clubs' }
    ];
    expect(game.canPlayCard(internal.state, 0, 0)).toBe(false);
    internal.state.players[0].hand = [{ id: 's2', rank: '2', suit: 'spades' }];
    expect(game.canPlayCard(internal.state, 0, 0)).toBe(true);
  });

  it('P08 P24 P27 P28 P29 nil, blind nil, and a normal zero score apart, and special tricks stay in the team', () => {
    const made = new SpadesGame();
    made.initialize(NAMES, { rulesPresetId: 'spades-pt-nil' });
    const madeEngine = engine(made);
    const madeSpades = spadesOf(made);
    madeSpades.playerBidTypes = ['nil', 'normal', 'normal', 'normal'];
    madeSpades.playerBids = [0, 3, 0, 3];
    madeSpades.team1Bid = 0;
    madeSpades.team2Bid = 6;
    madeSpades.team1Tricks = 4;
    madeSpades.team2Tricks = 9;
    madeSpades.playerTricks = [0, 4, 4, 5];
    madeEngine.endRound(madeEngine.state);
    expect(madeEngine.state.scores.team1).toBe(104);
    expect(spadesOf(made).team1Bags).toBe(4);

    const zero = new SpadesGame();
    zero.initialize(NAMES, {});
    const zeroEngine = engine(zero);
    const zeroSpades = spadesOf(zero);
    zeroSpades.playerBidTypes = ['normal', 'normal', 'normal', 'normal'];
    zeroSpades.team1Bid = 0;
    zeroSpades.team2Bid = 4;
    zeroSpades.team1Tricks = 0;
    zeroSpades.team2Tricks = 13;
    zeroEngine.endRound(zeroEngine.state);
    expect(zeroEngine.state.scores.team1).toBe(0);

    const combined = new SpadesGame();
    combined.initialize(NAMES, { rulesPresetId: 'spades-pt-nil' });
    const combinedEngine = engine(combined);
    const combinedSpades = spadesOf(combined);
    combinedSpades.playerBidTypes = ['nil', 'normal', 'blindNil', 'normal'];
    combinedSpades.playerTricks = [0, 3, 1, 9];
    combinedSpades.team1Bid = 0;
    combinedSpades.team2Bid = 3;
    combinedSpades.team1Tricks = 1;
    combinedSpades.team2Tricks = 12;
    combinedEngine.endRound(combinedEngine.state);
    expect(combinedEngine.state.scores.team1).toBe(1 + 100 - 200);
    expect(spadesOf(combined).team1Bags).toBe(1);
  });

  it('P23 P30 two bag penalties apply once, and a second settlement does not score again', () => {
    const game = new SpadesGame();
    game.initialize(NAMES, {});
    const internal = engine(game);
    const spades = spadesOf(game);
    spades.team1Bid = 4;
    spades.team2Bid = 4;
    spades.team1Tricks = 13;
    spades.team2Tricks = 0;
    spades.team1Bags = 11;
    internal.endRound(internal.state);
    expect(internal.state.scores.team1).toBe(40 + 9 - 200);
    expect(spadesOf(game).team1Bags).toBe(0);
    const total = internal.state.gameScore.team1;
    internal.endRound(internal.state);
    expect(internal.state.gameScore.team1).toBe(total);
    expect(internal.state.scores.team1).toBe(40 + 9 - 200);
  });

  it('P35 P36 a 500 tie stays open and a later hand can decide it', () => {
    const game = new SpadesGame();
    game.initialize(NAMES, {});
    const internal = engine(game);
    internal.state.gameScore = { team1: 490, team2: 490 };
    spadesOf(game).team1Bid = 2;
    spadesOf(game).team2Bid = 2;
    spadesOf(game).team1Tricks = 2;
    spadesOf(game).team2Tricks = 2;
    internal.endRound(internal.state);
    expect(internal.state.isGameOver).toBe(false);
    expect(internal.state.matchResult).toBeNull();
    expect(internal.state.gameScore).toEqual({ team1: 510, team2: 510 });
    internal.endRound(internal.state);
    expect(internal.state.gameScore).toEqual({ team1: 510, team2: 510 });

    game.continueToNextRound(internal.state);
    const later = engine(game);
    later.state.gameScore = { team1: 510, team2: 510 };
    spadesOf(game).team1Bid = 1;
    spadesOf(game).team2Bid = 1;
    spadesOf(game).team1Tricks = 1;
    spadesOf(game).team2Tricks = 0;
    later.endRound(later.state);
    expect(later.state.isGameOver).toBe(true);
    expect(later.state.winner).toBe(1);
    expect(later.state.matchResult).toEqual({ kind: 'team', winnerTeam: 1, draw: false });
  });
});
