import {
  fourByThreeDisabledReason,
  resolveFallbackActionsAvailability,
  resolveFestaSheetChromeDensity,
  resolveKingFestaUiView,
  resolveNegotiationOwnerActionsAvailability,
  setupShowsNegotiationActions,
  KingFestaUiState
} from './kingFestaActionAvailability';
import { KingBid } from './kingContracts';

function baseKing(overrides: Partial<KingFestaUiState> = {}): KingFestaUiState {
  return {
    festaPhase: 'negotiation',
    festaOwnerIndex: 0,
    benefitOwnerIndex: 0,
    auctionOrder: [1, 2, 3],
    auctionTurnIndex: 0,
    bestBid: { bidderIndex: 1, bidType: 'positive', amount: 3 },
    requestedBid: null,
    eightOrNullsPending: false,
    eightOrNullsTarget: null,
    waitingForFallback: false,
    waitingForFestaSetup: false,
    ...overrides
  };
}

const weakBid: KingBid = { bidderIndex: 1, bidType: 'positive', amount: 3 };
const strongBid: KingBid = { bidderIndex: 1, bidType: 'positive', amount: 5 };

describe('kingFestaActionAvailability', () => {
  describe('resolveKingFestaUiView', () => {
    it('negotiation normal → owner sees negotiation actions', () => {
      expect(resolveKingFestaUiView(baseKing(), 0)).toBe('negotiation_owner');
      expect(resolveKingFestaUiView(baseKing(), 2)).toBe('spectator_waiting');
    });

    it('eight-or-nulls pending: owner waits, target responds', () => {
      const pending = baseKing({
        eightOrNullsPending: true,
        eightOrNullsTarget: 1
      });
      expect(resolveKingFestaUiView(pending, 0)).toBe('eight_waiting');
      expect(resolveKingFestaUiView(pending, 1)).toBe('eight_respond');
      expect(resolveKingFestaUiView(pending, 2)).toBe('eight_waiting');
    });

    it('fallback owner view', () => {
      expect(
        resolveKingFestaUiView(
          baseKing({
            festaPhase: 'fallback',
            waitingForFallback: true,
            bestBid: strongBid
          }),
          0
        )
      ).toBe('fallback_owner');
    });

    it('setup owner — no negotiation sheet', () => {
      const setup = baseKing({
        festaPhase: 'setup',
        waitingForFestaSetup: true,
        bestBid: null
      });
      expect(resolveKingFestaUiView(setup, 0)).toBe('setup_owner');
      expect(setupShowsNegotiationActions(resolveKingFestaUiView(setup, 0))).toBe(false);
    });

    it('auction turn vs waiting', () => {
      const auction = baseKing({
        festaPhase: 'auction',
        bestBid: null
      });
      expect(resolveKingFestaUiView(auction, 1)).toBe('auction_turn');
      expect(resolveKingFestaUiView(auction, 0)).toBe('auction_waiting');
    });

    it('standing leader is not shown an auction turn', () => {
      const auction = baseKing({
        festaPhase: 'auction',
        currentBidder: 1,
        bestBid: { bidderIndex: 1, bidType: 'positive', amount: 4 }
      });
      expect(resolveKingFestaUiView(auction, 1)).toBe('auction_waiting');
      expect(resolveKingFestaUiView(auction, 2)).toBe('auction_waiting');
    });

    it('waitingForAuctionContinue shows Continuar sheet for all seats', () => {
      const waiting = baseKing({
        festaPhase: 'auction',
        bestBid: { bidderIndex: 1, bidType: 'positive', amount: 2 },
        waitingForAuctionContinue: true,
        auctionTurnIndex: 1
      });
      expect(resolveKingFestaUiView(waiting, 0)).toBe('auction_continue');
      expect(resolveKingFestaUiView(waiting, 1)).toBe('auction_continue');
      expect(resolveKingFestaUiView(waiting, 2)).toBe('auction_continue');
    });

    it('auction_result is distinct from negotiation', () => {
      const result = baseKing({
        festaPhase: 'auction_result',
        bestBid: { bidderIndex: 1, bidType: 'positive', amount: 5 },
        waitingForAuctionContinue: true
      });
      expect(resolveKingFestaUiView(result, 0)).toBe('auction_result');
      expect(resolveKingFestaUiView(result, 1)).toBe('auction_result');
    });
  });

  describe('fallback 4×3×3', () => {
    it('enabled when bid is weak / missing', () => {
      const weak = resolveFallbackActionsAvailability(weakBid, 'pt');
      expect(weak.fourByThree.enabled).toBe(true);
      expect(weak.fourByThree.disabledReason).toBeUndefined();
      expect(resolveFallbackActionsAvailability(null, 'pt').fourByThree.enabled).toBe(true);
    });

    it('disabled with reason when bid is not weak', () => {
      const strong = resolveFallbackActionsAvailability(strongBid, 'pt');
      expect(strong.fourByThree.enabled).toBe(false);
      expect(strong.fourByThree.disabledReason).toBe(fourByThreeDisabledReason('pt'));
      expect(strong.trump.enabled).toBe(true);
      expect(strong.nulos.enabled).toBe(true);
    });
  });

  describe('negotiation owner while eight pending', () => {
    it('disables accept/reject/ask/eight', () => {
      const blocked = resolveNegotiationOwnerActionsAvailability(true);
      expect(blocked.accept.enabled).toBe(false);
      expect(blocked.eightOrNulls.enabled).toBe(false);
      expect(blocked.accept.disabledReason).toBeTruthy();

      const open = resolveNegotiationOwnerActionsAvailability(false);
      expect(open.accept.enabled).toBe(true);
      expect(open.eightOrNulls.enabled).toBe(true);
    });
  });

  describe('resolveFestaSheetChromeDensity', () => {
    it('maps auction → compact, negotiation → standard, setup → tall', () => {
      expect(
        resolveFestaSheetChromeDensity(
          baseKing({
            festaPhase: 'auction',
            auctionOrder: [1, 2, 3],
            auctionTurnIndex: 0,
            currentBidder: 1,
            bestBid: null
          }),
          1
        )
      ).toBe('compact');
      expect(resolveFestaSheetChromeDensity(baseKing(), 0)).toBe('standard');
      expect(
        resolveFestaSheetChromeDensity(
          baseKing({
            festaPhase: 'setup',
            waitingForFestaSetup: true,
            benefitOwnerIndex: 0
          }),
          0
        )
      ).toBe('tall');
    });

    it('maps Continuar / auction_result → compact (confirm-like short sheets)', () => {
      expect(
        resolveFestaSheetChromeDensity(
          baseKing({
            festaPhase: 'auction',
            waitingForAuctionContinue: true,
            bestBid: { bidderIndex: 1, bidType: 'positive', amount: 2 }
          }),
          0
        )
      ).toBe('compact');
      expect(
        resolveFestaSheetChromeDensity(
          baseKing({
            festaPhase: 'auction_result',
            waitingForAuctionContinue: true,
            bestBid: { bidderIndex: 1, bidType: 'positive', amount: 5 }
          }),
          0
        )
      ).toBe('compact');
    });
  });
});
