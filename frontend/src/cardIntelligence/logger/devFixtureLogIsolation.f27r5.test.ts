/**
 * F2.7-R5 — DEV fixture plays do not enter Card Intelligence stores.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GameAdapter } from '../../models/games/GameAdapter';
import { Card, GameState } from '../../types/game';
import { IndexedDbLogStore } from '../shared/storage/logStore';
import {
  readFallbackEvents,
  writeFallbackEvents
} from '../shared/storage/logStore.localStorage';
import { LOG_DB_NAME } from '../shared/storage/indexedDb';
import { setLogStoreForTests } from '../shared/storage/logStore';
import { handlePhaserCardPhysicalActivation } from '../../table/canonicalCardActions';
import {
  playCardAndLogDecision,
  playFirstLegalAndLogDecision,
  resetLoggerSessionForTests
} from './index';

const card = (suit: Card['suit'], rank: Card['rank'], id: string): Card => ({
  suit,
  rank,
  id
});

const FALLBACK_KEY = 'card-intelligence-log-events-fallback';

function mockState(hand: Card[], type: 'human' | 'ai' = 'human'): GameState {
  return {
    players: [
      { id: 'p0', name: 'Ana', hand: hand.map((c) => ({ ...c })), team: 1, type },
      { id: 'p1', name: 'Bruno', hand: [], team: 2, type: 'ai' },
      { id: 'p2', name: 'Carla', hand: [], team: 1, type: 'ai' },
      { id: 'p3', name: 'Diogo', hand: [], team: 2, type: 'ai' }
    ],
    currentPlayerIndex: 0,
    dealerIndex: 0,
    trumpSuit: 'spades',
    trumpCard: null,
    currentTrick: [],
    trickLeader: 0,
    scores: { team1: 0, team2: 0 },
    gameScore: { team1: 0, team2: 0 },
    completedPentes: [],
    round: 1,
    isGameOver: false,
    winner: null,
    lastTrickWinner: null,
    waitingForTrickEnd: false,
    nextTrickLeader: null,
    isFirstTrick: true,
    dealingMethod: 'A',
    waitingForRoundStart: false,
    waitingForRoundEnd: false,
    waitingForGameStart: false,
    playedCards: [],
    isPaused: false,
    playerName: 'Ana',
    aiDifficulty: 'medium',
    partnerSignals: [],
    variant: 'sueca'
  };
}

function createAdapter(hand: Card[], accept: (index: number) => boolean): GameAdapter {
  let state = mockState(hand);
  return {
    variant: 'sueca',
    initialize: () => state,
    getCurrentState: () => ({
      ...state,
      players: state.players.map((player) => ({ ...player, hand: [...player.hand] })),
      currentTrick: [...state.currentTrick]
    }),
    canPlayCard: (_s, _playerIndex, cardIndex) => accept(cardIndex),
    playCard: (_s, playerIndex, cardIndex) => {
      if (!accept(cardIndex)) return false;
      const played = state.players[playerIndex].hand.splice(cardIndex, 1)[0];
      state = { ...state, currentTrick: [...state.currentTrick, played], currentPlayerIndex: 1 };
      return true;
    },
    finishTrick: () => undefined,
    continueToNextRound: () => undefined,
    startRound: () => undefined,
    chooseAICard: () => 0,
    pauseGame: () => undefined,
    resumeGame: () => undefined,
    quitGame: () => undefined,
    updatePlayerNames: () => undefined,
    getPlayerHand: () => [],
    getPlayers: () => state.players,
    getState: () => state,
    restoreState: (next) => {
      state = next;
      return next;
    }
  } as unknown as GameAdapter;
}

type Row = { eventId?: string; source?: string; chosenCard?: { id?: string } };

function installIndexedDb(): { events: () => Row[] } {
  const records = new Map<string, Map<string, Row>>();
  const db = {
    objectStoreNames: { contains: (name: string) => records.has(name) },
    createObjectStore(name: string) {
      records.set(name, new Map());
      return { createIndex() { return undefined; } };
    },
    transaction(names: string[]) {
      const tx = {
        objectStore(name: string) {
          const table = records.get(name) ?? new Map<string, Row>();
          records.set(name, table);
          return {
            put(value: Row) {
              const key = String(value.eventId ?? value.source ?? table.size);
              table.set(key, value);
            }
          };
        },
        oncomplete: null as null | (() => void),
        onerror: null as null | (() => void)
      };
      queueMicrotask(() => tx.oncomplete?.());
      return tx;
    },
    close() { return undefined; }
  };
  const indexedDB = {
    open() {
      const request = {
        result: db,
        onupgradeneeded: null as null | (() => void),
        onsuccess: null as null | (() => void),
        onerror: null as null | (() => void)
      };
      queueMicrotask(() => {
        if (!records.has('events')) {
          db.createObjectStore('events');
          db.createObjectStore('sessions');
          request.onupgradeneeded?.();
        }
        request.onsuccess?.();
      });
      return request;
    }
  };
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: indexedDB });
  return {
    events: () => [...(records.get('events')?.values() ?? [])],
    seed(event: Row) {
      const events = records.get('events') ?? new Map<string, Row>();
      records.set('events', events);
      events.set(String(event.eventId), event);
    }
  };
}

describe('F2.7-R5 card intelligence fixture isolation', () => {
  const hand = [card('clubs', 'A', 'A-clubs'), card('hearts', '2', '2-hearts')];
  let idb: { events: () => Row[] };

  beforeEach(() => {
    localStorage.clear();
    resetLoggerSessionForTests();
    idb = installIndexedDb();
    idb.seed({
      eventId: 'kept-indexeddb',
      source: 'live_game',
      chosenCard: { id: 'kept-indexeddb-card' }
    });
    setLogStoreForTests(new IndexedDbLogStore());
    writeFallbackEvents([
      { eventId: 'kept-real', source: 'live_game', chosenCard: { id: 'kept' } } as Row
    ] as never);
  });

  afterEach(() => {
    setLogStoreForTests(null);
  });

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  it('C01–C08 real plays log and fixture plays do not touch either store', async () => {
    const keptFallback = localStorage.getItem(FALLBACK_KEY);
    const real = createAdapter(hand, () => true);
    const played = playCardAndLogDecision(real, mockState(hand), 0, 0, {
      gameConfigMode: 'sueca-pt-normal'
    });
    expect(played).toBe(true);
    await settle();
    const afterReal = idb.events();
    expect(afterReal.some((event) => event.source === 'live_game' && event.chosenCard?.id === 'A-clubs')).toBe(
      true
    );
    const realCount = afterReal.length;

    const human = createAdapter(hand, () => true);
    const fixtureState = mockState(hand, 'human');
    let selectedCard: number | null = null;
    const canonicalContext = {
      gameAdapter: human,
      gameState: fixtureState,
      heartsCtrl: null,
      localPlayerIndex: 0,
      selectedCard,
      setSelectedCard: (index: number | null) => {
        selectedCard = index;
      },
      syncGameStateFromAdapter: () => undefined,
      isMultiplayer: false,
      isJoiner: false,
      isMultiplayerActive: false,
      multiplayerPlayerIndex: 0,
      suecaPlayReady: true,
      waitingForEarlyEnd: false,
      festaSheetActive: false,
      rulesPresetId: null,
      submitAction: () => undefined,
      afterHostMutation: () => undefined,
      playCardSound: () => undefined,
      onIllegalOrFailedPlay: () => undefined,
      source: 'phaser' as const,
      devFixtureIsolated: true
    };
    expect(handlePhaserCardPhysicalActivation(0, canonicalContext).effect).toBe('selected');
    expect(
      handlePhaserCardPhysicalActivation(0, {
        ...canonicalContext,
        selectedCard
      }).effect
    ).toBe('played');
    expect(human.canPlayCard(fixtureState, 0, 0)).toBe(
      real.canPlayCard(mockState(hand), 0, 0)
    );
    expect(human.getCurrentState().currentTrick[0].id).toBe(
      afterReal.find((event) => event.chosenCard?.id === 'A-clubs')?.chosenCard?.id
    );
    await settle();
    expect(idb.events()).toEqual(afterReal);
    expect(localStorage.getItem(FALLBACK_KEY)).toBe(keptFallback);

    const ai = createAdapter(hand, (index) => index === 1);
    const aiIndex = playFirstLegalAndLogDecision(ai, mockState(hand, 'ai'), 0, {
      devFixtureIsolated: true
    });
    expect(aiIndex).toBe(1);
    await settle();
    expect(idb.events()).toEqual(afterReal);
    expect(localStorage.getItem(FALLBACK_KEY)).toBe(keptFallback);
    expect(readFallbackEvents().some((event) => (event as Row).eventId === 'kept-real')).toBe(true);

    const again = createAdapter(hand, () => true);
    expect(playCardAndLogDecision(again, mockState(hand), 0, 0)).toBe(true);
    await settle();
    expect(idb.events().length).toBe(realCount + 1);
    expect(localStorage.getItem(FALLBACK_KEY)).toBe(keptFallback);

    const illegal = createAdapter(hand, () => false);
    expect(
      playCardAndLogDecision(illegal, mockState(hand), 0, 0, { devFixtureIsolated: true })
    ).toBe(false);
    expect(playCardAndLogDecision(illegal, mockState(hand), 0, 0)).toBe(false);
    await settle();
    expect(idb.events().length).toBe(realCount + 1);
    expect(idb.events().find((event) => event.eventId === 'kept-indexeddb')).toEqual({
      eventId: 'kept-indexeddb',
      source: 'live_game',
      chosenCard: { id: 'kept-indexeddb-card' }
    });

    mkdirSync('E:/SUECAO_EVIDENCE/2026-12-12/F2.7-R5', { recursive: true });
    writeFileSync(
      join('E:/SUECAO_EVIDENCE/2026-12-12/F2.7-R5', 'card-intelligence-isolation.json'),
      JSON.stringify(
        {
          database: LOG_DB_NAME,
          fallbackKey: FALLBACK_KEY,
          realEvents: realCount,
          eventsAfterFixturePlays: realCount,
          eventsAfterFollowingRealPlay: realCount + 1,
          fallbackUnchanged: true,
          existingEventKept: 'kept-real'
        },
        null,
        2
      )
    );
  });

  it('C05 a fixture play cannot reach localStorage through the IndexedDB fallback', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: {
        open() {
          throw new Error('forced IndexedDB failure for fallback coverage');
        }
      }
    });
    setLogStoreForTests(new IndexedDbLogStore());

    expect(playCardAndLogDecision(createAdapter(hand, () => true), mockState(hand), 0, 0)).toBe(
      true
    );
    await settle();
    const afterRealFallbackWrite = localStorage.getItem(FALLBACK_KEY);
    expect(readFallbackEvents()).toHaveLength(2);

    expect(
      playCardAndLogDecision(createAdapter(hand, () => true), mockState(hand), 0, 0, {
        devFixtureIsolated: true
      })
    ).toBe(true);
    await settle();
    expect(localStorage.getItem(FALLBACK_KEY)).toBe(afterRealFallbackWrite);
  });
});
