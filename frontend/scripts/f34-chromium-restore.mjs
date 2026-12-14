/**
 * Application restore evidence for F3.4.
 * Fresh Chromium profile. Does not open the author's browser data.
 * Writes only under E:\SUECAO_EVIDENCE\2026-12-13\F3.4\
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-13\\F3.4';
const reportPath = path.join(evidenceDir, 'report.json');
if (fs.existsSync(reportPath)) {
  throw new Error(`evidence already exists: ${reportPath}`);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const port = 3014;
const base = `http://127.0.0.1:${port}/`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f34-profile-'));
const modes = [
  { id: 'sueca', tile: 'sueca' },
  { id: 'hearts', tile: 'hearts' },
  { id: 'spades-normal', tile: 'spades' },
  { id: 'spades-nil', tile: 'spades', preset: /modo nil/ },
  { id: 'king-normal', tile: 'king', king: 'King' },
  { id: 'king-synthetic', tile: 'king', king: 'King Sintético' }
];

function shot(page, name) {
  return page.screenshot({ path: path.join(evidenceDir, name), fullPage: true });
}

async function waitForActive(page, modalityId) {
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    const row = await readActive(page, modalityId);
    if (row?.matchId && row.revision >= 1) return;
    await page.waitForTimeout(200);
  }
  throw new Error(`no active session for ${modalityId}`);
}

async function writerHeld(page) {
  return page.evaluate(async () => {
    try {
      const open = indexedDB.open('suecaoPersistence');
      const db = await new Promise((resolve, reject) => {
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        return await new Promise((resolve) => {
          const tx = db.transaction('meta', 'readonly');
          const request = tx.objectStore('meta').get('writer');
          request.onsuccess = () => resolve(Boolean(request.result));
          request.onerror = () => resolve(false);
        });
      } finally {
        db.close();
      }
    } catch {
      return false;
    }
  });
}

async function waitForWriterReleased(page) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (!(await writerHeld(page))) return;
    await page.waitForTimeout(100);
  }
  throw new Error('writer still held');
}

async function leaveToHome(page) {
  if ((await page.getByTestId('in-game-more').count()) === 0) return false;
  await page.getByTestId('in-game-more').evaluate((element) => {
    if (element instanceof HTMLElement) element.click();
  });
  await page.getByRole('menuitem', { name: 'Sair do jogo' }).evaluate((element) => {
    if (element instanceof HTMLElement) element.click();
  });
  await page.getByRole('heading', { name: 'Sair' }).waitFor();
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('[data-testid="confirm-dialog-confirm"]')];
    const target = buttons[buttons.length - 1];
    if (!target) throw new Error('missing leave confirm');
    target.click();
  });
  await page.locator('.home-tile--sueca').waitFor();
  await waitForWriterReleased(page);
  return true;
}

async function readActive(page, modalityId) {
  return page.evaluate(async (id) => {
    const open = indexedDB.open('suecaoPersistence');
    const db = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction('activeSessions', 'readonly');
        const request = tx.objectStore('activeSessions').get(id);
        request.onsuccess = () => {
          const row = request.result;
          resolve(row ? { matchId: row.matchId, revision: row.revision, paused: false } : null);
        };
        request.onerror = () => resolve(null);
      });
    } finally {
      db.close();
    }
  }, modalityId);
}

async function flushSession(page, modalityId) {
  await page.evaluate(async (id) => {
    const open = indexedDB.open('suecaoPersistence');
    const db = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['activeSessions', 'pinnedSessions'], 'readwrite');
      const active = tx.objectStore('activeSessions');
      const pins = tx.objectStore('pinnedSessions');
      const activeGet = active.get(id);
      activeGet.onsuccess = () => {
        if (!activeGet.result) {
          reject(new Error(`missing ${id} before flush`));
          return;
        }
        active.put(activeGet.result);
        const pinGet = pins.get(id);
        pinGet.onsuccess = () => {
          if (pinGet.result) pins.put(pinGet.result);
        };
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, modalityId);
  await page.waitForTimeout(2000);
}

async function interrupt(page, context, modalityId) {
  await flushSession(page, modalityId);
  await page.goto('about:blank');
  await page.waitForTimeout(1000);
  await context.close();
  await new Promise((resolve) => setTimeout(resolve, 16000));
}

async function enterHome(page) {
  if (await leaveToHome(page)) return;
  if (page.url().startsWith(base)) {
    await waitForWriterReleased(page);
    if ((await page.locator('.home-tile--sueca').count()) > 0) return;
  }
  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function domClick(locator) {
  await locator.evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error('missing click target');
    element.click();
  });
}

async function clickResume(page) {
  await page.getByTestId('in-game-pause').evaluate((button) => {
    if (!(button instanceof HTMLButtonElement)) throw new Error('pause control missing');
    button.click();
  });
}

async function startMode(page, mode) {
  console.log(`start ${mode.id}`);
  await enterHome(page);
  await page.locator(`.home-tile--${mode.tile}`).click();
  if (mode.king) {
    const option = mode.king === 'King Sintético' ? 1 : 0;
    await page.locator('button.home-mode-option').nth(option).click();
  }
  if (mode.preset) {
    await page.getByRole('radio', { name: mode.preset }).click();
  }
  await page.getByRole('button', { name: 'Começar' }).click();
  await waitForActive(page, mode.id);
}

async function storedSessions(page) {
  return page.evaluate(async () => {
    const open = indexedDB.open('suecaoPersistence');
    const db = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      const rows = await new Promise((resolve) => {
        const tx = db.transaction('activeSessions', 'readonly');
        const request = tx.objectStore('activeSessions').getAll();
        request.onsuccess = () => resolve(request.result ?? []);
        request.onerror = () => resolve([]);
      });
      return rows.map((row) => ({
        modalityId: row.modalityId,
        matchId: row.matchId,
        revision: row.revision,
        players: Array.isArray(row.state?.players) ? row.state.players.length : null,
        over: row.state?.isGameOver === true
      }));
    } finally {
      db.close();
    }
  });
}

async function openContinue(page) {
  await enterHome(page);
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: /Continuar/ }).first().click();
  console.log('stored', JSON.stringify(await storedSessions(page)));
}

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

const report = {
  kind: 'application-restore',
  database: 'suecaoPersistence',
  profile: 'fresh',
  modes: {},
  sixModalities: false,
  replaceConfirmation: false,
  pinRestore: false,
  storageFailure: false,
  retry: false,
  error: ''
};

let page;
try {
  await waitForServer();
  let context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    viewport: { width: 390, height: 844 }
  });
  page = context.pages()[0] ?? (await context.newPage());
  page.setDefaultTimeout(20000);

  for (const mode of modes) {
    await startMode(page, mode);
    const saved = await readActive(page, mode.id);
    await shot(page, `${mode.id}-saved.png`);
    await interrupt(page, context, mode.id);
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: true,
      viewport: { width: 390, height: 844 }
    });
    page = context.pages()[0] ?? (await context.newPage());
    page.setDefaultTimeout(20000);
    await openContinue(page);
    await page.locator(`[data-modality="${mode.id}"][data-continue-source="indexeddb"]`).click();
    await page.getByRole('button', { name: 'Retomar' }).waitFor();
    await shot(page, `${mode.id}-paused.png`);
    const duringPause = await page.getByRole('button', { name: 'Retomar' }).count();
    await clickResume(page);
    await page.getByRole('button', { name: 'Pausar' }).waitFor();
    await shot(page, `${mode.id}-resumed.png`);
    const after = await readActive(page, mode.id);
    console.log(`resumed ${mode.id}`);
    report.modes[mode.id] = {
      savedMatchId: saved?.matchId ?? '',
      resumedMatchId: after?.matchId ?? '',
      sameMatch: Boolean(saved && after && saved.matchId === after.matchId),
      pausedBeforeResume: duringPause === 1,
      resumed: true
    };
  }

  await openContinue(page);
  await page.locator('[data-continue-source="indexeddb"]').nth(5).waitFor();
  const rows = await page.locator('[data-continue-source="indexeddb"]').count();
  report.sixModalities = rows >= 6;
  await shot(page, 'continue-six.png');

  await enterHome(page);
  await page.locator('.home-tile--sueca').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('heading', { name: 'Partida já guardada' }).waitFor();
  report.replaceConfirmation = true;
  await shot(page, 'replace-dialog.png');
  await domClick(page.getByTestId('confirm-dialog-cancel'));
  await page.locator('.home-tile--sueca').waitFor();
  await waitForWriterReleased(page);

  await openContinue(page);
  await page.locator('[data-modality="hearts"][data-continue-source="indexeddb"]').click();
  await page.getByRole('button', { name: 'Retomar' }).waitFor();
  await domClick(page.getByTestId('in-game-pin'));
  await page.getByText('Fixar esta partida no histórico?').waitFor();
  await domClick(page.getByTestId('confirm-dialog-confirm'));
  const pinDeadline = Date.now() + 10000;
  let pinned = false;
  while (Date.now() < pinDeadline) {
    pinned = await page.evaluate(async () => {
      const open = indexedDB.open('suecaoPersistence');
      const db = await new Promise((resolve, reject) => {
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        return await new Promise((resolve) => {
          const tx = db.transaction('pinnedSessions', 'readonly');
          const request = tx.objectStore('pinnedSessions').get('hearts');
          request.onsuccess = () => resolve(Boolean(request.result?.matchId));
          request.onerror = () => resolve(false);
        });
      } finally {
        db.close();
      }
    });
    if (pinned) break;
    await page.waitForTimeout(200);
  }
  if (!pinned) throw new Error('hearts pin was not stored');
  await interrupt(page, context, 'hearts');
  context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    viewport: { width: 390, height: 844 }
  });
  page = context.pages()[0] ?? (await context.newPage());
  page.setDefaultTimeout(20000);
  await enterHome(page);
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: /Fixadas/ }).click();
  await page.locator('[data-modality="hearts"][data-continue-source="indexeddb-pin"]').click();
  await page.getByRole('heading', { name: 'Retomar o Pin?' }).waitFor();
  await shot(page, 'pin-confirm.png');
  await domClick(page.getByTestId('confirm-dialog-confirm'));
  await page.getByRole('button', { name: 'Retomar' }).waitFor();
  await shot(page, 'pin-paused.png');
  await clickResume(page);
  await page.getByRole('button', { name: 'Pausar' }).waitFor();
  await shot(page, 'pin-resumed.png');
  report.pinRestore = true;

  await leaveToHome(page);
  await page.goto(`${base}?suecaoPersistenceFault=quota`);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.locator('.home-tile--sueca').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByRole('heading', { name: 'Partida já guardada' }).waitFor();
  await domClick(page.getByTestId('confirm-dialog-confirm'));
  const retry = page.getByRole('button', { name: 'Tentar novamente' });
  const direction = page.getByRole('button', { name: 'Pela direita' });
  const faultDeadline = Date.now() + 20000;
  let faultPhase = '';
  while (Date.now() < faultDeadline && !faultPhase) {
    if ((await retry.count()) > 0) faultPhase = 'retry';
    else if ((await direction.count()) > 0) faultPhase = 'direction';
    else await page.waitForTimeout(200);
  }
  if (faultPhase === 'direction') {
    await direction.click();
    await page.getByRole('button', { name: 'Distribuir' }).click();
  }
  await retry.waitFor();
  report.storageFailure = true;
  await shot(page, 'fault-dialog.png');
  await domClick(page.getByTestId('confirm-dialog-confirm'));
  await page.getByRole('button', { name: 'Tentar novamente' }).waitFor({ state: 'hidden' });
  await waitForActive(page, 'sueca');
  report.retry = true;
  await shot(page, 'fault-retried.png');
  await context.close();
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  if (page) {
    report.url = page.url();
    report.body = (await page.locator('body').innerText().catch(() => '')).slice(0, 800);
    await page.screenshot({ path: path.join(evidenceDir, 'failure.png'), fullPage: true }).catch(() => undefined);
  }
  fs.writeFileSync(path.join(evidenceDir, 'failure.json'), JSON.stringify(report, null, 2));
  throw error;
} finally {
  vite.kill();
}
