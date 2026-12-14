/**
 * While a blocking dialog owns the table, decision sheets stay unmounted.
 * Pending regulatory state remains in the engine. This is not a stacking fix.
 */
export function modalOwnsInteraction(input: {
  recoveryNotice: boolean;
  persistenceHold: string | null;
  replacePrompt: boolean;
  ambiguousBlocked: boolean;
  terminalHeld: boolean;
  invalidSnapshot: boolean;
}): boolean {
  return (
    input.recoveryNotice ||
    input.persistenceHold != null ||
    input.replacePrompt ||
    input.ambiguousBlocked ||
    input.terminalHeld ||
    input.invalidSnapshot
  );
}

/** Success is only the committed pin. A dialog or a failure never uses that notice. */
export function pinNoticeFor(
  result: 'pinned' | 'ambiguous' | 'idle' | 'failed'
): 'success' | 'failure' | 'none' {
  if (result === 'pinned') return 'success';
  if (result === 'ambiguous') return 'none';
  return 'failure';
}
