import React, { useEffect, useState } from 'react';
import { GameState, Suit } from '../types/game';
import { getKingPtState } from '../models/games/KingPtGame';
import { KingBidType, KingFestaChoice, KingNegotiationLine } from '../models/games/king/kingContracts';
import {
  amountAfterBidTypeChange,
  clampBidAmountForType,
  defaultBidAmountForType,
  classifyKingNegotiationProposal,
  bidAbsoluteValue,
  formatBid,
  lowestBeatingAmount,
  lowestNegotiationAmount,
  maxBidAmountForType
} from '../models/games/king/kingAuction';
import { kingFallbackBody } from '../models/games/king/kingFestaFallbackCopy';
import {
  resolveBuyerModalityAvailability,
  resolveFallbackActionsAvailability,
  resolveKingFestaUiView,
  resolveNegotiationOwnerActionsAvailability
} from '../models/games/king/kingFestaActionAvailability';
import { buildFestaSetupSummaryLines } from '../models/games/king/kingFestaSetupSummary';
import { KingAuctionTimeline } from './KingAuctionTimeline';
import { useLanguage } from '../i18n/useLanguage';
import { CanonicalDecisionSurface } from './CanonicalDecisionSurface';
import './VariantModals.css';

function festaLocale(language: string): 'pt' | 'en' {
  return language === 'en' ? 'en' : 'pt';
}

/**
 * Step 3C — Festa shell in canonical decisionSheetRect.
 * Height authority = SceneGeometry; body scrolls when content exceeds the zone.
 */
const FestaSheet: React.FC<{
  header?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  compact?: boolean;
  setup?: boolean;
}> = ({ header, children, footer, compact = false, setup = false }) => (
  <CanonicalDecisionSurface zone="decisionSheetRect" align="end">
    <div
      className={`variant-modal variant-modal--bottom-sheet king-festa-sheet${
        compact ? ' variant-modal--festa-compact' : ''
      }${setup ? ' variant-modal--festa-setup' : ''}`}
      data-testid="king-festa-sheet"
    >
      {header ? (
        <div className="king-festa-sheet__header" data-testid="king-festa-sheet-header">
          {header}
        </div>
      ) : null}
      <div className="king-festa-sheet__body" data-testid="king-festa-sheet-body">
        {children}
      </div>
      {footer ? (
        <div className="king-festa-sheet__footer" data-testid="king-festa-sheet-footer">
          {footer}
        </div>
      ) : null}
    </div>
  </CanonicalDecisionSurface>
);

const SUITS: { id: Suit; label: string; short: string }[] = [
  { id: 'clubs', label: '♣ Paus', short: '♣ Paus' },
  { id: 'diamonds', label: '♦ Ouros', short: '♦ Ouros' },
  { id: 'hearts', label: '♥ Copas', short: '♥ Copas' },
  { id: 'spades', label: '♠ Espadas', short: '♠ Espadas' }
];

interface FestaActionButtonProps {
  label: string;
  onClick: () => void;
  primary?: boolean;
  enabled?: boolean;
  disabledReason?: string;
  selected?: boolean;
}

const FestaActionButton: React.FC<FestaActionButtonProps> = ({
  label,
  onClick,
  primary = false,
  enabled = true,
  disabledReason,
  selected
}) => {
  // KING DENSITY — hide unavailable actions instead of large disabled groups.
  if (!enabled) {
    void disabledReason;
    return null;
  }
  return (
    <div className="king-festa-action-wrap">
      <button
        type="button"
        className={`sueca-btn${primary ? ' sueca-btn--primary' : ''}${
          selected ? ' sueca-btn--toggle-on' : ''
        }`}
        aria-pressed={selected}
        onClick={onClick}
      >
        {label}
      </button>
    </div>
  );
};

interface AuctionToolbarProps {
  bidType: KingBidType;
  bidAmount: number;
  /** Legal floor for the current type (auction must beat standing). */
  amountFloor?: number;
  /** When set, a null floor means that type cannot change the winner. */
  typeFloors?: Partial<Record<KingBidType, number | null>>;
  onBidTypeChange: (type: KingBidType) => void;
  onBidAmountChange: (amount: number) => void;
  onOffer: () => void;
  onPass?: () => void;
  passLabel?: string;
  offerLabel?: string;
  locale?: 'pt' | 'en';
}

