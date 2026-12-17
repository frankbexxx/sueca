/**
 * D27. A consult pauses only a match that was running.
 * Closing it resumes only the pause that this consult started.
 * Continuar/Auto is a separate preference and is not an input here.
 */
export function consultShouldPause(alreadyPaused: boolean, panelAlreadyHolding: boolean): boolean {
  return !alreadyPaused && !panelAlreadyHolding;
}

export function consultReleaseShouldResume(heldByPanel: boolean, stillPaused: boolean): boolean {
  return heldByPanel && stillPaused;
}
