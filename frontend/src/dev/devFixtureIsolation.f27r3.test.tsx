/**
 * F2.7-R3 — DEV fixtures must not touch saved user data.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../constants/gameConstants';
import { HeartsGame, getHeartsState } from '../models/games/HeartsGame';
import { KingGame } from '../models/games/KingGame';
import { getKingPtState } from '../models/games/KingPtGame';
import { SpadesGame, getSpadesState } from '../models/games/SpadesGame';
import { SuecaGame } from '../models/games/SuecaGame';
import type { GameState, GameVariant } from '../types/game';
import { pinGameSession } from '../services/gameHistoryStorage';
import { recordMatchHistory, snapshotPlayersFromGame } from '../services/matchHistoryStorage';
import {
  LAST_CONFIG_KEY,
  MP_LOCAL_STORAGE_KEYS,
  SESSIONS_KEY,
  STATS_KEY,
  buildSoloConfigForVariant,
  loadGameSession,
  loadLastConfig,
  loadLocalStats,
  recordGameResult,
  saveGameSession,
  saveLastConfig
} from '../services/gameSessionStorage';
import { persistSetupPrefs, loadSetupPrefs } from '../services/setupPreferences';
import { applyDevFinalFixture, parseDevFinalParams } from './finalValidationJump';
import { parseDevKingFestaParams } from './kingFestaJump';
import { parseDevKingNegParams } from './kingNegativeJump';
import { parseDevKingSyntheticParams } from './kingSyntheticJump';

vi.mock('../services/audioService', () => ({
  playUiClick: vi.fn(),
  preloadMusic: vi.fn(),
  preloadSfx: vi.fn(),
  playMusic: vi.fn(),
  syncMusicToTheme: vi.fn(),
  applyMusicFromSettings: vi.fn(),
  playShuffleSound: vi.fn(),
  playDealSound: vi.fn(),
  playTrickCollectSound: vi.fn(),
  playRoundStartSound: vi.fn(),
  playRoundEndSound: vi.fn(),
  playGameWinSound: vi.fn(),
  playGameLoseSound: vi.fn(),
  playErrorSound: vi.fn(),
  playRandomCardPlay: vi.fn()
}));

vi.mock('../navigation/useShellBrowserBack', () => ({
  bindCapacitorBackButton: () => Promise.resolve(() => undefined),
  useShellBrowserBack: () => ({ goBack: vi.fn() })
}));

vi.mock('../hooks/useCustomThemeCSS', () => ({
  useCustomThemeCSS: vi.fn()
}));

vi.mock('../services/multiplayerClient', () => ({
  endSession: vi.fn(async () => undefined)
}));

vi.mock('../renderers/phaser/SuecaPhaserRenderer', () => ({
  SuecaPhaserRenderer: () => <div data-testid="phaser-table" />
}));

import App from '../App';

const QUERIES = [
  '?devFinal=vf01',
  '?devFinal=vf02',
  '?devFinal=vf03',
  '?devFinal=vf04',
  '?devFinal=vf05',
  '?devFinal=vf06',
  '?devFinal=vf07',
  '?devFinal=vf08',
  '?devFinal=vf09',
  '?devFestaScene=v01',
  '?devFestaScene=v02',
  '?devFestaScene=v03',
  '?devFestaScene=v04',
  '?devFestaScene=v05',
  '?devFestaScene=v06',
  '?devFestaScene=v07a',
  '?devFestaScene=v07b',
  '?devKingFesta=7',
  '?devKingNeg=no_hearts',
  '?devKingSynthetic=1'
];

const originalEnv = process.env.NODE_ENV;

function minimalState(): GameState {
  return {
    players: [
      { id: 'p1', name: 'Ana', type: 'human', hand: [], team: 1 },
      { id: 'p2', name: 'Bruno', type: 'ai', hand: [], team: 2 },
      { id: 'p3', name: 'Carla', type: 'ai', hand: [], team: 1 },
      { id: 'p4', name: 'Diogo', type: 'ai', hand: [], team: 2 }
    ],
    currentPlayerIndex: 0,
    dealerIndex: 0,
    trumpSuit: null,
    trumpCard: null,
    currentTrick: [],
    trickLeader: 0,
    scores: { team1: 0, team2: 0 },
    gameScore: { team1: 1, team2: 0 },
    completedPentes: [],
    round: 2,
    isGameOver: false,
    winner: null,
    lastTrickWinner: null,
    waitingForTrickEnd: false,
    nextTrickLeader: null,
    isFirstTrick: false,
    dealingMethod: 'A',
    dealingDirection: 'left',
    waitingForRoundStart: false,
    waitingForRoundEnd: false,
    waitingForGameStart: false,
    playedCards: [],
    isPaused: false,
    playerName: 'Ana',
    aiDifficulty: 'medium',
    partnerSignals: []
  } as GameState;
}

function storageMap(): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key) out[key] = localStorage.getItem(key);
  }
  return out;
}

function changedKeys(before: Record<string, string | null>): string[] {
  const after = storageMap();
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => before[key] !== after[key]).sort();
}

function setSearch(search: string): void {
  window.history.replaceState(null, '', `/${search}`);
}

async function mountApp(container: HTMLDivElement): Promise<void> {
  await act(async () => {
    ReactDOM.render(<App />, container);
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
}

describe('F2.7-R3 DEV fixture isolation', () => {
  let container: HTMLDivElement;
  let baseline: Record<string, string | null>;

  beforeEach(() => {
    process.env.NODE_ENV = 'development';
    localStorage.clear();
    setSearch('');
    container = document.createElement('div');
    document.body.appendChild(container);
    localStorage.setItem('sueca-language', 'pt');
    localStorage.setItem(STORAGE_KEYS.AUTO_PAUSE_TRICK, 'true');
    localStorage.setItem(STORAGE_KEYS.SORT_HAND, 'rank');
    localStorage.setItem('suecao-games-since-ad', '4');
    persistSetupPrefs({
      ...loadSetupPrefs(),
      p1Name: 'Ana'
    });
    saveLastConfig({
      ...buildSoloConfigForVariant('sueca'),
      playerNames: ['Ana', 'Bruno', 'Carla', 'Diogo'],
      aiDifficulty: 'hard'
    });
    for (const variant of ['sueca', 'hearts', 'spades', 'king'] as GameVariant[]) {
      saveGameSession(
        { ...buildSoloConfigForVariant(variant), playerNames: ['Ana', 'Bruno', 'Carla', 'Diogo'] },
        minimalState()
      );
    }
    const suecaEngine = new SuecaGame();
    const suecaState = suecaEngine.initialize(['Ana', 'Bruno', 'Carla', 'Diogo'], {
      aiDifficulty: 'hard',
      playDirection: 'right'
    });
    suecaState.round = 2;
    saveGameSession(
      {
        ...buildSoloConfigForVariant('sueca'),
        playerNames: ['Ana', 'Bruno', 'Carla', 'Diogo'],
        aiDifficulty: 'hard'
      },
      suecaState
    );
    recordGameResult('sueca', true);
    recordMatchHistory({
      id: 'real-match-1',
      idempotencyKey: 'real-match-1',
      gameVariant: 'sueca',
      rulesPresetId: 'sueca-pt-normal',
      difficulty: 'hard',
      players: snapshotPlayersFromGame(minimalState().players),
      localPlayerIndex: 0,
      playerWon: true,
      resultKind: 'team',
      winner: 1,
      finalScores: { team1: 4, team2: 2 },
      summary: 'Nós · 4-2'
    });
    pinGameSession(buildSoloConfigForVariant('hearts'), minimalState(), 'real-pin');
    localStorage.setItem(MP_LOCAL_STORAGE_KEYS.enabled, 'true');
    localStorage.setItem(MP_LOCAL_STORAGE_KEYS.sessionId, 'ABCDE');
    localStorage.setItem(MP_LOCAL_STORAGE_KEYS.legacyJoinMode, 'host');
    baseline = storageMap();
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    process.env.NODE_ENV = originalEnv;
    setSearch('');
  });

  async function openQuery(search: string): Promise<void> {
    setSearch(search);
    await mountApp(container);
    expect(container.querySelector('.game-board'), search).toBeTruthy();
    expect(changedKeys(baseline), search).toEqual([]);
    ReactDOM.unmountComponentAtNode(container);
  }

  it('R301–R310 opening, reloading, switching and leaving fixtures keeps user data', async () => {
    await openQuery('?devFinal=vf02');
    await openQuery('?devFinal=vf02');
    for (const search of QUERIES) {
      await openQuery(search);
    }
    expect(localStorage.getItem(SESSIONS_KEY)).toBe(baseline[SESSIONS_KEY]);
    expect(localStorage.getItem(STATS_KEY)).toBe(baseline[STATS_KEY]);
    expect(localStorage.getItem(LAST_CONFIG_KEY)).toBe(baseline[LAST_CONFIG_KEY]);
    expect(localStorage.getItem(MP_LOCAL_STORAGE_KEYS.sessionId)).toBe('ABCDE');
    expect(localStorage.getItem(MP_LOCAL_STORAGE_KEYS.enabled)).toBe('true');
    expect(localStorage.getItem(STORAGE_KEYS.AUTO_PAUSE_TRICK)).toBe('true');
    expect(localStorage.getItem('sueca-language')).toBe('pt');
    expect(loadGameSession('sueca')?.state.round).toBe(2);
    expect(loadGameSession('hearts')).toBeTruthy();
    expect(loadGameSession('spades')).toBeTruthy();
    expect(loadGameSession('king')).toBeTruthy();
    expect(loadLastConfig()?.aiDifficulty).toBe('hard');
    expect(loadSetupPrefs().p1Name).toBe('Ana');
    expect(loadLocalStats().gamesPlayed).toBe(1);
    expect(loadLocalStats().wins).toBe(1);
  }, 60000);

  it('R306–R309 reload, switch, leave, new game, pin and UI resume keep the real session', async () => {
    const proto = HTMLElement.prototype;
    const widthDesc = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
    const heightDesc = Object.getOwnPropertyDescriptor(proto, 'clientHeight');
    Object.defineProperty(proto, 'clientWidth', { configurable: true, get: () => 392 });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get: () => 844 });
    const click = async (selector: string) => {
      const node = container.querySelector(selector) as HTMLButtonElement | null;
      expect(node, selector).toBeTruthy();
      await act(async () => {
        node!.click();
      });
    };
    try {
      setSearch('?devFinal=vf05');
      await mountApp(container);
      expect(container.querySelector('[data-testid="in-game-bar"]')).toBeTruthy();
      expect(container.textContent).toMatch(/VF05/);
      ReactDOM.unmountComponentAtNode(container);
      await mountApp(container);
      expect(container.textContent).toMatch(/VF05/);
      expect(changedKeys(baseline)).toEqual([]);

      ReactDOM.unmountComponentAtNode(container);
      setSearch('?devFinal=vf02');
      await mountApp(container);
      expect(container.textContent).toMatch(/VF02/);
      expect(container.textContent).not.toMatch(/VF05/);
      expect(changedKeys(baseline)).toEqual([]);

      ReactDOM.unmountComponentAtNode(container);
      setSearch('?devFinal=vf05');
      await mountApp(container);
      await click('[data-testid="in-game-pin"]');
      expect(container.querySelector('[data-testid="pin-notice"]')).toBeNull();
      expect(changedKeys(baseline)).toEqual([]);
      await click('[data-testid="in-game-more"]');
      await click('[data-testid="in-game-new-game"]');
      await click('[data-testid="confirm-dialog-confirm"]');
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 40));
      });
      expect(container.querySelector('.game-board')).toBeTruthy();
      expect(changedKeys(baseline)).toEqual([]);
      await click('[data-testid="in-game-more"]');
      await click('[data-testid="in-game-exit"]');
      await click('[data-testid="confirm-dialog-confirm"]');
      expect(container.querySelector('.game-board')).toBeNull();
      expect(changedKeys(baseline)).toEqual([]);
      const continueBtn = [...container.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === 'Continuar'
      );
      expect(continueBtn).toBeTruthy();
      await act(async () => {
        continueBtn!.click();
        await new Promise((resolve) => setTimeout(resolve, 40));
      });
      expect(container.querySelector('.game-board')).toBeTruthy();
      expect(container.textContent).not.toMatch(/VF05/);
      expect(localStorage.getItem(SESSIONS_KEY)).toBe(baseline[SESSIONS_KEY]);
      expect(loadGameSession('sueca')?.state.round).toBe(2);
      expect(loadLocalStats().gamesPlayed).toBe(1);
      mkdirSync('E:/SUECAO_EVIDENCE/2026-12-12/F2.7-R5', { recursive: true });
      writeFileSync(
        'E:/SUECAO_EVIDENCE/2026-12-12/F2.7-R5/r306-r309.json',
        JSON.stringify(
          {
            r306: 'vf05 mounted, unmounted, mounted again on the same query',
            r307: 'full load from ?devFinal=vf05 to ?devFinal=vf02; no in-app fixture switcher exists',
            r308: 'pin, new game and exit were clicked through the bar and confirm dialogs',
            r309: 'Continuar resumed the saved Sueca session; round stayed 2; fixture badge absent',
            sessionUnchanged: true,
            statsGamesPlayed: 1
          },
          null,
          2
        )
      );
    } finally {
      if (widthDesc) Object.defineProperty(proto, 'clientWidth', widthDesc);
      else delete (proto as { clientWidth?: number }).clientWidth;
      if (heightDesc) Object.defineProperty(proto, 'clientHeight', heightDesc);
      else delete (proto as { clientHeight?: number }).clientHeight;
    }
  }, 60000);

  it('R308 the leave, new-game and pin paths are gated before any write', () => {
    const source = readFileSync(join(process.cwd(), 'src/components/GameBoard.tsx'), 'utf8');
    const leave = source.slice(
      source.indexOf('const handleLeaveScreen'),
      source.indexOf('const restartFreshGame')
    );
    const restart = source.slice(
      source.indexOf('const restartFreshGame'),
      source.indexOf('const handleNewGame')
    );
    const pin = source.slice(
      source.indexOf('const confirmPinGame'),
      source.indexOf('const tableModel')
    );
    expect(leave.indexOf('devFixtureBlocksUserDataWrites')).toBeGreaterThan(-1);
    expect(leave.indexOf('devFixtureBlocksUserDataWrites')).toBeLessThan(
      leave.indexOf('saveGameSession')
    );
    expect(restart.indexOf('devFixtureBlocksUserDataWrites')).toBeLessThan(
      restart.indexOf('clearGameSession')
    );
    expect(pin.indexOf('devFixtureBlocksUserDataWrites')).toBeLessThan(
      pin.indexOf('pinGameSession')
    );
  });

  it('R311 production ignores fixture queries', async () => {
    process.env.NODE_ENV = 'production';
    setSearch('?devFinal=vf02&devFestaScene=v02&devKingNeg=no_hearts&devKingSynthetic=1');
    await mountApp(container);
    expect(container.querySelector('.game-board')).toBeNull();
    expect(changedKeys(baseline)).toEqual([]);
    expect(parseDevFinalParams('?devFinal=vf01')).toBeNull();
    expect(parseDevKingFestaParams('?devFestaScene=v01')).toBeNull();
    expect(parseDevKingNegParams('?devKingNeg=no_hearts')).toBeNull();
    expect(parseDevKingSyntheticParams('?devKingSynthetic=1')).toBeNull();
  });

  it('R312 VF01–VF09 still land on the real engines without storage writes', () => {
    process.env.NODE_ENV = 'development';
    const names = ['Ana', 'Bruno', 'Carla', 'Diogo'];
    const before = storageMap();
    const vf02 = applyDevFinalFixture(new KingGame(), names, parseDevFinalParams('?devFinal=vf02')!)!;
    expect(getKingPtState(vf02).playerScores).toEqual([300, 100, -150, -250]);
    const vf05 = applyDevFinalFixture(new HeartsGame(), names, parseDevFinalParams('?devFinal=vf05')!)!;
    expect(getHeartsState(vf05).playerScores).toEqual([100, 26, 26, 50]);
    const vf06 = applyDevFinalFixture(new HeartsGame(), names, parseDevFinalParams('?devFinal=vf06')!)!;
    expect(vf06.matchResult).toEqual({ kind: 'individual', winnerSeats: [1], draw: false });
    const vf07 = applyDevFinalFixture(new SpadesGame(), names, parseDevFinalParams('?devFinal=vf07')!)!;
    expect(vf07.gameScore).toEqual({ team1: 510, team2: 510 });
    const vf08 = applyDevFinalFixture(new SpadesGame(), names, parseDevFinalParams('?devFinal=vf08')!)!;
    expect(vf08.gameScore).toEqual({ team1: 510, team2: 420 });
    const vf09 = applyDevFinalFixture(new SuecaGame(), names, parseDevFinalParams('?devFinal=vf09')!)!;
    expect(vf09.gameScore).toEqual({ team1: 4, team2: 0 });
    for (const id of ['vf01', 'vf03', 'vf04']) {
      const jump = parseDevFinalParams(`?devFinal=${id}`);
      expect(applyDevFinalFixture(new KingGame(), names, jump!)).toBeTruthy();
    }
    expect(changedKeys(before)).toEqual([]);
  });

  it('R313 V01–V07B still parse and do not touch storage', () => {
    process.env.NODE_ENV = 'development';
    const before = storageMap();
    for (const id of ['v01', 'v02', 'v03', 'v04', 'v05', 'v06', 'v07a', 'v07b']) {
      const jump = parseDevKingFestaParams(`?devFestaScene=${id}`);
      expect(jump?.devScene?.id).toBe(id);
    }
    expect(parseDevKingNegParams('?devKingNeg=no_hearts')).toBe('no_hearts');
    expect(parseDevKingSyntheticParams('?devKingSynthetic=1')?.enabled).toBe(true);
    expect(changedKeys(before)).toEqual([]);
  });
});
