/** The table may appear only after a recovered snapshot is the model. A new match is the other path. */
export function recoveryTablePending(input: {
  indexedResume: boolean;
  multiplayer: boolean;
  freshStart: boolean;
  presented: boolean;
}): boolean {
  return input.indexedResume && !input.multiplayer && !input.freshStart && !input.presented;
}
