/**
 * Real Chromium autosave probe for F3.3.
 * Fresh profile. Database suecaoPersistence-f33. Does not open the author's data.
 * Evidence is written only under F3.3.
 */
import esbuild from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(import.meta.dirname, '..');
const outfile = path.join(os.tmpdir(), 'suecao-f33-probe.js');
const evidenceDir = 'E:\\SUECAO_EVIDENCE\\2026-12-13\\F3.3';
const idbName = 'suecaoPersistence-f33';

await esbuild.build({
  absWorkingDir: root,
  entryPoints: ['src/persistence/f33Probe.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'F33Probe',
  platform: 'browser',
  outfile
});

const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>F3.3</title>');
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'suecao-f33-profile-'));

function sameRows(before, after) {
  return (
    before.length === after.length &&
    before.every((row, index) => {
      const next = after[index];
      return (
        row.modalityId === next.modalityId &&
        row.matchId === next.matchId &&
        row.revision === next.revision &&
        row.hash === next.hash &&
        row.revision > 0
      );
    })
  );
}

let evidence = {
  kind: 'save-and-reopen-snapshot',
  fullResume: false,
  f34: 'NOT STARTED',
  databaseName: idbName,
  saved: [],
  reopened: [],
  processRestartMatched: false,
  error: ''
};

try {
  const context = await chromium.launchPersistentContext(userDataDir, { headless: true });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(url);
  await page.addScriptTag({ path: outfile });
  await page.evaluate((databaseName) => window.F33Probe.resetAutosaveDatabase(databaseName), idbName);
  evidence.saved = await page.evaluate(
    (databaseName) => window.F33Probe.saveSixModalities(databaseName),
    idbName
  );
  await context.close();

  const restarted = await chromium.launchPersistentContext(userDataDir, { headless: true });
  const reopened = restarted.pages()[0] ?? (await restarted.newPage());
  await reopened.goto(url);
  await reopened.addScriptTag({ path: outfile });
  evidence.reopened = await reopened.evaluate(
    (databaseName) => window.F33Probe.readConfirmed(databaseName),
    idbName
  );
  evidence.processRestartMatched = sameRows(
    evidence.saved.map((row) => ({
      modalityId: row.modalityId,
      matchId: row.matchId,
      revision: row.revision,
      hash: row.hash
    })),
    evidence.reopened
  );
  await restarted.close();
} catch (error) {
  evidence.error = error instanceof Error ? error.stack ?? error.message : String(error);
} finally {
  server.close();
  fs.mkdirSync(evidenceDir, { recursive: true });
  const target = path.join(evidenceDir, 'chromium-autosave.json');
  if (fs.existsSync(target)) {
    throw new Error(`evidence already exists: ${target}`);
  }
  fs.writeFileSync(target, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({
    processRestartMatched: evidence.processRestartMatched,
    error: evidence.error,
    revisions: evidence.saved.map((row) => ({
      modalityId: row.modalityId,
      revision: row.revision,
      equal: row.equal,
      elapsedMs: row.elapsedMs,
      writes: row.acceptedWrites
    }))
  }, null, 2));
  if (!evidence.processRestartMatched) process.exitCode = 1;
}
