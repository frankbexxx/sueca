/**
 * F3.5 application evidence.
 * Fresh Chromium profile. Does not open or change the author's data.
 * Writes only under E:\SUECAO_EVIDENCE\2026-12-14\F3.5\
 */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-14\\F3.5';
const reportPath = path.join(evidenceDir, 'report.json');
if (fs.existsSync(reportPath)) {
  throw new Error(`evidence already exists: ${reportPath}`);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const port = 3018;
const base = `http://127.0.0.1:${port}/`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f35-profile-'));
const viewport = { width: 360, height: 707 };

function freePort() {
  try {
    execSync(
      `powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort ${port} -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"`,
      { stdio: 'ignore' }
    );
  } catch {
    /* the port is already free */
  }
}

function shot(page, name) {
  return page.screenshot({ path: path.join(evidenceDir, name), fullPage: true });
}

async function enterHome(page) {
  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.locator('.home-tile--sueca').waitFor();
}

async function startSueca(page) {
  await page.locator('.home-tile--sueca').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByTestId('in-game-pin').waitFor();
}

freePort();
const vite = spawn('npx', ['vite', '--port', String(port), '--host', '127.0.0.1', '--strictPort'], {
  cwd: root,
  shell: true,
  stdio: 'ignore'
});

async function waitForServer() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(base);
      if (response.ok) return;
    } catch {
      /* vite is still starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error('vite did not start');
}

let page;
const report = { profile: userDataDir };
try {
  await waitForServer();
  const context = await chromium.launchPersistentContext(userDataDir, {
    viewport,
    locale: 'pt-PT'
  });
  page = context.pages()[0] ?? (await context.newPage());
  await enterHome(page);
  await startSueca(page);
  const finished = await page.evaluate(async () => {
    const persistence = await import('/src/persistence/index.ts');
    const engineModule = await import('/src/models/Game.ts');
    const payloadModule = await import('/src/persistence/completionPayload.ts');
    const gateway = await persistence.openIndexedDbPersistence({ writerId: 'f35-evidence' });
    await gateway.acquireWriter({ takeover: true });
    const active = await gateway.readActive('sueca');
    if (!active) throw new Error('missing active sueca');
    const game = new engineModule.Game(['Ana', 'Bruno', 'Carla', 'Duarte']);
    game.startRound();
    const internal = game;
    internal.state.scores = { team1: 120, team2: 0 };
    internal.state.gameScore = { team1: 0, team2: 0 };
    internal.endRound();
    if (!internal.state.isGameOver || !internal.state.matchResult) {
      throw new Error('engine did not finish');
    }
    const result = payloadModule.completionFromEngine({
      modalityId: 'sueca',
      result: internal.state.matchResult,
      localPlayerIndex: 0,
      localTeam: 1,
      finalScores: {
        team1: internal.state.gameScore.team1,
        team2: internal.state.gameScore.team2
      },
      summary: 'Sueca · evidência'
    });
    const once = await gateway.finishMatch({
      matchId: active.matchId,
      expectedRevision: active.revision,
      state: { ...active.state, isGameOver: true },
      result
    });
    const twice = await gateway.finishMatch({
      matchId: active.matchId,
      expectedRevision: active.revision,
      state: { ...active.state, isGameOver: true },
      result: { ...result, summary: 'outra' }
    });
    const stats = await gateway.readStatistics();
    await gateway.releaseWriter();
    gateway.backend.close();
    return {
      matchId: active.matchId,
      already: twice.already,
      summary: once.record.summary,
      completed: stats?.byModality.sueca.completed ?? 0,
      wins: stats?.byModality.sueca.wins ?? 0
    };
  });
  report.completion = finished;
  if (!finished.already || finished.summary !== 'Sueca · evidência' || finished.completed !== 1) {
    throw new Error('completion was not idempotent');
  }

  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: 'Últimas terminadas' }).click();
  await page.getByText('Sueca · evidência').waitFor();
  const rows = await page.locator('[data-history-source="indexeddb"]').count();
  report.historyRows = rows;
  if (rows !== 1) throw new Error(`history rows ${rows}`);
  await shot(page, 'history.png');

  await page.reload();
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: 'Últimas terminadas' }).click();
  await page.getByText('Sueca · evidência').waitFor();
  if ((await page.locator('[data-history-source="indexeddb"]').count()) !== 1) {
    throw new Error('reload duplicated history');
  }
  report.reload = true;

  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Estatísticas' }).click();
  await page.getByTestId('stats-games-played').waitFor();
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stats-games-played"]')?.textContent === '1',
    null,
    { timeout: 8000 }
  );
  const played = await page.getByTestId('stats-games-played').innerText();
  const wins = await page.getByTestId('stats-wins').innerText();
  report.stats = { played, wins };
  if (played !== '1' || wins !== '1') throw new Error(`stats ${played}/${wins}`);
  await shot(page, 'stats.png');

  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Home' }).click();
  await page.locator('.home-tile--sueca').waitFor();
  await startSueca(page);
  report.newMatch = true;
  await page.getByTestId('in-game-pin').evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error('pin missing');
    element.click();
  });
  await page.getByText('Partida fixada com sucesso.').waitFor();
  await shot(page, 'pinned.png');

  await page.getByTestId('in-game-more').evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error('more missing');
    element.click();
  });
  await page.getByRole('menuitem', { name: 'Sair do jogo' }).evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error('leave missing');
    element.click();
  });
  await page.getByText('Voltar ao início?').waitFor();
  await page.getByTestId('confirm-dialog-confirm').click();
  await page.locator('.home-tile--sueca').waitFor();
  await page.locator('.home-tile--sueca').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByText('Partida já guardada').waitFor();
  await page.getByTestId('confirm-dialog-cancel').click();
  const afterCancel = await page.evaluate(async () => {
    const persistence = await import('/src/persistence/index.ts');
    const gateway = await persistence.openIndexedDbPersistence({ writerId: 'f35-read' });
    await gateway.acquireWriter({ takeover: true });
    const active = await gateway.readActive('sueca');
    const stats = await gateway.readStatistics();
    await gateway.releaseWriter();
    gateway.backend.close();
    return {
      matchId: active?.matchId ?? '',
      abandoned: stats?.byModality.sueca.abandoned ?? 0,
      completed: stats?.byModality.sueca.completed ?? 0
    };
  });
  report.afterCancel = afterCancel;
  if (afterCancel.abandoned !== 0 || afterCancel.completed !== 1) {
    throw new Error('cancel changed the records');
  }

  await page.locator('.home-tile--sueca').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByText('Partida já guardada').waitFor();
  await page.getByTestId('confirm-dialog-confirm').click();
  await page.getByTestId('in-game-pin').waitFor();
  const afterReplace = await page.evaluate(async () => {
    const persistence = await import('/src/persistence/index.ts');
    const gateway = await persistence.openIndexedDbPersistence({ writerId: 'f35-read-2' });
    await gateway.acquireWriter({ takeover: true });
    const active = await gateway.readActive('sueca');
    const pins = await gateway.listPins();
    const stats = await gateway.readStatistics();
    const abandons = active ? await gateway.readAbandon(active.matchId) : undefined;
    await gateway.releaseWriter();
    gateway.backend.close();
    return {
      activeId: active?.matchId ?? '',
      pinModalities: pins.map((pin) => pin.modalityId),
      abandoned: stats?.byModality.sueca.abandoned ?? 0,
      wins: stats?.byModality.sueca.wins ?? 0,
      completed: stats?.byModality.sueca.completed ?? 0,
      activeAbandoned: Boolean(abandons)
    };
  });
  report.afterReplace = afterReplace;
  if (afterReplace.activeId === afterCancel.matchId) throw new Error('replacement kept the old match');
  if (afterReplace.pinModalities.includes('sueca')) throw new Error('abandoned pin stayed playable');
  if (afterReplace.abandoned !== 1 || afterReplace.wins !== 1 || afterReplace.completed !== 1) {
    throw new Error('abandon changed the win');
  }
  if (afterReplace.activeAbandoned) throw new Error('the new match was abandoned');
  await shot(page, 'replaced.png');

  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: 'Fixadas' }).click();
  const playablePins = await page.locator('[data-continue-source="indexeddb-pin"]').count();
  report.playablePins = playablePins;
  if (playablePins !== 0) throw new Error('a finished pin is still offered');
  await shot(page, 'pins.png');

  await context.close();
  fs.rmSync(path.join(evidenceDir, 'failure.json'), { force: true });
  fs.rmSync(path.join(evidenceDir, 'failure.png'), { force: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  if (page) {
    report.url = page.url();
    report.body = (await page.locator('body').innerText().catch(() => '')).slice(0, 900);
    await page.screenshot({ path: path.join(evidenceDir, 'failure.png'), fullPage: true }).catch(() => undefined);
  }
  fs.writeFileSync(path.join(evidenceDir, 'failure.json'), JSON.stringify(report, null, 2));
  throw error;
} finally {
  vite.kill();
  freePort();
}
