import {
  KingAuctionHistoryEntry,
  KingBid,
  KingFestaPhase
} from './kingContracts';

/** Timeline visible for beneficiary read-through of the auction. */
export function shouldShowKingAuctionTimeline(phase: KingFestaPhase): boolean {
  return (
    phase === 'auction' ||
    phase === 'auction_result' ||
    phase === 'negotiation' ||
    phase === 'negotiation_counter'
  );
}

export function appendKingAuctionHistory(
  history: KingAuctionHistoryEntry[],
  seat: number,
  action: 'bid' | 'pass',
  bid?: Pick<KingBid, 'amount' | 'bidType'>
): KingAuctionHistoryEntry[] {
  const sequence = history.length + 1;
  if (action === 'pass') {
    return [...history, { seat, action: 'pass', sequence }];
  }
  return [
    ...history,
    {
      seat,
      action: 'bid',
      amount: bid?.amount,
      bidType: bid?.bidType,
      sequence
    }
  ];
}

/** Two-line cell: the name stays on the first line; the offer and points stay together. */
export function formatAuctionHistoryParts(
  entry: KingAuctionHistoryEntry,
  name: string | undefined,
  locale: 'pt' | 'en' = 'pt'
): { name: string; detail: string } {
  const who = (name ?? '').trim() || `P${entry.seat + 1}`;
  if (entry.action === 'pass') {
    return { name: who, detail: locale === 'pt' ? 'Passou' : 'Passed' };
  }
  const amount = entry.amount ?? 0;
  const points = entry.bidType === 'null' ? amount * 75 : amount * 25;
  const kind =
    entry.bidType === 'null'
      ? locale === 'pt'
        ? 'nulos'
        : 'null'
      : locale === 'pt'
        ? 'positivas'
        : 'positive';
  return { name: who, detail: `${amount} ${kind} · ${points} pts` };
}

/** Full history line: player, offer or pass, and the point equivalent. */
export function formatAuctionHistoryLine(
  entry: KingAuctionHistoryEntry,
  name: string | undefined,
  locale: 'pt' | 'en' = 'pt'
): string {
  const parts = formatAuctionHistoryParts(entry, name, locale);
  return `${parts.name} · ${parts.detail}`;
}

/** Compact chip label: `6`, `2N`, or `PASS`. */
export function formatAuctionHistoryChipValue(
  entry: KingAuctionHistoryEntry,
  locale: 'pt' | 'en' = 'pt'
): string {
  if (entry.action === 'pass') {
    return 'PASS';
  }
  const amount = entry.amount ?? 0;
  if (entry.bidType === 'null') {
    return locale === 'pt' ? `${amount}N` : `${amount}N`;
  }
  return String(amount);
}

export function shortAuctionSeatLabel(name: string | undefined, seat: number): string {
  const raw = (name ?? '').trim();
  const playerMatch = /^Player\s*(\d+)$/i.exec(raw);
  if (playerMatch) return `P${playerMatch[1]}`;
  if (/^P\d+$/i.test(raw)) return raw.toUpperCase();
  if (raw.length > 0 && raw.length <= 8) return raw;
  return `P${seat + 1}`;
}

export function buildDevAuctionHistoryFromActions(
  order: number[],
  actions: Partial<Record<number, KingBid | 'pass'>>
): KingAuctionHistoryEntry[] {
  let history: KingAuctionHistoryEntry[] = [];
  for (const seat of order) {
    const action = actions[seat];
    if (action === undefined) continue;
    if (action === 'pass') {
      history = appendKingAuctionHistory(history, seat, 'pass');
    } else {
      history = appendKingAuctionHistory(history, seat, 'bid', action);
    }
  }
  return history;
}
