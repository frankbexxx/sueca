import { isMatchResult } from '../models/matchResult';
import type { GameState } from '../types/game';
import { completionFromEngine, type CompletionInput } from './completionPayload';
import type { PersistenceGateway } from './gateway';
import type { ModalityId } from './modality';
import { classifyPersistedSession, snapshotIsTerminal } from './terminalClass';
import type { MatchIdentity } from './types';

export type ReconcileResult =
  | { status: 'missing' }
  | { status: 'active'; matchId: string }
  | { status: 'completed'; matchId: string; already: boolean }
  | { status: 'archived-legacy'; matchId: string }
  | { status: 'archived-ambiguous'; matchId: string; already: boolean }
  | { status: 'archived-unresolved'; matchId: string }
  | { status: 'abandoned'; matchId: string }
  | { status: 'completed-without-record'; matchId: string }
  | { status: 'unresolved'; matchId: string };

function engineInput(modalityId: ModalityId, state: unknown): CompletionInput | null {
  if (!state || typeof state !== 'object') return null;
  const game = state as GameState;
  if (!isMatchResult(game.matchResult)) return null;
  const localTeam = game.players?.[0]?.team ?? null;
  const scores =
    game.matchResult.kind === 'individual'
      ? { players: [] as number[] }
      : { team1: game.gameScore?.team1, team2: game.gameScore?.team2 };
  return completionFromEngine({
    modalityId,
    result: game.matchResult,
    localPlayerIndex: 0,
    localTeam,
    finalScores: scores,
    summary: 'reconciled'
  });
}

/**
 * The legacy history names this matchId. A score, a name or a summary is not evidence.
 * A result inside the snapshot is not evidence that the result was never counted.
 */
export function legacyMatchEvidence(matchId: string, records: { id: string }[]): boolean {
  return records.some((row) => row.id === matchId);
}

function provenNotRecorded(match: MatchIdentity): boolean {
  return match.resultAuthority === 'indexed-exclusive';
}

/**
 * Frees one modality from a terminal or abandoned snapshot.
 * A proven legacy result is not counted again.
 * A match created on the indexed path, with an engine result, completes once.
 * Anything else terminal is archived. Counters stay unchanged and the snapshot is kept.
 */
export async function reconcileTerminalSlot(
  gateway: PersistenceGateway,
  modalityId: ModalityId,
  records: { id: string }[] = []
): Promise<ReconcileResult> {
  const active = await gateway.readActive(modalityId);
  if (!active) {
    return { status: 'missing' };
  }
  const legacyResultEvidenced = legacyMatchEvidence(active.matchId, records);
  const match = await gateway.readMatch(active.matchId);
  if (!match) return { status: 'unresolved', matchId: active.matchId };
  const completion = await gateway.readCompletion(active.matchId);
  const abandon = await gateway.readAbandon(active.matchId);
  if (completion) {
    await gateway.finishMatch({
      matchId: active.matchId,
      expectedRevision: match.revision,
      state: active.state,
      result: {
        resultKind: completion.resultKind,
        winner: completion.winner,
        ...(completion.tiedSeats ? { tiedSeats: completion.tiedSeats } : {}),
        localPlayerWon: completion.localPlayerWon,
        finalScores: completion.finalScores,
        summary: completion.summary
      }
    });
    return { status: 'completed', matchId: active.matchId, already: true };
  }
  if (abandon || match.lifecycleStatus === 'abandoned') {
    if (!abandon && match.lifecycleStatus === 'abandoned') {
      return { status: 'abandoned', matchId: active.matchId };
    }
    await gateway.abandonMatch(active.matchId);
    return { status: 'abandoned', matchId: active.matchId };
  }
  const terminal = snapshotIsTerminal(active.state) || match.lifecycleStatus === 'completed';
  const sessionClass = classifyPersistedSession({
    lifecycleStatus: match.lifecycleStatus,
    isGameOver: snapshotIsTerminal(active.state),
    legacyResultEvidenced
  });
  if (!terminal && sessionClass === 'A') return { status: 'active', matchId: active.matchId };
  if (sessionClass === 'B' || legacyResultEvidenced) {
    const engine = engineInput(modalityId, active.state);
    if (engine) {
      await gateway.finishMatch({
        matchId: active.matchId,
        expectedRevision: match.revision,
        state: active.state,
        result: engine,
        countStatistics: false
      });
    } else {
      await gateway.archiveTerminal({
        matchId: active.matchId,
        expectedRevision: match.revision,
        reconciliation: 'legacy-registered',
        preservedState: active.state
      });
    }
    return { status: 'archived-legacy', matchId: active.matchId };
  }
  const engine = engineInput(modalityId, active.state);
  if (provenNotRecorded(match) && engine) {
    const finished = await gateway.finishMatch({
      matchId: active.matchId,
      expectedRevision: match.revision,
      state: active.state,
      result: engine,
      allowCompletedWithoutRecord: match.lifecycleStatus === 'completed'
    });
    return { status: 'completed', matchId: active.matchId, already: finished.already };
  }
  if (provenNotRecorded(match)) {
    await gateway.archiveTerminal({
      matchId: active.matchId,
      expectedRevision: match.revision,
      reconciliation: 'indexed-unresolved',
      preservedState: active.state
    });
    return { status: 'archived-unresolved', matchId: active.matchId };
  }
  const archived = await gateway.archiveTerminal({
    matchId: active.matchId,
    expectedRevision: match.revision,
    reconciliation: 'ambiguous',
    preservedState: active.state
  });
  return { status: 'archived-ambiguous', matchId: active.matchId, already: archived.already };
}
