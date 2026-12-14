/**
 * Development table for the author's visual check.
 * Uses its own IndexedDB name and does not read the saved statistics or history.
 */
export const AUTHOR_VALIDATION_DB = 'suecaoPersistence-f35a-author';

export function authorValidationRequested(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('f35aAuthor') === '1';
}
