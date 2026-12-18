import {
  applyDevFestaFixture,
  assertJumpTargetsFesta,
  expectedFestaOwnerForGame,
  festaGameNumberToIndex,
  formatDevKingFestaBadge,
  isKingDevJumpEnabled,
  parseDevKingFestaParams,
  DevFestaSceneId,
  DevKingFestaJump
} from './kingFestaJump';
import { isMandatoryKingSale } from '../models/games/king/kingAuction';
import {
  resolveBuyerModalityAvailability,
  resolveFallbackActionsAvailability,
  resolveNegotiationOwnerActionsAvailability
} from '../models/games/king/kingFestaActionAvailability';
import { KingPtGame, getKingPtState } from '../models/games/KingPtGame';
import { KingGame } from '../models/games/KingGame';

const NAMES = ['P1', 'P2', 'P3', 'P4'];

describe('kingFestaJump (DEV)', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  describe('parseDevKingFestaParams', () => {
    it('parses festa 7–10 with default auction', () => {
      process.env.NODE_ENV = 'development';
      expect(parseDevKingFestaParams('?devKingFesta=7')).toEqual({
        festaGameNumber: 7,
        festaPhase: 'auction',
        liveAuction: false
      });
      expect(parseDevKingFestaParams('devKingFesta=10&festaPhase=setup')).toEqual({
        festaGameNumber: 10,
        festaPhase: 'setup',
        liveAuction: false
      });
      expect(parseDevKingFestaParams('?devKingFesta=7&devKingFestaLive=1')).toEqual({
        festaGameNumber: 7,
        festaPhase: 'auction',
        liveAuction: true
      });
    });

    it('ignores invalid query silently', () => {
      process.env.NODE_ENV = 'development';
      expect(parseDevKingFestaParams('?devKingFesta=6')).toBeNull();
      expect(parseDevKingFestaParams('?devKingFesta=11')).toBeNull();
      expect(parseDevKingFestaParams('?devKingFesta=foo')).toBeNull();
      expect(parseDevKingFestaParams('?devKingFesta=7&festaPhase=nope')).toBeNull();
      expect(parseDevKingFestaParams('')).toBeNull();
    });

    it('production ignores dev jump', () => {
      process.env.NODE_ENV = 'production';
      expect(isKingDevJumpEnabled()).toBe(false);
      expect(parseDevKingFestaParams('?devKingFesta=7')).toBeNull();
    });
  });

  describe('applyDevFestaFixture owners', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'development';
    });

    it.each([
      [7, 0],
      [8, 1],
      [9, 2],
      [10, 3]
    ] as const)('Festa %i → owner Player %i', (festaGameNumber, ownerIndex) => {
      expect(expectedFestaOwnerForGame(festaGameNumber)).toBe(ownerIndex);
      const game = new KingPtGame();
      const jump: DevKingFestaJump = { festaGameNumber, festaPhase: 'auction' };
      expect(assertJumpTargetsFesta(jump)).toBe(true);

      const state = game.applyDevFestaFixture(NAMES, jump, { localPlayerIndex: 0 });
      const king = getKingPtState(state);

      expect(king.gameIndex).toBe(festaGameNumberToIndex(festaGameNumber));
      expect(king.festaOwnerIndex).toBe(ownerIndex);
      expect(king.festaPhase).toBe('auction');
      expect(king.phase).toBe('festa_setup');
      expect(state.waitingForRoundStart).toBe(true);
      expect(state.players.every((p) => p.hand.length === 13)).toBe(true);
      expect(king.auctionOrder).toHaveLength(3);
      expect(king.pauseFestaAiForDev).toBe(true);
    });

    it('auction is not drained immediately with DEV pause', () => {
      const game = new KingPtGame();
      const state = game.applyDevFestaFixture(
        NAMES,
        { festaGameNumber: 7, festaPhase: 'auction' },
        { localPlayerIndex: 0 }
      );
      const before = getKingPtState(state);
      expect(before.festaPhase).toBe('auction');
      expect(before.auctionTurnIndex).toBe(0);
      expect(before.bestBid).toBeNull();

      const acted = game.tickFestaAi();
      expect(acted).toBe(false);
      const after = getKingPtState(game.getCurrentState());
      expect(after.festaPhase).toBe('auction');
      expect(after.auctionTurnIndex).toBe(0);
      expect(after.bestBid).toBeNull();
      expect(Object.keys(after.auctionPlayerActions)).toHaveLength(0);
    });

    it('creates valid playable festa state via KingGame facade', () => {
      const facade = new KingGame();
      const state = applyDevFestaFixture(
        facade,
        NAMES,
        { festaGameNumber: 8, festaPhase: 'auction' },
        { localPlayerIndex: 0, rulesPresetId: 'king-pt-normal' }
      );
      expect(state).not.toBeNull();
      const king = getKingPtState(state!);
      expect(king.festaOwnerIndex).toBe(1);
      expect(king.playerScores).toEqual([-180, 60, -120, 240]);
      expect(state!.isGameOver).toBe(false);
      expect(state!.variant).toBe('king');
    });

    it('negotiation / setup fixtures stay valid', () => {
      const game = new KingPtGame();
      const neg = getKingPtState(
        game.applyDevFestaFixture(NAMES, { festaGameNumber: 7, festaPhase: 'negotiation' })
      );
      expect(neg.festaPhase).toBe('negotiation');
      expect(neg.bestBid).not.toBeNull();
      expect(neg.pauseFestaAiForDev).toBeFalsy();

      const setup = getKingPtState(
        game.applyDevFestaFixture(NAMES, { festaGameNumber: 9, festaPhase: 'setup' })
      );
      expect(setup.festaPhase).toBe('setup');
      expect(setup.waitingForFestaSetup).toBe(true);
      expect(setup.activeContract).not.toBeNull();
    });
  });

  it('live auction jump does not set DEV pause', () => {
    process.env.NODE_ENV = 'development';
    const game = new KingPtGame();
    const state = game.applyDevFestaFixture(
      NAMES,
      { festaGameNumber: 7, festaPhase: 'auction', liveAuction: true },
      { localPlayerIndex: 0 }
    );
    expect(getKingPtState(state).pauseFestaAiForDev).toBeFalsy();
    expect(game.tickFestaAi()).toBe(true);
    const after = getKingPtState(game.getCurrentState());
    expect(after.auctionTurnIndex).toBe(1);
    expect(after.waitingForAuctionContinue).toBe(true);
    expect(game.tickFestaAi()).toBe(false);
  });

  it('author scenes land on the real festa controls', () => {
    process.env.NODE_ENV = 'development';
    const scenes: DevFestaSceneId[] = ['v01', 'v02', 'v03', 'v04', 'v05', 'v05n', 'v06', 'v07a', 'v07b', 'v08', 'v09'];
    for (const id of scenes) {
      const jump = parseDevKingFestaParams(`?devFestaScene=${id}`);
      expect(jump?.devScene?.id).toBe(id);
      const game = new KingPtGame();
      const state = game.applyDevFestaFixture(NAMES, jump!, { localPlayerIndex: 0 });
      const king = getKingPtState(state);
      expect(state.players[0].type).toBe('human');
      expect(state.players.every((player) => player.hand.length === 13)).toBe(true);
      if (id === 'v01') {
        expect(king.festaPhase).toBe('auction');
        expect(king.festaOwnerIndex).toBe(3);
        expect(king.currentBidder).toBe(0);
        expect(king.bestBid).toBeNull();
        expect(king.pauseFestaAiForDev).toBeFalsy();
      }
      if (id === 'v02') {
        expect(king.festaPhase).toBe('negotiation');
        expect(king.festaOwnerIndex).toBe(0);
        expect(king.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 5 });
        expect(resolveNegotiationOwnerActionsAvailability(false, king.bestBid).reject.enabled).toBe(true);
      }
      if (id === 'v03' || id === 'v04' || id === 'v05n' || id === 'v06') {
        expect(king.festaPhase).toBe('modality');
        expect(king.festaOwnerIndex).toBe(1);
        expect(king.activeContract?.bidderIndex).toBe(0);
        expect(king.festaMode).toBeNull();
      }
      if (id === 'v03') expect(king.activeContract).toMatchObject({ bidType: 'positive', amount: 5 });
      if (id === 'v04') expect(king.activeContract).toMatchObject({ bidType: 'null', amount: 2 });
      if (id === 'v05') {
        expect(king.bestBid).toMatchObject({ bidType: 'positive', amount: 8 });
        expect(isMandatoryKingSale(king.bestBid)).toBe(true);
        expect(resolveNegotiationOwnerActionsAvailability(false, king.bestBid).reject.enabled).toBe(false);
      }
      if (id === 'v05n') {
        expect(resolveBuyerModalityAvailability(king.activeContract!).nulos.enabled).toBe(false);
        expect(resolveBuyerModalityAvailability(king.activeContract!).fourByThree.enabled).toBe(true);
      }
      if (id === 'v06') {
        expect(king.activeContract).toMatchObject({ bidType: 'null', amount: 3 });
        expect(king.playerScores).toEqual([0, 0, 0, 0]);
        expect(resolveBuyerModalityAvailability(king.activeContract!).fourByThree.enabled).toBe(true);
      }
      if (id === 'v07a' || id === 'v07b') {
        expect(king.festaPhase).toBe('fallback');
        expect(king.waitingForFallback).toBe(true);
        expect(king.festaOwnerIndex).toBe(0);
        expect(king.activeContract).toBeNull();
      }
      if (id === 'v07a') {
        expect(resolveFallbackActionsAvailability(king.bestBid, 'pt', king.highestEquivalentValue).fourByThree.enabled).toBe(true);
      }
      if (id === 'v07b') {
        expect(resolveFallbackActionsAvailability(king.bestBid, 'pt', king.highestEquivalentValue).fourByThree.enabled).toBe(false);
      }
      if (id === 'v08' || id === 'v09') {
        expect(king.auctionHistory.length).toBeGreaterThanOrEqual(10);
        expect(king.auctionHistory.some((entry) => entry.action === 'pass')).toBe(true);
        expect(king.auctionHistory.some((entry) => entry.bidType === 'null')).toBe(true);
        expect(king.bestBid).toEqual({ bidderIndex: 3, bidType: 'null', amount: 3 });
        expect(king.pauseFestaAiForDev).toBe(true);
      }
      if (id === 'v08') expect(king.festaPhase).toBe('auction_result');
      if (id === 'v09') expect(king.festaPhase).toBe('negotiation');
    }
    expect(parseDevKingFestaParams('?devFestaScene=nope')).toBeNull();
  });

  it('V02 shows the refusal and the accepted request without opening history', () => {
    process.env.NODE_ENV = 'development';
    const jump = parseDevKingFestaParams('?devFestaScene=v02');
    const game = new KingPtGame();
    game.applyDevFestaFixture(NAMES, jump!, { localPlayerIndex: 0 });
    expect(game.getCurrentState().players[1].type).toBe('ai');

    game.declareEightOrNulls();
    const refused = getKingPtState(game.getCurrentState());
    expect(refused.eightOrNullsPending).toBe(false);
    expect(refused.festaPhase).toBe('negotiation');
    expect(refused.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 5 });
    expect(refused.activeContract).toBeNull();
    expect(refused.negotiationLines.map((line) => line.kind)).toEqual(['eight_or_nulls', 'refuses']);

    game.requestHigherBid('positive', 6);
    const agreed = getKingPtState(game.getCurrentState());
    expect(agreed.festaPhase).toBe('negotiation');
    expect(agreed.bestBid).toEqual({ bidderIndex: 1, bidType: 'positive', amount: 6 });
    expect(agreed.activeContract).toBeNull();
    expect(agreed.negotiationLines.map((line) => line.kind)).toEqual(['ask', 'accepts_request']);
    expect(resolveNegotiationOwnerActionsAvailability(false, agreed.bestBid).accept.enabled).toBe(true);
    expect(resolveNegotiationOwnerActionsAvailability(false, agreed.bestBid).askMore.enabled).toBe(true);
  });

  it('formats DEV badge', () => {
    expect(formatDevKingFestaBadge({ festaGameNumber: 7, festaPhase: 'auction' })).toBe(
      'DEV · King Festa 7 · auction'
    );
    expect(
      formatDevKingFestaBadge({ festaGameNumber: 7, festaPhase: 'auction', liveAuction: true })
    ).toBe('DEV · King Festa 7 · auction · live');
  });

  it('production applyDevFestaFixture falls back to normal init', () => {
    process.env.NODE_ENV = 'production';
    const game = new KingPtGame();
    const state = game.applyDevFestaFixture(NAMES, { festaGameNumber: 7, festaPhase: 'auction' });
    const king = getKingPtState(state);
    expect(king.phase).toBe('koh_reveal');
    expect(king.gameIndex).toBe(0);
    expect(king.pauseFestaAiForDev).toBeUndefined();
  });
});