/** UX-FESTA-02 — compact − / value / + (no native number spinner). */
const BidAmountStepper: React.FC<{
  value: number;
  min: number;
  max: number;
  locale: 'pt' | 'en';
  onChange: (next: number) => void;
}> = ({ value, min, max, locale, onChange }) => (
  <div
    className="king-auction-amount-stepper"
    role="group"
    aria-label={locale === 'en' ? 'Number of tricks' : 'Número de vazas'}
  >
    <button
      type="button"
      className="king-auction-amount-stepper__btn"
      aria-label={locale === 'en' ? 'Fewer tricks' : 'Diminuir vazas'}
      disabled={value <= min}
      onClick={() => onChange(value - 1)}
    >
      −
    </button>
    <span className="king-auction-amount-stepper__value" aria-live="polite" aria-atomic="true">
      {value}
    </span>
    <button
      type="button"
      className="king-auction-amount-stepper__btn"
      aria-label={locale === 'en' ? 'More tricks' : 'Aumentar vazas'}
      disabled={value >= max}
      onClick={() => onChange(value + 1)}
    >
      +
    </button>
  </div>
);

const AuctionToolbar: React.FC<AuctionToolbarProps> = ({
  bidType,
  bidAmount,
  amountFloor = 1,
  typeFloors,
  onBidTypeChange,
  onBidAmountChange,
  onOffer,
  onPass,
  passLabel = 'Passar',
  offerLabel = 'Oferecer',
  locale = 'pt'
}) => {
  const floorFor = (type: KingBidType): number | null => {
    if (typeFloors && type in typeFloors) return typeFloors[type] ?? null;
    return amountFloor;
  };
  const activeFloor = floorFor(bidType);
  const min = Math.max(1, activeFloor ?? 1);
  const max = maxBidAmountForType(bidType);
  const offerDisabled = activeFloor == null || bidAmount < activeFloor || bidAmount > max;
  const handleTypeChange = (type: KingBidType) => {
    const floor = floorFor(type);
    if (floor == null) return;
    onBidTypeChange(type);
    onBidAmountChange(amountAfterBidTypeChange(type, floor));
  };
  const handleAmountChange = (next: number) => {
    if (activeFloor == null) return;
    onBidAmountChange(clampBidAmountForType(bidType, next, activeFloor));
  };

  const positiveLabel = locale === 'en' ? 'Positive' : 'Positivas';
  const nullLabel = locale === 'en' ? 'Nulls' : 'Nulos';
  const typeLabel = locale === 'en' ? 'Offer type' : 'Tipo de oferta';

  return (
    <div className="king-auction-toolbar">
      <div className="king-auction-type" role="group" aria-label={typeLabel}>
        {(['positive', 'null'] as KingBidType[]).map((type) => {
          const selected = bidType === type;
          const typeDisabled = floorFor(type) == null;
          return (
            <button
              key={type}
              type="button"
              className={`king-festa-choice-btn king-auction-type__btn${
                selected ? ' king-festa-choice-btn--selected' : ''
              }`}
              aria-pressed={selected}
              disabled={typeDisabled}
              onClick={() => handleTypeChange(type)}
            >
              {type === 'positive' ? positiveLabel : nullLabel}
            </button>
          );
        })}
      </div>
      <BidAmountStepper
        value={bidAmount}
        min={min}
        max={max}
        locale={locale}
        onChange={handleAmountChange}
      />
      <span className="king-auction-toolbar__vazas" aria-hidden="true">
        {locale === 'en' ? 'Tricks' : 'Vazas'}
      </span>
      <button
        type="button"
        className="sueca-btn sueca-btn--primary sueca-btn--compact"
        disabled={offerDisabled}
        onClick={onOffer}
      >
        {offerLabel}
      </button>
      {onPass && (
        <button type="button" className="sueca-btn sueca-btn--secondary sueca-btn--compact" onClick={onPass}>
          {passLabel}
        </button>
      )}
    </div>
  );
};

interface KingFestaFlowModalProps {
  gameState: GameState;
  localPlayerIndex: number;
  onAuctionPass: () => void;
  onAuctionBid: (bidType: KingBidType, amount: number) => void;
  onAuctionContinue: () => void;
  onAcceptContract: () => void;
  onRejectContract: () => void;
  onRequestHigherBid: (bidType: KingBidType, amount: number) => void;
  onRespondHigherBid: (raise: boolean, bidType?: KingBidType, amount?: number) => void;
  onEightOrNulls: () => void;
  onRespondEight: (offerEight: boolean) => void;
  onFallback: (choice: KingFestaChoice) => void;
  onSetup: (trump: Suit | null, noTrump: boolean, firstPlayer: number) => void;
}

