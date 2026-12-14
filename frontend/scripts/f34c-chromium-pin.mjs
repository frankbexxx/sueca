/**
 * F3.4C application evidence.
 * Fresh Chromium profile. Does not open or change the author's data.
 * Writes only under E:\SUECAO_EVIDENCE\2026-12-14\F3.4C\
 */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-14\\F3.4C';
const reportPath = path.join(evidenceDir, 'report.json');
if (fs.existsSync(reportPath)) {
  throw new Error(`evidence already exists: ${reportPath}`);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const port = 3017;
const base = `http://127.0.0.1:${port}/`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f34c-profile-'));
const viewport = { width: 360, height: 707 };
const successText = 'Partida fixada com sucesso.';
const failureText = 'Não foi possível fixar a partida.';

const extraPins = [
  ['hearts-pass', false],
  ['spades-bid', false],
  ['spades-blind-nil', false],
  ['king-reveal', false],
  ['king-synthetic', false]
];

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

async function seed(page, id, confirmReplace) {
  return page.evaluate(
    async ({ id, confirmReplace }) => {
      localStorage.setItem('sueca-auto-pause-trick', 'true');
      const { recoveryPanelCases } = await import('/src/persistence/recoveryPanels.ts');
      const { createSoloCoordinator } = await import('/src/persistence/matchCoordinator.ts');
      const item = recoveryPanelCases().find((entry) => entry.id === id);
      if (!item) throw new Error(id);
      const coordinator = await createSoloCoordinator(false);
      const opened = await coordinator.openMatch({
        config: { gameVariant: item.gameVariant, rulesPresetId: item.rulesPresetId },
        state: item.state,
        confirmReplace
      });
      await coordinator.dispose();
      return {
        status: opened.status,
        matchId: opened.status === 'opened' ? opened.matchId : '',
        modalityId: item.modalityId
      };
    },
    { id, confirmReplace }
  );
}

async function openHistory(page) {
  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
}

async function openContinue(page, modalityId) {
  await openHistory(page);
  await page.getByRole('button', { name: /Continuar/ }).first().click();
  await page.locator(`[data-modality="${modalityId}"][data-continue-source="indexeddb"]`).click();
}

async function resume(page) {
  await page.getByTestId('resume-match').click();
  await page.getByTestId('resume-match').waitFor({ state: 'detached' });
}

async function readStores(page) {
  return page.evaluate(async () => {
    const marker = (state) => {
      const scores = state?.scores ?? {};
      const hand = state?.players?.[0]?.hand?.length ?? 0;
      return `${Boolean(state?.waitingForTrickEnd)}:${hand}:${scores.team1 ?? ''}:${scores.team2 ?? ''}`;
    };
    const open = indexedDB.open('suecaoPersistence');
    const db = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(['pinnedSessions', 'activeSessions', 'matches'], 'readonly');
        const pinsRequest = tx.objectStore('pinnedSessions').getAll();
        const activeRequest = tx.objectStore('activeSessions').getAll();
        const matchRequest = tx.objectStore('matches').getAll();
        tx.oncomplete = () => {
          const pins = pinsRequest.result.map((row) => ({
            modalityId: row.modalityId,
            matchId: row.matchId,
            pinnedRevision: row.pinnedRevision,
            marker: marker(row.state)
          }));
          const active = activeRequest.result.map((row) => ({
            modalityId: row.modalityId,
            matchId: row.matchId,
            revision: row.revision,
            marker: marker(row.state)
          }));
          const matches = matchRequest.result.map((row) => ({
            matchId: row.matchId,
            revision: row.revision
          }));
          resolve({ pins, active, matches });
        };
      });
    } finally {
      db.close();
    }
  });
}

async function writerHeld(page) {
  return page.evaluate(async () => {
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
  });
}

async function leaveToHome(page) {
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
    if (!(target instanceof HTMLElement)) throw new Error('missing leave confirm');
    target.click();
  });
  await page.locator('.home-tile--sueca').waitFor();
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (!(await writerHeld(page))) return;
    await page.waitForTimeout(100);
  }
  throw new Error('writer still held');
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

