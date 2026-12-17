import { describe, expect, it } from 'vitest';
import { resolveGeometryLayoutProfile } from './geometryLayoutProfile';

describe('resolveGeometryLayoutProfile', () => {
  it('Sueca Phaser → commonTable', () => {
    expect(resolveGeometryLayoutProfile({ variant: 'sueca', tableRenderer: 'phaser' })).toBe(
      'commonTable'
    );
  });

  it('Spades and Hearts Phaser keep their own HUD profiles', () => {
    expect(resolveGeometryLayoutProfile({ variant: 'spades', tableRenderer: 'phaser' })).toBe(
      'commonTableSpades'
    );
    expect(resolveGeometryLayoutProfile({ variant: 'hearts', tableRenderer: 'phaser' })).toBe(
      'commonTableHearts'
    );
  });

  it('King Phaser → commonTableKing', () => {
    expect(
      resolveGeometryLayoutProfile({ variant: 'king', tableRenderer: 'phaser' })
    ).toBe('commonTableKing');
  });

  it('Sueca + DOM (multiplayer / forced DOM) → default', () => {
    expect(
      resolveGeometryLayoutProfile({ variant: 'sueca', tableRenderer: 'dom' })
    ).toBe('default');
  });
});
