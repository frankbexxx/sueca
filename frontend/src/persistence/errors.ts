export class PersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotWriterError extends PersistenceError {}

export class StaleWriterError extends PersistenceError {}

export class StaleRevisionError extends PersistenceError {}

export class ReplacementNotConfirmedError extends PersistenceError {}

export class ModalityMismatchError extends PersistenceError {}

export class ExclusiveLifecycleError extends PersistenceError {}

export class UnknownMatchError extends PersistenceError {}

export class PersistenceUnavailableError extends PersistenceError {}

export class PersistenceQuotaError extends PersistenceError {}

export class AmbiguousOriginError extends PersistenceError {}

/** Maps a storage failure to a persistent error. Never selects the memory store. */
export function storageFailure(error: unknown): PersistenceError {
  if (error instanceof PersistenceError) return error;
  const name =
    error && typeof error === 'object' && 'name' in error ? String((error as { name: unknown }).name) : '';
  if (name === 'QuotaExceededError') return new PersistenceQuotaError('storage quota exceeded');
  const message = error instanceof Error ? error.message : 'IndexedDB is unavailable';
  return new PersistenceUnavailableError(message);
}