const report = {
  kind: 'pin-persistence',
  viewport,
  database: 'suecaoPersistence',
  profile: 'fresh',
  error: ''
};

let page;
try {
  await waitForServer();
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    viewport
  });
  page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(base);

  const seeded = await seed(page, 'sueca-trick', false);
  if (seeded.status !== 'opened') throw new Error(`sueca seed ${seeded.status}`);
  await openContinue(page, 'sueca');
  await page.getByTestId('resume-match').waitFor();
  await resume(page);
  await page.getByTestId('in-game-pin').click();
  const notice = page.getByTestId('pin-notice');
  await notice.waitFor();
  const noticeText = (await notice.innerText()).trim();
  const noticeKind = await notice.getAttribute('data-kind');
  const question = await page.getByText('Fixar esta partida no histórico?').count();
  if (noticeText !== successText || noticeKind !== 'success' || question !== 0) {
    throw new Error(`pin notice ${noticeKind} ${noticeText} question=${question}`);
  }
  await shot(page, 'p02-pin-notice.png');
  const pinned = await readStores(page);
  const suecaPin = pinned.pins.find((row) => row.modalityId === 'sueca');
  const suecaActive = pinned.active.find((row) => row.modalityId === 'sueca');
  if (!suecaPin || suecaPin.matchId !== seeded.matchId || suecaPin.marker !== suecaActive?.marker) {
    throw new Error('pin snapshot missing');
  }
  await page.getByRole('button', { name: 'Continuar para a próxima vaza' }).click();
  const movedDeadline = Date.now() + 8000;
  let moved = null;
  while (Date.now() < movedDeadline) {
    moved = await readStores(page);
    const active = moved.active.find((row) => row.modalityId === 'sueca');
    const pin = moved.pins.find((row) => row.modalityId === 'sueca');
    if (active && pin && active.marker !== suecaPin.marker && pin.marker === suecaPin.marker) break;
    await page.waitForTimeout(200);
  }
  const afterPlay = moved.pins.find((row) => row.modalityId === 'sueca');
  const afterActive = moved.active.find((row) => row.modalityId === 'sueca');
  if (!afterPlay || afterPlay.marker !== suecaPin.marker || afterActive?.marker === suecaPin.marker) {
    throw new Error('play did not keep the pin');
  }
  if (afterActive.revision <= suecaPin.pinnedRevision || afterActive.matchId !== suecaPin.matchId) {
    throw new Error('revision did not advance on the same match');
  }
  await shot(page, 'p04-continued.png');

  await page.reload();
  await openHistory(page);
  await page.getByRole('button', { name: /Fixadas/ }).click();
  await page.locator('[data-modality="sueca"][data-continue-source="indexeddb-pin"]').waitFor();
  const empty = await page.getByText('Nenhuma partida fixada.').count();
  if (empty !== 0) throw new Error('pinned list empty');
  await shot(page, 'p06-pinned-list.png');
  await page.locator('[data-modality="sueca"][data-continue-source="indexeddb-pin"]').click();
  await page.getByRole('heading', { name: 'Retomar o Pin?' }).waitFor();
  await shot(page, 'p07-pin-confirm.png');
  await page.getByTestId('confirm-dialog-confirm').click();
  await page.getByTestId('resume-match').click();
  await page.getByTestId('resume-match').waitFor({ state: 'detached' });
  const restored = await readStores(page);
  const restoredActive = restored.active.find((row) => row.modalityId === 'sueca');
  const restoredMatch = restored.matches.find((row) => row.matchId === suecaPin.matchId);
  if (restoredActive?.marker !== suecaPin.marker || restoredActive.matchId !== suecaPin.matchId) {
    throw new Error(`restored ${restoredActive?.marker}`);
  }
  if (!restoredMatch || restoredMatch.revision <= suecaPin.pinnedRevision) {
    throw new Error('restore revision did not increase');
  }
  await shot(page, 'p08-pin-restored.png');
  await leaveToHome(page);

  for (const [id, confirmReplace] of extraPins) {
    const opened = await seed(page, id, confirmReplace);
    if (opened.status !== 'opened') throw new Error(`${id} seed ${opened.status}`);
    await openContinue(page, opened.modalityId);
    await page.getByTestId('resume-match').waitFor();
    await resume(page);
    await page.getByTestId('in-game-pin').evaluate((element) => {
      if (element instanceof HTMLElement) element.click();
    });
    await page.getByTestId('pin-notice').waitFor();
    if ((await page.getByTestId('pin-notice').getAttribute('data-kind')) !== 'success') {
      throw new Error(`${id} pin failed`);
    }
    await leaveToHome(page);
  }

  await openHistory(page);
  await page.getByRole('button', { name: /Fixadas/ }).click();
  await page.locator('[data-continue-source="indexeddb-pin"]').nth(5).waitFor();
  const listed = await page.locator('[data-continue-source="indexeddb-pin"]').count();
  const stored = await readStores(page);
  if (listed !== 6 || stored.pins.length !== 6) throw new Error(`pins ${listed}/${stored.pins.length}`);
  await shot(page, 'p11-six-pins.png');

  await openHistory(page);
  await page.getByRole('button', { name: /Continuar/ }).first().click();
  await page.locator('[data-modality="sueca"][data-continue-source="indexeddb"]').click();
  await page.getByTestId('resume-match').waitFor();
  await resume(page);
  const beforeFailure = await readStores(page);
  await page.evaluate(async () => {
    const open = indexedDB.open('suecaoPersistence');
    const db = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction('meta', 'readwrite');
        const store = tx.objectStore('meta');
        const request = store.get('writer');
        request.onsuccess = () => {
          const lock = request.result;
          if (!lock) {
            reject(new Error('missing writer'));
            return;
          }
          lock.epoch += 1;
          lock.writerId = 'other-instance';
          store.put(lock);
        };
        tx.oncomplete = () => resolve(undefined);
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  });
  await page.getByTestId('in-game-pin').click();
  await page.getByTestId('pin-notice').waitFor();
  const failedText = (await page.getByTestId('pin-notice').innerText()).trim();
  if (failedText !== failureText || (await page.getByText(successText).count()) !== 0) {
    throw new Error(`false success ${failedText}`);
  }
  const afterFailure = await readStores(page);
  const pinBefore = beforeFailure.pins.find((row) => row.modalityId === 'sueca');
  const pinAfter = afterFailure.pins.find((row) => row.modalityId === 'sueca');
  if (pinAfter?.pinnedRevision !== pinBefore?.pinnedRevision || pinAfter?.marker !== pinBefore?.marker) {
    throw new Error('failed pin changed the snapshot');
  }
  await shot(page, 'p12-pin-failed.png');

  const pinsBeforeFixture = await readStores(page);
  await page.goto(`${base}?devFinal=vf09`);
  await page.getByTestId('in-game-pin').waitFor();
  await page.getByTestId('in-game-pin').click();
  await page.waitForTimeout(600);
  if ((await page.getByText(successText).count()) !== 0) throw new Error('fixture confirmed a pin');
  const pinsAfterFixture = await readStores(page);
  if (JSON.stringify(pinsAfterFixture.pins) !== JSON.stringify(pinsBeforeFixture.pins)) {
    throw new Error('fixture changed pins');
  }
  await shot(page, 'p13-fixture.png');

  report.p01 = true;
  report.p02 = noticeText;
  report.p03 = true;
  report.p04 = true;
  report.p05 = true;
  report.p06 = true;
  report.p07 = true;
  report.p08 = true;
  report.p09 = restoredActive.matchId === suecaPin.matchId;
  report.p10 = restoredMatch.revision > suecaPin.pinnedRevision;
  report.p11 = stored.pins.map((row) => row.modalityId).sort();
  report.p12 = failedText;
  report.p13 = true;
  report.pinnedRevision = suecaPin.pinnedRevision;
  report.restoredRevision = restoredMatch.revision;
  report.matchId = suecaPin.matchId;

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