function negotiationLineText(
  line: KingNegotiationLine,
  name: string,
  locale: 'pt' | 'en'
): string {
  const bid =
    line.bidType && line.amount
      ? formatBid(
          { bidderIndex: line.seat, bidType: line.bidType, amount: line.amount },
          locale
        )
      : '';
  if (locale === 'en') {
    if (line.kind === 'eight_or_nulls') return `${name}: 8 or nulls.`;
    if (line.kind === 'ask') return `${name}: Asks for ${bid}.`;
    if (line.kind === 'refuses') return `${name}: Refuses the request.`;
    if (line.kind === 'accepts_request') return `${name}: Accepts the request.`;
    return `${name}: Offers ${bid}.`;
  }
  if (line.kind === 'eight_or_nulls') return `${name}: 8 ou nulos.`;
  if (line.kind === 'ask') return `${name}: Pede ${bid}.`;
  if (line.kind === 'refuses') return `${name}: Recusa o pedido.`;
  if (line.kind === 'accepts_request') return `${name}: Aceita o pedido.`;
  return `${name}: Oferece ${bid}.`;
}

export const KingFestaFlowModal: React.FC<KingFestaFlowModalProps> = ({
  gameState,
  localPlayerIndex,
  onAuctionPass,
  onAuctionBid,
  onAuctionContinue,
  onAcceptContract,
  onRejectContract,
  onRequestHigherBid,
  onRespondHigherBid,
  onEightOrNulls,
  onRespondEight,
  onFallback,
  onSetup
}) => {
  const { language } = useLanguage();
  const locale = festaLocale(language);
  const en = locale === 'en';
  const king = getKingPtState(gameState);
  const owner = gameState.players[king.festaOwnerIndex];
  const [bidType, setBidType] = useState<KingBidType>('positive');
  const [bidAmount, setBidAmount] = useState(3);
  const [setupTrump, setSetupTrump] = useState<Suit>('clubs');
  const [setupNoTrump, setSetupNoTrump] = useState(false);
  const [firstPlayer, setFirstPlayer] = useState(king.benefitOwnerIndex ?? king.festaOwnerIndex);
  const [showRaiseForm, setShowRaiseForm] = useState(false);
  const [raiseType, setRaiseType] = useState<KingBidType>('positive');
  const [raiseAmount, setRaiseAmount] = useState(() => defaultBidAmountForType('positive'));
  const [setupConfirm, setSetupConfirm] = useState(false);

  const view = resolveKingFestaUiView(king, localPlayerIndex);
  const currentAuctionPlayer =
    king.festaPhase === 'auction'
      ? (king.currentBidder ?? king.auctionOrder[king.auctionTurnIndex] ?? null)
      : null;
  const auctionTypeFloors: Record<KingBidType, number | null> = {
    positive: king.bestBid
      ? lowestBeatingAmount('positive', king.bestBid, king.auctionOrder, localPlayerIndex)
      : 1,
    null: king.bestBid
      ? lowestBeatingAmount('null', king.bestBid, king.auctionOrder, localPlayerIndex)
      : 1
  };
  useEffect(() => {
    if (view !== 'auction_turn') return;
    const floor = auctionTypeFloors[bidType];
    if (floor == null) {
      const other: KingBidType = bidType === 'positive' ? 'null' : 'positive';
      const otherFloor = auctionTypeFloors[other];
      if (otherFloor != null) {
        setBidType(other);
        setBidAmount(otherFloor);
      }
      return;
    }
    if (bidAmount < floor) setBidAmount(floor);
  }, [view, bidType, bidAmount, king.bestBid, king.auctionOrder, localPlayerIndex]);
  const negotiationTypeFloors: Record<KingBidType, number | null> = {
    positive: king.bestBid ? lowestNegotiationAmount('positive', king.bestBid) : 1,
    null: king.bestBid ? lowestNegotiationAmount('null', king.bestBid) : 1
  };
  useEffect(() => {
    const active = view === 'counter_bidder' || view === 'eight_respond' || showRaiseForm;
    if (!active) return;
    const floor = negotiationTypeFloors[raiseType];
    if (floor == null) {
      const other: KingBidType = raiseType === 'positive' ? 'null' : 'positive';
      const otherFloor = negotiationTypeFloors[other];
      if (otherFloor != null) {
        setRaiseType(other);
        setRaiseAmount(otherFloor);
      }
      return;
    }
    if (raiseAmount < floor) setRaiseAmount(floor);
  }, [view, showRaiseForm, raiseType, raiseAmount, king.bestBid]);
  const playerNames = gameState.players.map((p) => p.name);
  const negotiationDialogue =
    king.negotiationLines.length > 0 ? (
      <div data-testid="king-negotiation-dialogue">
        {king.negotiationLines.map((line, index) => (
          <p key={`${line.seat}-${line.kind}-${index}`} className="king-auction-current-bid">
            {negotiationLineText(
              line,
              gameState.players[line.seat]?.name ?? `P${line.seat + 1}`,
              locale
            )}
          </p>
        ))}
      </div>
    ) : null;
  const auctionTimeline = (
    <KingAuctionTimeline
      history={king.auctionHistory}
      playerNames={playerNames}
      festaPhase={king.festaPhase}
      bestBid={king.bestBid}
    />
  );

  if (view === 'auction_turn') {
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `Auction · ${owner?.name}'s festa` : `Leilão · festa de ${owner?.name}`}
            </h2>
            <p className="king-festa-actor">
              {en ? `Your bid, ${gameState.players[localPlayerIndex]?.name}` : `A tua licitação, ${gameState.players[localPlayerIndex]?.name}`}
            </p>
            <p className="variant-modal-hint king-auction-current-bid">
              {king.bestBid
                ? en
                  ? `Best offer: ${formatBid(king.bestBid, 'en')} (${gameState.players[king.bestBid.bidderIndex]?.name})`
                  : `Melhor oferta: ${formatBid(king.bestBid)} (${gameState.players[king.bestBid.bidderIndex]?.name})`
                : en
                  ? 'No offers yet.'
                  : 'Ainda sem ofertas.'}
            </p>
            <AuctionToolbar
              bidType={bidType}
              bidAmount={bidAmount}
              typeFloors={auctionTypeFloors}
              onBidTypeChange={setBidType}
              onBidAmountChange={setBidAmount}
              onOffer={() => {
                const floor = auctionTypeFloors[bidType];
                if (floor == null || bidAmount < floor) return;
                onAuctionBid(bidType, bidAmount);
              }}
              onPass={onAuctionPass}
              offerLabel={en ? 'Offer' : 'Oferecer'}
              passLabel={en ? 'Pass' : 'Passar'}
              locale={locale}
            />
          </>
        }
      >
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'auction_waiting') {
    const waiting = gameState.players[currentAuctionPlayer ?? 0]?.name ?? '…';
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `Auction · ${owner?.name}'s festa` : `Leilão · festa de ${owner?.name}`}
            </h2>
            <p className="king-festa-actor">
              {en ? `Bidding: ${waiting}` : `A licitar: ${waiting}`}
            </p>
            <p className="variant-modal-hint king-auction-current-bid">
              {king.bestBid
                ? en
                  ? `Best offer: ${formatBid(king.bestBid, 'en')} (${gameState.players[king.bestBid.bidderIndex]?.name})`
                  : `Melhor oferta: ${formatBid(king.bestBid)} (${gameState.players[king.bestBid.bidderIndex]?.name})`
                : en
                  ? `Waiting for ${waiting} to bid.`
                  : `A aguardar a licitação de ${waiting}.`}
            </p>
          </>
        }
      >
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'auction_continue') {
    const last = king.auctionHistory[king.auctionHistory.length - 1];
    const lastName =
      last != null ? gameState.players[last.seat]?.name ?? `P${last.seat + 1}` : '…';
    const lastLabel =
      last == null
        ? ''
        : last.action === 'pass'
          ? en
            ? 'PASS'
            : 'Passo'
          : formatBid({
              bidderIndex: last.seat,
              bidType: last.bidType ?? 'positive',
              amount: last.amount ?? 0
            }, locale);
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `Auction · ${owner?.name}'s festa` : `Leilão · festa de ${owner?.name}`}
            </h2>
            <p className="variant-modal-hint king-auction-current-bid">
              {last
                ? `${lastName} · ${lastLabel}`
                : en
                  ? 'Voice recorded.'
                  : 'Voz registada.'}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--dominant">
            <FestaActionButton primary label={en ? 'Continue' : 'Continuar'} onClick={onAuctionContinue} />
          </div>
        }
      >
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'auction_result') {
    const winnerName = king.bestBid
      ? gameState.players[king.bestBid.bidderIndex]?.name ?? '…'
      : null;
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Auction complete' : 'Leilão concluído'}</h2>
            <p className="king-festa-actor">
              {en ? `Beneficiary: ${owner?.name}` : `Beneficiário: ${owner?.name}`}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--dominant">
            <FestaActionButton
              primary
              label={
                king.bestBid
                  ? en
                    ? 'Continue to negotiation'
                    : 'Prosseguir para negociação'
                  : en
                    ? 'Choose the festa'
                    : 'Escolher a festa'
              }
              onClick={onAuctionContinue}
            />
          </div>
        }
      >
        <div className="king-festa-winner-box">
          {king.bestBid && winnerName ? (
            <>
              <p className="king-festa-winner-box__line">
                <strong>{en ? 'Winner:' : 'Vencedor:'}</strong> {winnerName}
              </p>
              <p className="king-festa-winner-box__line">
                <strong>{en ? 'Offer:' : 'Oferta:'}</strong> {formatBid(king.bestBid, locale)}
              </p>
            </>
          ) : (
            <p className="king-festa-winner-box__line">
              <strong>{en ? 'No offers' : 'Sem ofertas'}</strong>
            </p>
          )}
        </div>
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'eight_respond') {
    return (
      <FestaSheet
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? '8 or nulls' : '8 ou nulos'}</h2>
            <p className="king-festa-actor">
              {en ? `${owner?.name} declared. Your answer.` : `${owner?.name} declarou. A tua resposta.`}
            </p>
            {negotiationDialogue}
            <p className="variant-modal-hint king-festa-context-hint">
              {king.bestBid
                ? en
                  ? `Standing offer: ${formatBid(king.bestBid, 'en')}. Offer 8, refuse, or send another legal offer. Refusal keeps the standing offer. It does not choose nulls.`
                  : `Oferta vigente: ${formatBid(king.bestBid)}. Oferece 8, recusa, ou envia outra oferta legal. Recusar mantém a oferta vigente. Não escolhe nulos.`
                : en
                  ? 'Offer 8, or refuse. Refusal keeps the standing offer. It does not choose nulls.'
                  : 'Oferece 8, ou recusa. Recusar mantém a oferta vigente. Não escolhe nulos.'}
            </p>
            {king.bestBid && (
              <AuctionToolbar
                bidType={raiseType}
                bidAmount={raiseAmount}
                typeFloors={negotiationTypeFloors}
                onBidTypeChange={setRaiseType}
                onBidAmountChange={setRaiseAmount}
                onOffer={() => onRespondHigherBid(true, raiseType, raiseAmount)}
                offerLabel={en ? 'Send counter' : 'Enviar contraproposta'}
                locale={locale}
              />
            )}
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--dominant">
            <FestaActionButton
              primary
              label={en ? 'Offer 8' : 'Oferecer 8'}
              enabled={
                !!king.bestBid &&
                classifyKingNegotiationProposal(king.bestBid, {
                  bidType: 'positive',
                  amount: 8
                }) !== 'decrease' &&
                classifyKingNegotiationProposal(king.bestBid, {
                  bidType: 'positive',
                  amount: 8
                }) !== 'illegal'
              }
              onClick={() => onRespondEight(true)}
            />
            <FestaActionButton label={en ? 'Refuse 8' : 'Recusar 8'} onClick={() => onRespondEight(false)} />
          </div>
        }
      />
    );
  }

  if (view === 'eight_waiting') {
    const targetName =
      king.eightOrNullsTarget !== null
        ? gameState.players[king.eightOrNullsTarget]?.name
        : '…';
    return (
      <FestaSheet
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Waiting for an answer' : 'A aguardar resposta'}</h2>
            {negotiationDialogue}
            <p className="variant-modal-hint king-festa-context-hint">
              {king.festaOwnerIndex === localPlayerIndex
                ? en
                  ? `You declared 8 or nulls. Waiting for ${targetName}. Refusal does not choose nulls.`
                  : `Declaraste 8 ou nulos. A aguardar ${targetName}. Recusar não escolhe nulos.`
                : en
                  ? `Waiting for ${targetName} to answer ${owner?.name}'s 8 or nulls.`
                  : `A aguardar a resposta de ${targetName} a ${owner?.name}.`}
            </p>
          </>
        }
      />
    );
  }

  if (view === 'counter_owner_waiting' && king.bestBid && king.requestedBid) {
    const bidderIdx = king.bestBid.bidderIndex;
    return (
      <FestaSheet
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Waiting for an answer' : 'A aguardar resposta'}</h2>
            <p className="king-festa-actor">
              {en ? `Bidder: ${gameState.players[bidderIdx]?.name}` : `Licitante: ${gameState.players[bidderIdx]?.name}`}
            </p>
            {negotiationDialogue}
            <p className="variant-modal-hint king-festa-context-hint">
              {en
                ? `You asked ${gameState.players[bidderIdx]?.name} for ${formatBid(king.requestedBid, 'en')}.`
                : `Pediste ${formatBid(king.requestedBid)} a ${gameState.players[bidderIdx]?.name}.`}
            </p>
          </>
        }
      >
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'counter_bidder' && king.bestBid && king.requestedBid) {
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Raise request' : 'Pedido de subida'}</h2>
            <p className="king-festa-actor">
              {en
                ? `Your answer, ${gameState.players[localPlayerIndex]?.name}`
                : `A tua resposta, ${gameState.players[localPlayerIndex]?.name}`}
            </p>
            <p className="variant-modal-hint king-auction-current-bid">
              {en
                ? `${owner?.name} asks ${formatBid(king.requestedBid, 'en')} (current offer: ${formatBid(king.bestBid, 'en')}).`
                : `${owner?.name} pede ${formatBid(king.requestedBid)} (oferta actual: ${formatBid(king.bestBid)}).`}
            </p>
            <AuctionToolbar
              bidType={raiseType}
              bidAmount={raiseAmount}
              typeFloors={negotiationTypeFloors}
              onBidTypeChange={setRaiseType}
              onBidAmountChange={setRaiseAmount}
              onOffer={() => onRespondHigherBid(true, raiseType, raiseAmount)}
              onPass={() => onRespondHigherBid(false)}
              passLabel={en ? 'Refuse raise' : 'Recusar subida'}
              offerLabel={en ? 'Raise offer' : 'Subir oferta'}
              locale={locale}
            />
          </>
        }
      >
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'negotiation_owner' && king.bestBid) {
    const bidder = gameState.players[king.bestBid.bidderIndex];
    const actions = resolveNegotiationOwnerActionsAvailability(
      king.eightOrNullsPending,
      king.bestBid
    );
    return (
      <FestaSheet
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `Negotiation · ${owner?.name}'s festa` : `Negociação · festa de ${owner?.name}`}
            </h2>
            <p className="king-festa-actor">
              {en
                ? `Beneficiary: ${owner?.name} · Bidder: ${bidder?.name}`
                : `Beneficiário: ${owner?.name} · Licitante: ${bidder?.name}`}
            </p>
            {negotiationDialogue}
            <p className="variant-modal-hint king-festa-context-hint">
              {en
                ? `Standing offer: ${formatBid(king.bestBid, 'en')} (${bidder?.name}).`
                : `Oferta vigente: ${formatBid(king.bestBid)} (${bidder?.name}).`}
            </p>
            {king.requestedBid && (
              <p className="variant-modal-hint king-festa-context-hint">
                {en
                  ? `Pending counter: ${formatBid(king.requestedBid, 'en')}. Accept locks that conversion. Ask for more returns to the standing offer.`
                  : `Contraproposta: ${formatBid(king.requestedBid)}. Aceitar fixa essa conversão. Pedir mais volta à oferta vigente.`}
              </p>
            )}
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--dominant">
            <FestaActionButton
              primary
              label={en ? 'Accept' : 'Aceitar'}
              enabled={actions.accept.enabled}
              disabledReason={actions.accept.disabledReason}
              onClick={onAcceptContract}
            />
            <FestaActionButton
              label={en ? 'Ask for more' : 'Pedir mais'}
              selected={showRaiseForm}
              enabled={actions.askMore.enabled}
              disabledReason={actions.askMore.disabledReason}
              onClick={() => {
                if (king.requestedBid) onRespondHigherBid(false);
                const opening = !showRaiseForm;
                setShowRaiseForm(opening);
                if (opening) {
                  const floor = negotiationTypeFloors.positive ?? negotiationTypeFloors.null ?? 1;
                  const type: KingBidType = negotiationTypeFloors.positive != null ? 'positive' : 'null';
                  setRaiseType(type);
                  setRaiseAmount(amountAfterBidTypeChange(type, floor));
                }
              }}
            />
            <FestaActionButton
              label={en ? 'Reject' : 'Recusar'}
              enabled={actions.reject.enabled}
              disabledReason={actions.reject.disabledReason}
              onClick={onRejectContract}
            />
            <FestaActionButton
              label={en ? '8 or nulls' : '8 ou nulos'}
              enabled={actions.eightOrNulls.enabled}
              disabledReason={actions.eightOrNulls.disabledReason}
              onClick={onEightOrNulls}
            />
          </div>
        }
      >
        {showRaiseForm && actions.askMore.enabled && (
          <div className="king-auction-bid-form">
            <AuctionToolbar
              bidType={raiseType}
              bidAmount={raiseAmount}
              typeFloors={negotiationTypeFloors}
              onBidTypeChange={setRaiseType}
              onBidAmountChange={setRaiseAmount}
              onOffer={() => {
                onRequestHigherBid(raiseType, raiseAmount);
                setShowRaiseForm(false);
              }}
              offerLabel={en ? 'Send request' : 'Enviar pedido'}
              locale={locale}
            />
          </div>
        )}
        {auctionTimeline}
      </FestaSheet>
    );
  }

  if (view === 'modality_buyer' && king.activeContract) {
    const contract = king.activeContract;
    const modality = resolveBuyerModalityAvailability(contract);
    const buyer = gameState.players[contract.bidderIndex];
    const price = bidAbsoluteValue(contract);
    return (
      <FestaSheet
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `Choose the modality · ${buyer?.name}` : `Escolha da modalidade · ${buyer?.name}`}
            </h2>
            <p className="king-festa-actor">
              {en
                ? `Beneficiary: ${owner?.name} · Buyer: ${buyer?.name}`
                : `Beneficiário: ${owner?.name} · Comprador: ${buyer?.name}`}
            </p>
            <p className="variant-modal-hint king-festa-context-hint">
              {en
                ? `Accepted offer: ${formatBid(contract, 'en')} · ${price}. The modality does not change the price. 4×3×3 ends the festa.`
                : `Oferta aceite: ${formatBid(contract)} · ${price}. A modalidade não altera o preço. 4×3×3 conclui a festa.`}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--dominant">
            <FestaActionButton
              primary
              label={en ? 'Trump' : 'Trunfo'}
              enabled={modality.trump.enabled}
              onClick={() => onFallback('trump')}
            />
            <FestaActionButton
              label={en ? 'No trump' : 'Sem trunfo'}
              enabled={modality.noTrump.enabled}
              onClick={() => onFallback('no_trump')}
            />
            <FestaActionButton
              label={en ? 'Nulls' : 'Nulos'}
              enabled={modality.nulos.enabled}
              disabledReason={modality.nulos.disabledReason}
              onClick={() => onFallback('nulos')}
            />
            <FestaActionButton
              label="4×3×3"
              enabled={modality.fourByThree.enabled}
              onClick={() => onFallback('four_by_three')}
            />
          </div>
        }
      />
    );
  }

  if (view === 'fallback_owner') {
    const fallbackActions = resolveFallbackActionsAvailability(
      king.bestBid,
      locale,
      king.highestEquivalentValue
    );
    return (
      <FestaSheet
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `Choose the contract · ${owner?.name}` : `Escolha de contrato · ${owner?.name}`}
            </h2>
            <p className="king-festa-actor">
              {en
                ? `Beneficiary: ${owner?.name}`
                : `Festa de ${owner?.name} · Beneficiário`}
            </p>
            <p className="variant-modal-hint king-festa-context-hint">
              {kingFallbackBody(
                king.fallbackReason,
                !!king.bestBid,
                fallbackActions.fourByThree.enabled,
                locale
              )}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--dominant">
            <FestaActionButton
              primary
              label={en ? 'Trump' : 'Trunfo'}
              enabled={fallbackActions.trump.enabled}
              onClick={() => onFallback('trump')}
            />
            <FestaActionButton
              label={en ? 'No trump' : 'Sem trunfo'}
              enabled={fallbackActions.noTrump.enabled}
              onClick={() => onFallback('no_trump')}
            />
            <FestaActionButton
              label={en ? 'Nulls' : 'Nulos'}
              enabled={fallbackActions.nulos.enabled}
              onClick={() => onFallback('nulos')}
            />
            <FestaActionButton
              label="4×3×3"
              enabled={fallbackActions.fourByThree.enabled}
              disabledReason={fallbackActions.fourByThree.disabledReason}
              onClick={() => onFallback('four_by_three')}
            />
          </div>
        }
      />
    );
  }

  if (view === 'setup_owner') {
    const forceNoTrump = king.festaMode === 'negative_festa';
    const effectiveNoTrump = forceNoTrump || setupNoTrump;
    const effectiveTrump = effectiveNoTrump ? null : setupTrump;
    const winnerIdx = king.bestBid?.bidderIndex ?? king.benefitOwnerIndex;
    const summary = buildFestaSetupSummaryLines({
      winnerName:
        winnerIdx != null
          ? gameState.players[winnerIdx]?.name ?? `P${winnerIdx + 1}`
          : '—',
      winnerIndex: winnerIdx,
      localPlayerIndex,
      bid: king.bestBid,
      festaMode: king.festaMode,
      noTrump: effectiveNoTrump,
      trump: effectiveTrump,
      firstPlayerName: gameState.players[firstPlayer]?.name ?? `P${firstPlayer + 1}`,
      firstPlayerIndex: firstPlayer
    });

    if (setupConfirm) {
      return (
        <FestaSheet
          compact
          setup
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Final contract' : 'Contrato final'}</h2>
            <p className="king-festa-actor">
              {en ? `Beneficiary: ${owner?.name}` : `Beneficiário: ${owner?.name}`}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions">
            <FestaActionButton label={en ? 'Back' : 'Voltar'} onClick={() => setSetupConfirm(false)} />
            <FestaActionButton
              primary
              label={en ? 'Start play' : 'Iniciar jogo'}
              onClick={() => {
                onSetup(effectiveTrump, effectiveNoTrump, firstPlayer);
                setSetupConfirm(false);
              }}
            />
          </div>
        }
        >
          <div className="king-festa-winner-box king-festa-winner-box--setup">
            <p className="king-festa-winner-box__line">{summary.winnerLine}</p>
            {summary.offerLine ? (
              <p className="king-festa-winner-box__line">{summary.offerLine}</p>
            ) : null}
            <p className="king-festa-winner-box__line">
              <strong>{summary.contractLine}</strong>
            </p>
            <p className="king-festa-winner-box__line">{summary.firstPlayerLine}</p>
          </div>
        </FestaSheet>
      );
    }

    return (
      <FestaSheet
        compact
        setup
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Set up the festa' : 'Configurar festa'}</h2>
            <p className="king-festa-actor">
              {en ? `Beneficiary: ${owner?.name}` : `Beneficiário: ${owner?.name}`}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions">
            <FestaActionButton
              primary
              label={en ? 'Review contract' : 'Rever contrato'}
              onClick={() => setSetupConfirm(true)}
            />
          </div>
        }
      >
        {king.festaMode === 'positive' && (
          <div className="king-festa-choice-grid" role="group" aria-label={en ? 'Trump' : 'Trunfo'}>
            {SUITS.map((s) => {
              const selected = !setupNoTrump && setupTrump === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`king-festa-choice-btn${
                    selected ? ' king-festa-choice-btn--selected' : ''
                  }`}
                  aria-pressed={selected}
                  onClick={() => {
                    setSetupNoTrump(false);
                    setSetupTrump(s.id);
                  }}
                >
                  {s.label}
                </button>
              );
            })}
            <button
              type="button"
              className={`king-festa-choice-btn${
                setupNoTrump ? ' king-festa-choice-btn--selected' : ''
              }`}
              aria-pressed={setupNoTrump}
              onClick={() => setSetupNoTrump(true)}
            >
              {en ? 'No trump' : 'Sem trunfo'}
            </button>
          </div>
        )}
        {forceNoTrump ? (
          <p className="variant-modal-hint king-festa-setup-hint">
            {en ? 'Nulls · no trump' : 'Nulos · sem trunfo'}
          </p>
        ) : null}
        <div className="king-festa-setup-row">
          <span className="king-festa-setup-row__label">{en ? 'First player' : '1.º jogador'}</span>
          <div className="king-festa-choice-grid" role="group" aria-label={en ? 'First player' : 'Primeiro jogador'}>
            {gameState.players.map((p, i) => {
              const selected = firstPlayer === i;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`king-festa-choice-btn${
                    selected ? ' king-festa-choice-btn--selected' : ''
                  }`}
                  aria-pressed={selected}
                  onClick={() => setFirstPlayer(i)}
                >
                  {i === localPlayerIndex ? (en ? 'You' : 'Tu') : p.name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="king-festa-winner-box king-festa-winner-box--setup king-festa-winner-box--preview">
          {summary.offerLine ? (
            <p className="king-festa-winner-box__line">{summary.offerLine}</p>
          ) : null}
          <p className="king-festa-winner-box__line">{summary.contractLine}</p>
          <p className="king-festa-winner-box__line">{summary.firstPlayerLine}</p>
        </div>
      </FestaSheet>
    );
  }

  if (view === 'spectator_waiting') {
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">
              {en ? `${owner?.name}'s festa` : `Festa de ${owner?.name}`}
            </h2>
            <p className="variant-modal-hint king-festa-context-hint">
              {en ? 'Waiting for a decision…' : 'A aguardar decisão…'}
            </p>
          </>
        }
      >
        {auctionTimeline}
      </FestaSheet>
    );
  }

  return null;
};
