import { describe, expect, it } from 'vitest';
import { getSpadesState, isBlindNilDecisionPending } from '../models/games/SpadesGame';
import { getKingPtState } from '../models/games/KingPtGame';
import { modalOwnsInteraction, pinNoticeFor } from './recoveryExclusivity';
import { recoveryPanelCases } from './recoveryPanels';

const clear = {
  recoveryNotice: false,
  persistenceHold: null,
  replacePrompt: false,
  ambiguousBlocked: false,
  terminalHeld: false,
  invalidSnapshot: false
};

describe('recovery dialog owns the table', () => {
  it('keeps decision sheets unmounted while Retomar is waiting', () => {
    expect(modalOwnsInteraction({ ...clear, recoveryNotice: true })).toBe(true);
  });

  it('keeps them unmounted while another blocking dialog is up', () => {
    expect(modalOwnsInteraction({ ...clear, persistenceHold: 'writer-lost' })).toBe(true);
    expect(modalOwnsInteraction({ ...clear, replacePrompt: true })).toBe(true);
  });

  it('releases the sheets only after every blocking dialog is gone', () => {
    expect(modalOwnsInteraction(clear)).toBe(false);
  });

  it('confirms a pin only after the write is reported', () => {
    expect(pinNoticeFor('pinned')).toBe('success');
    expect(pinNoticeFor('failed')).toBe('failure');
    expect(pinNoticeFor('idle')).toBe('failure');
    expect(pinNoticeFor('ambiguous')).toBe('none');
  });
});

describe('recovered phases keep their pending decision', () => {
  const cases = recoveryPanelCases();

  it('covers the regulatory surfaces that can cover Retomar', () => {
    expect(cases.map((item) => item.id)).toEqual([
      'sueca-trick',
      'hearts-pass',
      'spades-bid',
      'spades-blind-nil',
      'spades-nil',
      'king-reveal',
      'king-auction',
      'king-negotiation',
      'king-eight',
      'king-setup',
      'king-synthetic'
    ]);
  });

  it('leaves the spades bid on the human seat', () => {
    for (const id of ['spades-bid', 'spades-blind-nil', 'spades-nil'] as const) {
      const item = cases.find((entry) => entry.id === id);
      const spades = getSpadesState(item!.state);
      expect(spades.waitingForBids).toBe(true);
      expect(spades.currentBidderIndex).toBe(0);
      expect(isBlindNilDecisionPending(spades, 0)).toBe(id === 'spades-blind-nil');
      expect(item!.panelTestId).toBe('spades-bid-surface');
    }
  });

  it('points each king phase at the sheet that phase already uses', () => {
    const reveal = cases.find((entry) => entry.id === 'king-reveal');
    expect(getKingPtState(reveal!.state).phase).toBe('koh_reveal');
    expect(reveal!.panelTestId).toBe('king-koh-overlay');
    for (const id of ['king-auction', 'king-negotiation', 'king-eight', 'king-setup'] as const) {
      const item = cases.find((entry) => entry.id === id);
      expect(item!.panelTestId).toBe('king-festa-sheet');
      expect(item!.marker).toContain('waiting:true');
    }
    const synthetic = cases.find((entry) => entry.id === 'king-synthetic');
    expect(synthetic!.marker).toContain('synthetic:true');
  });
});
