/**
 * DEV fixtures stay in memory.
 * They must not delete, replace, or update saved user data.
 */

export function devFixtureBlocksUserDataWrites(isolated: boolean): boolean {
  return isolated;
}
