/**
 * Pure builder: GameState + board flow → TableRenderModel (C5).
 */

import type { GameState, GameVariant, PlayDirection } from '../types/game';
import type { GameBoardFlowView } from '../utils/gameFlowOrchestrator';
import { isActiveTurnSeat } from '../utils/playerSeatHelpers';
import type { KingPtVariantState } from '../models/games/KingPtGame';
import { isBlindNilDecisionPending, type SpadesVariantState } from '../models/games/SpadesGame';
import type { HeartsVariantState } from '../models/games/HeartsGame';
import { resolveFestaSheetChromeDensity } from '../models/games/king/kingFestaActionAvailability';
import { clockwiseSeatAtTrickOffset } from '../models/games/suecaDeal';
import { asSeat, seatAtOffset } from '../models/games/suecaRules';
import type {
  TablePresentationGate,
  TableRenderModel,
  TableRitualFocusRenderModel,
  TableRitualRole,
  TableSeatRenderModel,
  TableTrickCardRenderModel
} from './tableRenderModel';

function suecaPlayDirection(state: GameState): PlayDirection {
  return state.playDirection === 'left' ? 'left' : 'right';
}
export interface BuildTableRenderModelInput {
  gameState: GameState;
  variant: GameVariant;
  rulesPresetId?: string;
  localPlayerIndex: number;
  usTeam: 1 | 2;
  themTeam: 1 | 2;
  boardFlow: GameBoardFlowView;
  auctionLocale?: 'pt' | 'en';
  /** King PT snapshot when applicable; otherwise null/undefined. */
  kingPt?: KingPtVariantState | null;
  spadesState?: SpadesVariantState | null;
  heartsState?: HeartsVariantState | null;
  heartsPassIndices?: number[];
  /**
   * UX-SUECA-03 — transient ritual focus from GameBoard (not GameState).
   * When set, trick-turn isActive is suppressed for all seats.
   */
  ritualFocus?: TableRitualFocusRenderModel | null;
  /** UX-SUECA-04 — optional presentation gates. */
  presentation?: Partial<TablePresentationGate> | null;
}

