import { historyFieldsFromMatchResult } from '../models/matchResult';
import type { MatchResult } from '../types/matchResult';
import type { ModalityId } from './modality';
import type { CompletionRecord } from './types';

export type CompletionInput = Omit<
  CompletionRecord,
  'matchId' | 'modalityId' | 'completedAt' | 'revision'
>;

/**
 * One completion from the engine result.
 * King shared winners count as one local win. The engine result is not settled again.
 */
export function completionFromEngine(input: {
  modalityId: ModalityId;
  result: MatchResult;
  localPlayerIndex: number;
  localTeam: 1 | 2 | null;
  finalScores: CompletionInput['finalScores'];
  summary: string;
}): CompletionInput {
  const fields = historyFieldsFromMatchResult(input.result, input.localTeam, input.localPlayerIndex);
  const tied =
    input.result.kind === 'individual' && input.result.winnerSeats.length > 1
      ? [...input.result.winnerSeats]
      : fields.tiedSeats;
  let localPlayerWon = fields.playerWon;
  if (
    (input.modalityId === 'king-normal' || input.modalityId === 'king-synthetic') &&
    input.result.kind === 'individual' &&
    input.result.winnerSeats.includes(input.localPlayerIndex)
  ) {
    localPlayerWon = true;
  }
  return {
    resultKind: fields.resultKind,
    winner: fields.winner,
    ...(tied && tied.length > 0 ? { tiedSeats: [...tied] } : {}),
    localPlayerWon,
    finalScores: input.finalScores,
    summary: input.summary
  };
}
