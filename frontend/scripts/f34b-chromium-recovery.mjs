/**
 * F3.4B application evidence.
 * Fresh Chromium profile. Does not open or change the author's data.
 * Writes only under E:\SUECAO_EVIDENCE\2026-12-14\F3.4B\
 */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-14\\F3.4B';
const reportPath = path.join(evidenceDir, 'report.json');
if (fs.existsSync(reportPath)) {
  throw new Error(`evidence already exists: ${reportPath}`);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const port = 3016;
const base = `http://127.0.0.1:${port}/`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f34b-profile-'));
const viewport = { width: 360, height: 707 };

const cases = [
  ['sueca-trick', false],
  ['hearts-pass', false],
  ['spades-bid', false],
  ['spades-blind-nil', false],
  ['spades-nil', true],
  ['king-reveal', false],
  ['king-auction', true],
  ['king-negotiation', true],
  ['king-eight', true],
  ['king-setup', true],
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
        config: {
          gameVariant: item.gameVariant,
          rulesPresetId: item.rulesPresetId
        },
        state: item.state,
        confirmReplace
      });
      await coordinator.dispose();
      return {
        status: opened.status,
        matchId: opened.status === 'opened' ? opened.matchId : '',
        modalityId: item.modalityId,
        panelTestId: item.panelTestId,
        marker: item.marker
      };
    },
    { id, confirmReplace }
  );
}

async function openContinue(page, modalityId) {
  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: 'Continuar' }).first().click();
  await page.locator(`[data-modality="${modalityId}"][data-continue-source="indexeddb"]`).click();
}

async function readMarker(page, id, modalityId) {
  return page.evaluate(
    async ({ id, modalityId }) => {
      const { recoveryMarker } = await import('/src/persistence/recoveryPanels.ts');
      const open = indexedDB.open('suecaoPersistence');
      const db = await new Promise((resolve, reject) => {
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        const row = await new Promise((resolve) => {
          const tx = db.transaction('activeSessions', 'readonly');
          const request = tx.objectStore('activeSessions').get(modalityId);
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => resolve(null);
        });
        if (!row) return '';
        return recoveryMarker(id, row.state);
      } finally {
        db.close();
      }
    },
    { id, modalityId }
  );
}

async function resumeHit(page) {
  return page.evaluate(() => {
    const button = document.querySelector('[data-testid="resume-match"]');
    if (!(button instanceof HTMLElement)) return { present: false, hit: false };
    const rect = button.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      present: rect.width > 0 && rect.height > 0,
      hit: top === button || (top != null && button.contains(top))
    };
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
  kind: 'recovery-modal-priority',
  viewport,
  database: 'suecaoPersistence',
  profile: 'fresh',
  cases: [],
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

  for (const [id, confirmReplace] of cases) {
    const seeded = await seed(page, id, confirmReplace);
    if (seeded.status !== 'opened') throw new Error(`${id} seed ${seeded.status}`);
    await openContinue(page, seeded.modalityId);
    await page.getByTestId('resume-match').waitFor();
    await page.waitForTimeout(600);
    const panelDuring = seeded.panelTestId
      ? await page.getByTestId(seeded.panelTestId).count()
      : 0;
    const exclusive = await page.locator('[data-recovery-exclusive="1"]').count();
    const hit = await resumeHit(page);
    if (!hit.present || !hit.hit || panelDuring !== 0 || exclusive === 0) {
      throw new Error(
        `${id} waiting panel=${panelDuring} exclusive=${exclusive} hit=${hit.hit}`
      );
    }
    await shot(page, `${id}-waiting.png`);
    await page.getByTestId('resume-match').click();
    await page.getByTestId('resume-match').waitFor({ state: 'detached' });
    if (seeded.panelTestId) {
      await page.getByTestId(seeded.panelTestId).waitFor();
    }
    const marker = await readMarker(page, id, seeded.modalityId);
    const exclusiveAfter = await page.locator('[data-recovery-exclusive="1"]').count();
    if (marker !== seeded.marker || exclusiveAfter !== 0) {
      throw new Error(`${id} marker ${marker} expected ${seeded.marker}`);
    }
    await shot(page, `${id}-resumed.png`);
    report.cases.push({
      id,
      modalityId: seeded.modalityId,
      panelTestId: seeded.panelTestId,
      sameMarker: true,
      resumeReachable: true,
      panelHiddenWhileWaiting: true,
      panelAfterResume: seeded.panelTestId != null
    });
    await leaveToHome(page);
  }

  await context.close();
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
