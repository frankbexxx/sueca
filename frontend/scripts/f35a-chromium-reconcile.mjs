/**
 * F3.5A evidence.
 * Fresh Chromium profile. Does not open or change the author's data.
 * Writes only under E:\SUECAO_EVIDENCE\2026-12-14\F3.5A\
 */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-14\\F3.5A';
const reportPath = path.join(evidenceDir, 'report.json');
if (fs.existsSync(reportPath)) {
  throw new Error(`evidence already exists: ${reportPath}`);
}
fs.mkdirSync(evidenceDir, { recursive: true });

const port = 3019;
const base = `http://127.0.0.1:${port}/`;
const authorUrl = `${base}?f35aAuthor=1`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f35a-profile-'));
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
const report = {
  profile: userDataDir,
  authorUrl,
  instructions: [
    'Na pasta frontend, executar: npx vite --port 3019 --host 127.0.0.1 --strictPort',
    'Abrir http://127.0.0.1:3019/?f35aAuthor=1',
    'Este endereço não usa as partidas nem as estatísticas guardadas.',
    'Entrar. Actividade. Estatísticas. Anotar partidas e vitórias: estão a zero.',
    'Home. Sueca. Começar. A mesa está na última vaza. Jogar a carta de Sul.',
    'Se a mesa pedir para continuar a vaza ou a mão, confirmar até ao resultado.',
    'Actividade. Histórico. Últimas terminadas. Depois Estatísticas. As partidas sobem 1.',
    'Recarregar. Entrar. O histórico e as estatísticas mantêm o mesmo valor.',
    'Home. Sueca. Começar. A partida nova traz a mão inicial.'
  ]
};
try {
  await waitForServer();
  const context = await chromium.launchPersistentContext(userDataDir, {
    viewport,
    locale: 'pt-PT'
  });
  page = context.pages()[0] ?? (await context.newPage());
  await page.goto(base);
  await page.getByRole('button', { name: 'Entrar' }).click();
  report.matrix = await page.evaluate(async () => {
    const probe = await import('/src/persistence/legacyReconcileProbe.ts');
    return probe.runLegacyReconcileProbe('suecaoPersistence-f35a-probe');
  });
  const expected = ['L01', 'L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09', 'L10', 'L11', 'L12'];
  for (const id of expected) {
    if (report.matrix[id] !== true) throw new Error(`${id} did not pass`);
  }

  await page.goto(authorUrl);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Actividade', exact: true }).click();
  await page.getByRole('button', { name: 'Estatísticas' }).click();
  await page.getByTestId('stats-games-played').waitFor();
  await page.waitForTimeout(1000);
  const before = await page.getByTestId('stats-games-played').innerText();
  report.statsBefore = before;
  if (before !== '0') throw new Error(`author stats were ${before}`);
  await shot(page, 'stats-before.png');

  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Home' }).click();
  await page.locator('.home-tile--sueca').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByTestId('in-game-pin').waitFor();
  const table = await page.evaluate(async () => {
    const persistence = await import('/src/persistence/index.ts');
    const author = await persistence.openIndexedDbPersistence({
      databaseName: 'suecaoPersistence-f35a-author',
      writerId: 'f35a-read'
    });
    const active = await author.readActive('sueca');
    author.backend.close();
    const product = await persistence.openIndexedDbPersistence({
      databaseName: 'suecaoPersistence',
      writerId: 'f35a-product-read'
    });
    const productActive = await product.readActive('sueca');
    const productMatches = await product.listMatches();
    product.backend.close();
    const state = active?.state;
    const players =
      state && typeof state === 'object' && Array.isArray(state.players) ? state.players : [];
    return {
      hands: players.map((player) => (Array.isArray(player.hand) ? player.hand.length : -1)),
      currentPlayerIndex:
        state && typeof state === 'object' ? state.currentPlayerIndex ?? null : null,
      isGameOver: Boolean(state && typeof state === 'object' && state.isGameOver),
      productMatches: productMatches.length,
      productActive: Boolean(productActive)
    };
  });
  report.authorTable = table;
  if (table.hands[0] !== 1 || table.currentPlayerIndex !== 0 || table.isGameOver) {
    throw new Error(`author table ${JSON.stringify(table)}`);
  }
  if (table.productActive || table.productMatches !== 0) {
    throw new Error('author flow wrote the product database');
  }
  await shot(page, 'author-near-end.png');
  await context.close();
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  fs.writeFileSync(path.join(evidenceDir, 'failure.json'), JSON.stringify(report, null, 2));
  throw error;
} finally {
  if (vite.pid) {
    try {
      execSync(
        `powershell -NoProfile -Command "taskkill /PID ${vite.pid} /T /F"`,
        { stdio: 'ignore' }
      );
    } catch {
      /* the server already stopped */
    }
  }
}
