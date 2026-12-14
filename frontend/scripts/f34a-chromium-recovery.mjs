/**
 * F3.4A application evidence.
 * Fresh Chromium profile. Does not open or change the author's data.
 * Writes only under E:\SUECAO_EVIDENCE\2026-12-14\F3.4A\
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-14\\F3.4A';
const reportPath = path.join(evidenceDir, 'report.json');
if (fs.existsSync(reportPath)) {
  throw new Error(`evidence already exists: ${reportPath}`);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const port = 3015;
const base = `http://127.0.0.1:${port}/`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f34a-profile-'));
const viewport = { width: 360, height: 707 };

function shot(page, name) {
  return page.screenshot({ path: path.join(evidenceDir, name), fullPage: true });
}

async function seedAuthorMatch(page) {
  return page.evaluate(async () => {
    localStorage.setItem('sueca-auto-pause-trick', 'true');
    const { authorSuecaThirdTrick } = await import('/src/persistence/authorResume.ts');
    const { createSoloCoordinator } = await import('/src/persistence/matchCoordinator.ts');
    const state = authorSuecaThirdTrick();
    const coordinator = await createSoloCoordinator(false);
    const opened = await coordinator.openMatch({
      config: {
        gameVariant: 'sueca',
        rulesPresetId: 'sueca-pt-normal'
      },
      state
    });
    await coordinator.dispose();
    return {
      status: opened.status,
      matchId: opened.status === 'opened' ? opened.matchId : '',
      revision: opened.status === 'opened' ? opened.revision : 0,
      trump: state.trumpCard ? `${state.trumpCard.rank} ${state.trumpCard.suit}` : '',
      hands: state.players.map((player) => player.hand.length),
      trick: state.waitingForTrickEnd
    };
  });
}

async function openContinue(page) {
  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Histórico' }).click();
  await page.getByRole('button', { name: 'Continuar' }).first().click();
  await page.locator('[data-modality="sueca"][data-continue-source="indexeddb"]').click();
}

async function readActive(page) {
  return page.evaluate(async () => {
    const open = indexedDB.open('suecaoPersistence');
    const db = await new Promise((resolve, reject) => {
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction('activeSessions', 'readonly');
        const request = tx.objectStore('activeSessions').get('sueca');
        request.onsuccess = () => {
          const row = request.result;
          resolve(row ? { matchId: row.matchId, revision: row.revision } : null);
        };
        request.onerror = () => resolve(null);
      });
    } finally {
      db.close();
    }
  });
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
  kind: 'transparent-resume',
  viewport,
  database: 'suecaoPersistence',
  profile: 'fresh',
  error: ''
};

let page;
try {
  await waitForServer();
  let context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    viewport
  });
  page = context.pages()[0] ?? (await context.newPage());
  page.setDefaultTimeout(20000);
  await page.goto(base);
  const seeded = await seedAuthorMatch(page);
  report.seed = seeded;
  const started = Date.now();
  await openContinue(page);
  await page.getByRole('button', { name: 'Retomar partida' }).waitFor();
  report.immediateMs = Date.now() - started;
  const pausedText = await page.locator('body').innerText();
  report.paused = {
    recovered: pausedText.includes('Partida recuperada'),
    hint: pausedText.includes('Continua exactamente onde ficaste.'),
    action: pausedText.includes('Retomar partida'),
    trick: pausedText.includes('Vaza 3/10'),
    us: pausedText.includes('Pontos: 15'),
    them: pausedText.includes('Pontos: 21'),
    tabMessage: pausedText.includes('Partida noutro separador')
  };
  await shot(page, 'recovered-360x707.png');
  const saved = await readActive(page);
  await context.close();

  context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    viewport
  });
  page = context.pages()[0] ?? (await context.newPage());
  page.setDefaultTimeout(20000);
  const reopenedAt = Date.now();
  await openContinue(page);
  await page.getByRole('button', { name: 'Retomar partida' }).waitFor();
  report.reopenMs = Date.now() - reopenedAt;
  report.reopenWithoutWait = report.reopenMs < 15000;
  const reopened = await page.locator('body').innerText();
  report.reopenedTabMessage = reopened.includes('Partida noutro separador');
  await page.getByTestId('resume-match').click();
  await page.getByRole('button', { name: 'Retomar partida' }).waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Pausar' }).waitFor();
  const afterResume = await page.locator('body').innerText();
  report.afterResume = {
    trick: afterResume.includes('Vaza 3/10'),
    us: afterResume.includes('Pontos: 15'),
    them: afterResume.includes('Pontos: 21'),
    tabMessage: afterResume.includes('Partida noutro separador')
  };
  await shot(page, 'resumed-same-trick.png');
  await page.getByRole('button', { name: 'Continuar para a próxima vaza' }).click();
  await page.getByText('Vaza 4/10').waitFor();
  const fourth = await page.locator('body').innerText();
  report.fourthTrick = {
    trick: fourth.includes('Vaza 4/10'),
    tabMessage: fourth.includes('Partida noutro separador')
  };
  await shot(page, 'trick-four.png');
  const after = await readActive(page);
  report.identity = {
    savedMatchId: saved?.matchId ?? '',
    resumedMatchId: after?.matchId ?? '',
    sameMatch: Boolean(saved && after && saved.matchId === after.matchId),
    revisionBefore: saved?.revision ?? 0,
    revisionAfter: after?.revision ?? 0
  };

  const other = await context.newPage();
  other.setDefaultTimeout(20000);
  await openContinue(other);
  await other.getByRole('button', { name: 'Retomar partida' }).waitFor();
  await shot(other, 'second-instance.png');
  await page.getByText('Esta mesa parou de gravar').waitFor({ timeout: 8000 });
  const stopped = await page.locator('body').innerText();
  report.transfer = {
    secondRecovered: (await other.locator('body').innerText()).includes('Partida recuperada'),
    firstStopped: stopped.includes('Esta mesa parou de gravar'),
    firstTabMessage: stopped.includes('Partida noutro separador'),
    secondTabMessage: (await other.locator('body').innerText()).includes('Partida noutro separador')
  };
  await shot(page, 'first-instance-stopped.png');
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
}
