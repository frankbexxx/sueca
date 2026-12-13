/**
 * Real Chromium IndexedDB probes for F3.2 and F3.2A.
 * Uses a fresh browser profile and test database names. Does not open the author's data.
 * Evidence for this run is written only under F3.2A.
 */
import esbuild from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const outfile = path.join(os.tmpdir(), 'suecao-f32a-probe.js');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-13\\F3.2A';
const idbName = 'suecaoPersistence-f32a-idb';
const concurrencyName = 'suecaoPersistence-f32a-concurrency';

await esbuild.build({
  absWorkingDir: root,
  entryPoints: ['src/persistence/chromiumProbe.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'F32Probe',
  platform: 'browser',
  outfile
});

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>F3.2A</title>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch();
const context = await browser.newContext();
const pageA = await context.newPage();
const pageB = await context.newPage();

async function boot(page) {
  await page.goto(url);
  await page.addScriptTag({ path: outfile });
}

async function call(page, op, payload = {}) {
  return page.evaluate(async ({ op, payload }) => window.F32Probe.invoke(op, payload), { op, payload });
}

async function connect(page, writerId, databaseName) {
  return page.evaluate(
    async ({ writerId, databaseName }) => window.F32Probe.connect(writerId, databaseName),
    { writerId, databaseName }
  );
}

async function reset(page, databaseName) {
  return page.evaluate(async (databaseName) => window.F32Probe.resetDatabase(databaseName), databaseName);
}

async function quietReset(databaseName) {
  for (const page of [pageA, pageB]) {
    if (page.isClosed()) continue;
    await page.evaluate(() => window.F32Probe.disconnect()).catch(() => undefined);
  }
  await reset(pageB, databaseName);
}

function failed(checks) {
  return Object.entries(checks)
    .filter(([, ok]) => ok !== true)
    .map(([id]) => id);
}

try {
  await boot(pageA);
  await boot(pageB);
  const indexedDb = await pageA.evaluate(async (databaseName) => window.F32Probe.runIndexedDbSuite(databaseName), idbName);
  const openError = await pageA.evaluate(async () => window.F32Probe.expectOpenRejected('error'));
  const openBlocked = await pageA.evaluate(async () => window.F32Probe.expectOpenRejected('blocked'));
  indexedDb.openRejected = openError.name === 'PersistenceUnavailableError';
  indexedDb.openBlocked = openBlocked.name === 'PersistenceUnavailableError';

  const concurrency = {};
  await reset(pageA, concurrencyName);
  await connect(pageA, 'writer-a', concurrencyName);
  await connect(pageB, 'writer-b', concurrencyName);
  const [simA, simB] = await Promise.all([call(pageA, 'acquire'), call(pageB, 'acquire')]);
  const simRoles = [simA.value?.role, simB.value?.role].sort();
  concurrency.C08 = simA.ok && simB.ok && simRoles[0] === 'reader' && simRoles[1] === 'writer';
  const winner = simA.value?.role === 'writer' ? pageA : pageB;
  const loser = winner === pageA ? pageB : pageA;
  const sole = await call(winner, 'begin', { modalityId: 'hearts', state: { sole: true } });
  const blocked = await call(loser, 'begin', { modalityId: 'sueca', state: { blocked: true } });
  concurrency.C08 = concurrency.C08 && sole.ok === true && blocked.ok === false && blocked.name === 'NotWriterError';

  await quietReset(concurrencyName);
  await connect(pageA, 'writer-a', concurrencyName);
  await connect(pageB, 'writer-b', concurrencyName);
  const claimA = await call(pageA, 'acquire');
  const claimB = await call(pageB, 'acquire');
  const begun = await call(pageA, 'begin', { modalityId: 'sueca', state: { step: 1 } });
  const readerWrite = await call(pageB, 'begin', { modalityId: 'hearts', state: { blocked: true } });
  const writerCommit = await call(pageA, 'commit', { modalityId: 'sueca', expectedRevision: 1, state: { step: 2 } });
  concurrency.C01 = claimA.ok === true && claimA.value?.role === 'writer' && begun.ok === true && writerCommit.ok === true;
  concurrency.C02 = claimB.ok === true && claimB.value?.role === 'reader' && readerWrite.ok === false && readerWrite.name === 'NotWriterError';

  const released = await call(pageA, 'release');
  const takenClean = await call(pageB, 'acquire');
  const cleanWrite = await call(pageB, 'commit', { modalityId: 'sueca', expectedRevision: 2, state: { handed: true } });
  concurrency.C03 = released.ok === true && takenClean.value?.role === 'writer' && cleanWrite.ok === true;

  await quietReset(concurrencyName);
  await connect(pageA, 'writer-a', concurrencyName);
  await connect(pageB, 'writer-b', concurrencyName);
  await call(pageA, 'acquire');
  const backgroundMatch = await call(pageA, 'begin', { modalityId: 'sueca', state: { background: true } });
  let hidden = false;
  let hideError = '';
  let cdp = null;
  try {
    cdp = await context.newCDPSession(pageA);
    await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
    hidden = true;
  } catch (error) {
    hideError = error instanceof Error ? error.message : String(error);
  }
  await pageB.bringToFront();
  await pageB.waitForTimeout(16_000);
  const takeover = await call(pageB, 'acquire');
  if (cdp && hidden) {
    await cdp.send('Page.setWebLifecycleState', { state: 'active' }).catch(() => undefined);
  }
  const visibility = await pageA.evaluate(() => document.visibilityState);
  const staleWrite = await call(pageA, 'commit', {
    modalityId: 'sueca',
    expectedRevision: 1,
    state: { returned: true }
  });
  const further = [];
  for (const op of ['pin', 'restore', 'begin', 'complete', 'abandon', 'migrate', 'release']) {
    const payload =
      op === 'begin'
        ? { modalityId: 'hearts', state: { late: true } }
        : op === 'complete' || op === 'abandon'
          ? { matchId: backgroundMatch.value?.matchId }
          : op === 'migrate'
            ? { bundle: { sessions: {} } }
            : { modalityId: 'sueca' };
    further.push(await call(pageA, op, payload));
  }
  const still = await call(pageB, 'readMatch', { matchId: backgroundMatch.value?.matchId });
  const resumed = await call(pageB, 'commit', {
    modalityId: 'sueca',
    expectedRevision: 1,
    state: { owner: 'b' }
  });
  concurrency.C05 = takeover.value?.role === 'writer';
  concurrency.C06 = takeover.value?.role === 'writer' && takeover.value?.epoch > claimA.value?.epoch;
  concurrency.C07 =
    staleWrite.ok === false &&
    staleWrite.name === 'StaleWriterError' &&
    further.every((item) => item.ok === false) &&
    still.value?.revision === 1 &&
    resumed.ok === true &&
    resumed.value?.revision === 2;
  concurrency.backgroundHidden = hidden || visibility === 'hidden';
  concurrency.visibility = visibility;
  concurrency.hideError = hideError;

  await quietReset(concurrencyName);
  const pageC = await context.newPage();
  await boot(pageC);
  await connect(pageC, 'writer-c', concurrencyName);
  await connect(pageB, 'writer-b', concurrencyName);
  await call(pageC, 'acquire');
  const crashed = await call(pageC, 'begin', { modalityId: 'king-normal', state: { crash: true } });
  await pageC.close();
  const duringFence = await call(pageB, 'acquire');
  await pageB.waitForTimeout(16_000);
  const afterCrash = await call(pageB, 'acquire');
  const recovered = await call(pageB, 'commit', {
    modalityId: 'king-normal',
    expectedRevision: 1,
    state: { recovered: true }
  });
  concurrency.C04 =
    duringFence.value?.role === 'reader' &&
    afterCrash.value?.role === 'writer' &&
    recovered.ok === true &&
    crashed.ok === true;

  fs.mkdirSync(evidenceDir, { recursive: true });
  const evidence = {
    date: '2026-12-13',
    engine: 'playwright-chromium',
    profile: 'fresh',
    indexedDb,
    concurrency
  };
  fs.writeFileSync(path.join(evidenceDir, 'chromium-indexeddb.json'), JSON.stringify(evidence, null, 2));
  const idbFailed = failed(indexedDb);
  const concurrencyFailed = failed({
    C01: concurrency.C01,
    C02: concurrency.C02,
    C03: concurrency.C03,
    C04: concurrency.C04,
    C05: concurrency.C05,
    C06: concurrency.C06,
    C07: concurrency.C07,
    C08: concurrency.C08
  });
  if (idbFailed.length || concurrencyFailed.length) {
    throw new Error(`failed checks: idb=${idbFailed.join(',') || 'none'} concurrency=${concurrencyFailed.join(',') || 'none'}`);
  }
  console.log(JSON.stringify({ indexedDb, concurrency }));
} finally {
  await browser.close();
  server.close();
  fs.rmSync(outfile, { force: true });
}