export function buildTableRenderModel(input: BuildTableRenderModelInput): TableRenderModel {
  const {
    gameState,
    variant,
    rulesPresetId,
    localPlayerIndex,
    usTeam,
    themTeam,
    boardFlow,
    auctionLocale = 'pt',
    kingPt = null,
    spadesState = null,
    heartsState = null,
    heartsPassIndices,
    ritualFocus = null,
    presentation: presentationInput = null
  } = input;

  const presentation: TablePresentationGate = {
    hideHands: Boolean(presentationInput?.hideHands),
    hideTrump: Boolean(presentationInput?.hideTrump),
    playLocked: Boolean(presentationInput?.playLocked)
  };

  const ritualFocusSeat =
    ritualFocus && Number.isInteger(ritualFocus.seat) ? ritualFocus.seat : null;
  const ritualRole: TableRitualRole | null =
    ritualFocusSeat != null && ritualFocus?.role ? ritualFocus.role : null;
  const ritualActive = ritualFocusSeat != null || presentation.playLocked;

  const {
    heartsPassActive,
    spadesBidActive,
    festaSheetActive,
    flowOverlayActive,
    showTrickContinueCta,
    showTrickContinueChrome,
    waitingForEarlyEnd,
    kind: flowKind
  } = boardFlow;

  const showTeamLabels = variant === 'sueca' || variant === 'hearts';
  const isTeamTableLayout = variant === 'sueca' || variant === 'spades';
  const showAuctionBadges =
    variant === 'king' &&
    Boolean(kingPt) &&
    (kingPt?.festaPhase === 'auction' || kingPt?.festaPhase === 'auction_result');

  const activeOpts = {
    spadesBidPhase: spadesBidActive,
    currentBidderIndex: spadesState?.currentBidderIndex ?? null,
    // Ritual focus owns seat chrome — suppress trick-turn / bid active.
    suppress: heartsPassActive || festaSheetActive || ritualActive
  };

  const seats: TableSeatRenderModel[] = gameState.players.map((player, index) => ({
    index,
    name: player.name,
    team: player.team,
    isLocal: index === localPlayerIndex,
    isActive: isActiveTurnSeat(gameState, index, activeOpts),
    isDealer: index === gameState.dealerIndex,
    isTrickLeader: index === gameState.trickLeader,
    handCount: presentation.hideHands ? 0 : player.hand.length
  }));

  const activeSeat = seats.find((s) => s.isActive)?.index ?? null;

  const currentTrick: TableTrickCardRenderModel[] = (gameState.currentTrick ?? []).map(
    (card, orderIndex) => ({
      card,
      playerIndex:
        variant === 'sueca'
          ? seatAtOffset(asSeat(gameState.trickLeader), orderIndex, suecaPlayDirection(gameState))
          : clockwiseSeatAtTrickOffset(gameState.trickLeader, orderIndex),
      orderIndex
    })
  );

  const localPlayer = gameState.players[localPlayerIndex];
  const hideLocalFaces =
    presentation.hideHands ||
    (spadesState != null && isBlindNilDecisionPending(spadesState, localPlayerIndex));
  const localHand = hideLocalFaces || !localPlayer ? [] : [...localPlayer.hand];

  const festaSheetChrome =
    festaSheetActive && kingPt
      ? resolveFestaSheetChromeDensity(kingPt, localPlayerIndex)
      : null;

  const boardModifiers = [
    festaSheetActive ? 'game-board--festa-sheet' : '',
    festaSheetChrome === 'compact' ? 'game-board--festa-sheet-compact' : '',
    festaSheetChrome === 'standard' ? 'game-board--festa-sheet-standard' : '',
    festaSheetChrome === 'tall' ? 'game-board--festa-sheet-tall' : '',
    isTeamTableLayout ? 'game-board--team-table' : '',
    heartsPassActive ? 'game-board--hearts-pass' : '',
    spadesBidActive ? 'game-board--spades-bid' : ''
  ].filter(Boolean);

  return {
    variant,
    rulesPresetId,
    localPlayerIndex,
    usTeam,
    themTeam,
    seats,
    localHand,
    currentTrick,
    activeSeat,
    ritualFocusSeat,
    ritualRole,
    presentation,
    dealerSeat: gameState.dealerIndex,
    leaderSeat: gameState.trickLeader,
    lastTrickWinner: gameState.lastTrickWinner ?? null,
    trumpSuit: presentation.hideTrump ? null : gameState.trumpSuit,
    trumpCard: presentation.hideTrump ? null : gameState.trumpCard,
    scores: {
      roundPoints: { ...gameState.scores },
      gamePoints: { ...gameState.gameScore },
      round: gameState.round
    },
    status: {
      flowKind,
      isPaused: gameState.isPaused,
      isGameOver: gameState.isGameOver,
      waitingForTrickEnd: gameState.waitingForTrickEnd,
      waitingForRoundStart: gameState.waitingForRoundStart,
      waitingForRoundEnd: gameState.waitingForRoundEnd,
      waitingForGameStart: gameState.waitingForGameStart,
      waitingForEarlyEnd,
      heartsPassActive,
      spadesBidActive,
      festaSheetActive,
      festaSheetChrome,
      flowOverlayActive,
      showTrickContinueCta,
      showTrickContinueChrome
    },
    chrome: {
      showTeamLabels,
      isTeamTableLayout,
      compactSeats: heartsPassActive,
      spadesBidPhase: spadesBidActive,
      showAuctionBadges,
      auctionLocale,
      handReadOnly: festaSheetActive && !heartsPassActive,
      boardModifiers
    },
    variantUi: {
      auctionActions: kingPt?.auctionPlayerActions,
      spades: spadesState
        ? {
            currentBidderIndex: spadesState.currentBidderIndex,
            nilEnabled: spadesState.nilEnabled,
            blindNilEnabled: spadesState.blindNilEnabled,
            waitingForBids: spadesState.waitingForBids,
            fullBidPanel:
              spadesBidActive &&
              spadesState.currentBidderIndex === localPlayerIndex &&
              !isBlindNilDecisionPending(spadesState, localPlayerIndex),
            spadesBroken: spadesState.spadesBroken,
            playerBids: [...spadesState.playerBids],
            playerBidTypes: [...spadesState.playerBidTypes],
            team1Bid: spadesState.team1Bid,
            team2Bid: spadesState.team2Bid,
            team1Tricks: spadesState.team1Tricks,
            team2Tricks: spadesState.team2Tricks,
            playerTricks: Array.isArray(spadesState.playerTricks)
              ? [...spadesState.playerTricks]
              : [0, 0, 0, 0]
          }
        : null,
      hearts: heartsState
        ? {
            heartsBroken: heartsState.heartsBroken,
            waitingForPass: heartsState.waitingForPass,
            passDirection: heartsState.passDirection,
            queenSpadesTaken: heartsState.queenSpadesTaken
          }
        : null,
      heartsPassIndices: heartsPassActive ? heartsPassIndices : undefined,
      king: kingPt
        ? {
            phase: kingPt.phase,
            gameIndex: kingPt.gameIndex,
            contract: kingPt.contract,
            festaMode: kingPt.festaMode,
            festaPhase: kingPt.festaPhase,
            festaOwnerIndex: kingPt.festaOwnerIndex,
            benefitOwnerIndex: kingPt.benefitOwnerIndex,
            bidderIndex:
              kingPt.activeContract?.bidderIndex ??
              kingPt.bestBid?.bidderIndex ??
              null,
            beneficiaryIndex: kingPt.activeContract
              ? kingPt.activeContract.beneficiaryIndex
              : kingPt.festaMode
                ? kingPt.benefitOwnerIndex ?? kingPt.festaOwnerIndex
                : null,
            noTrump:
              kingPt.noTrumpChosen || kingPt.festaMode === 'negative_festa',
            fourByThree: kingPt.roundBreakdown?.lines?.[0] === '4×3×3',
            eightOrNullsPending: kingPt.eightOrNullsPending,
            waitingForChoice:
              kingPt.phase === 'koh_reveal' ||
              kingPt.festaPhase != null ||
              kingPt.eightOrNullsPending ||
              kingPt.waitingForFallback ||
              kingPt.waitingForFestaSetup
          }
        : null
    }
  };
}
