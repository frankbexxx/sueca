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
  isMandatoryKingSale,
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
import {
  buildFestaSetupSummaryLines,
  resolveEffectiveFestaPresentation
} from '../models/games/king/kingFestaSetupSummary';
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
  <CanonicalDecisionSurface zone="decisionSheetRect" align="center">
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
  /** A confirmation that waits for a choice stays visible and disabled. */
  keepWhenDisabled?: boolean;
  /** Third legal choice fills the second row. */
  span?: boolean;
}

const FestaActionButton: React.FC<FestaActionButtonProps> = ({
  label,
  onClick,
  primary = false,
  enabled = true,
  disabledReason,
  selected,
  keepWhenDisabled = false,
  span = false
}) => {
  // KING DENSITY — hide unavailable actions instead of large disabled groups.
  if (!enabled && !keepWhenDisabled) {
    void disabledReason;
    return null;
  }
  return (
    <div className={`king-festa-action-wrap${span ? ' king-festa-choice-btn--span' : ''}`}>
      <button
        type="button"
        className={`sueca-btn${primary ? ' sueca-btn--primary' : ''}${
          selected ? ' sueca-btn--toggle-on' : ''
        }`}
        aria-pressed={selected}
        disabled={!enabled}
        onClick={onClick}
      >
        {label}
      </button>
    </div>
  );
};

function ChoiceGrid({
  actions
}: {
  actions: Array<{
    label: string;
    enabled: boolean;
    disabledReason?: string;
    primary?: boolean;
    onClick: () => void;
  }>;
}) {
  const visible = actions.filter((action) => action.enabled);
  return (
    <div className="king-festa-actions king-festa-actions--dominant king-festa-actions--choice">
      {visible.map((action, index) => (
        <FestaActionButton
          key={action.label}
          primary={action.primary}
          label={action.label}
          disabledReason={action.disabledReason}
          span={visible.length === 3 && index === 2}
          onClick={action.onClick}
        />
      ))}
    </div>
  );
}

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
  const max = maxBidAmountForType(bidType);
  const offerDisabled = activeFloor == null || bidAmount < activeFloor || bidAmount > max;
  const offerPoints = bidAbsoluteValue({ bidType, amount: bidAmount });
  const positiveLabel = locale === 'en' ? 'Positive' : 'Positivas';
  const nullLabel = locale === 'en' ? 'Nulls' : 'Nulos';

  const renderGrid = (type: KingBidType, count: number, label: string) => {
    const floor = floorFor(type);
    return (
      <div className="king-auction-grid">
        <span className="king-auction-grid__label">{label}</span>
        <div
          className={`king-auction-grid__row${type === 'null' ? ' king-auction-grid__row--null' : ''}`}
          role="group"
          aria-label={label}
        >
          {Array.from({ length: count }, (_, index) => index + 1).map((amount) => {
            const disabled = floor == null || amount < floor;
            const selected = bidType === type && bidAmount === amount;
            return (
              <button
                key={amount}
                type="button"
                className={`king-festa-choice-btn king-auction-grid__cell${
                  selected ? ' king-festa-choice-btn--selected' : ''
                }`}
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => {
                  if (floor == null) return;
                  onBidTypeChange(type);
                  onBidAmountChange(clampBidAmountForType(type, amount, floor));
                }}
              >
                {amount}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="king-auction-toolbar">
      {renderGrid('positive', 8, positiveLabel)}
      {renderGrid('null', 3, nullLabel)}
      <p className="king-auction-offer-value" data-testid="king-auction-offer-value">
        {locale === 'en' ? `Selected offer: ${offerPoints} pts` : `Oferta seleccionada: ${offerPoints} pts`}
      </p>
      <div className="king-auction-actions">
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
  const [setupTrump, setSetupTrump] = useState<Suit | null>(null);
  const [setupNoTrump, setSetupNoTrump] = useState(false);
  const [firstPlayer, setFirstPlayer] = useState<number | null>(null);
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
      locale={locale}
    />
  );

  if (view === 'auction_turn') {
    return (
      <FestaSheet
        compact
        header={
          <>
            <h2 className="king-festa-sheet-title">{en ? 'Auction' : 'Leilão'}</h2>
            <p className="king-festa-actor">
              {en ? `${owner?.name}'s festa` : `Festa de ${owner?.name}`}
            </p>
            <div className="king-auction-best" data-testid="king-auction-best">
              <span>{en ? 'Best offer' : 'Melhor oferta'}</span>
              <strong>
                {king.bestBid
                  ? en
                    ? `${gameState.players[king.bestBid.bidderIndex]?.name} · ${formatBid(king.bestBid, 'en')} · ${bidAbsoluteValue(king.bestBid)} pts`
                    : `${gameState.players[king.bestBid.bidderIndex]?.name} · ${formatBid(king.bestBid)} · ${bidAbsoluteValue(king.bestBid)} pts`
                  : en
                    ? 'No offers yet.'
                    : 'Ainda sem ofertas.'}
              </strong>
            </div>
            <p className="king-festa-actor">
              {en ? `Your bid, ${gameState.players[localPlayerIndex]?.name}` : `A tua licitação, ${gameState.players[localPlayerIndex]?.name}`}
            </p>
          </>
        }
        footer={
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
            offerLabel={en ? 'Bid' : 'Licitar'}
            passLabel={en ? 'Pass' : 'Passar'}
            locale={locale}
          />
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
            <h2 className="king-festa-sheet-title">{en ? 'Auction' : 'Leilão'}</h2>
            <p className="king-festa-actor">
              {en ? `${owner?.name}'s festa` : `Festa de ${owner?.name}`}
            </p>
            <p className="king-festa-actor">
              {en ? `Bidding: ${waiting}` : `A licitar: ${waiting}`}
            </p>
            <div className="king-auction-best">
              <span>{en ? 'Best offer' : 'Melhor oferta'}</span>
              <strong>
                {king.bestBid
                  ? en
                    ? `${gameState.players[king.bestBid.bidderIndex]?.name} · ${formatBid(king.bestBid, 'en')}`
                    : `${gameState.players[king.bestBid.bidderIndex]?.name} · ${formatBid(king.bestBid)}`
                  : en
                    ? `Waiting for ${waiting} to bid.`
                    : `A aguardar a licitação de ${waiting}.`}
              </strong>
            </div>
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
            : 'Passou'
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
            <h2 className="king-festa-sheet-title">{en ? 'Auction' : 'Leilão'}</h2>
            <p className="king-festa-actor">
              {en ? `${owner?.name}'s festa` : `Festa de ${owner?.name}`}
            </p>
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
          <div className="king-festa-actions king-festa-actions--wide">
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
              {en ? `${owner?.name}'s festa` : `Festa de ${owner?.name}`}
            </p>
          </>
        }
        footer={
          <div className="king-festa-actions king-festa-actions--wide">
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
        <dl className="king-fact-list king-festa-winner-box">
          <div>
            <dt>{en ? 'Beneficiary' : 'Beneficiário'}</dt>
            <dd>{owner?.name}</dd>
          </div>
          <div>
            <dt>{en ? 'Winner' : 'Vencedor'}</dt>
            <dd>{winnerName ?? (en ? 'No offers' : 'Sem ofertas')}</dd>
          </div>
          {king.bestBid ? (
            <>
              <div>
                <dt>{en ? 'Offer' : 'Oferta'}</dt>
                <dd>{formatBid(king.bestBid, locale)}</dd>
              </div>
              <div>
                <dt>{en ? 'Value' : 'Valor'}</dt>
                <dd>{bidAbsoluteValue(king.bestBid)} pts</dd>
              </div>
            </>
          ) : null}
        </dl>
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
            <h2 className="king-festa-sheet-title">{en ? 'Negotiation' : 'Negociação'}</h2>
            <dl className="king-fact-list">
              <div>
                <dt>{en ? 'Beneficiary' : 'Beneficiário'}</dt>
                <dd>{owner?.name}</dd>
              </div>
              <div>
                <dt>{en ? 'Winner' : 'Vencedor'}</dt>
                <dd>{bidder?.name}</dd>
              </div>
              <div>
                <dt>{en ? 'Valid offer' : 'Oferta válida'}</dt>
                <dd>
                  {formatBid(king.bestBid, locale)} · {bidAbsoluteValue(king.bestBid)} pts
                </dd>
              </div>
            </dl>
            {negotiationDialogue}
            {isMandatoryKingSale(king.bestBid) ? (
              <p className="variant-modal-hint king-festa-context-hint">
                {en ? 'The sale of 8 positives is mandatory.' : 'A venda de 8 positivas é obrigatória.'}
              </p>
            ) : null}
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
          <>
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
          <div className="king-festa-actions king-festa-actions--dominant king-festa-actions--choice">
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
          </>
        }
      >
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
            <h2 className="king-festa-sheet-title">{en ? 'Choose the modality' : 'Escolher modalidade'}</h2>
            <dl className="king-fact-list">
              <div>
                <dt>{en ? 'Beneficiary' : 'Beneficiário'}</dt>
                <dd>{owner?.name}</dd>
              </div>
              <div>
                <dt>{en ? 'Buyer' : 'Comprador'}</dt>
                <dd>{buyer?.name}</dd>
              </div>
              <div>
                <dt>{en ? 'Accepted offer' : 'Oferta aceite'}</dt>
                <dd>{formatBid(contract, locale)}</dd>
              </div>
              <div>
                <dt>{en ? 'Agreed value' : 'Valor acordado'}</dt>
                <dd>{price} pts</dd>
              </div>
            </dl>
            <div className="king-offer-effect">
              <span>{owner?.name}</span>
              <strong>+{price}</strong>
              <span>{buyer?.name}</span>
              <strong>−{price}</strong>
            </div>
            <p className="variant-modal-hint king-festa-context-hint">
              {en
                ? 'Effect of the accepted offer. Points are not scored yet.'
                : 'Efeito da oferta aceite. Os pontos ainda não são atribuídos.'}
            </p>
          </>
        }
        footer={
          <ChoiceGrid
            actions={[
              { label: en ? 'Trump' : 'Trunfo', enabled: modality.trump.enabled, primary: true, onClick: () => onFallback('trump') },
              { label: en ? 'No trump' : 'Sem trunfo', enabled: modality.noTrump.enabled, onClick: () => onFallback('no_trump') },
              { label: en ? 'Nulls' : 'Nulos', enabled: modality.nulos.enabled, disabledReason: modality.nulos.disabledReason, onClick: () => onFallback('nulos') },
              { label: '4×3×3', enabled: modality.fourByThree.enabled, onClick: () => onFallback('four_by_three') }
            ]}
          />
        }
      >
        <p className="variant-modal-hint king-festa-context-hint">
          {en
            ? '4×3×3: the chooser scores +100 and the others +75. It does not ask for trump or a first player.'
            : '4×3×3: quem escolhe recebe 100 pontos e os restantes jogadores 75 pontos cada. Não requer trunfo nem escolha do primeiro jogador.'}
        </p>
      </FestaSheet>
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
              {en
                ? 'Festa not sold. There is no buyer and no transfer.'
                : 'Festa não vendida. Não há comprador nem transferência.'}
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
          <ChoiceGrid
            actions={[
              { label: en ? 'Trump' : 'Trunfo', enabled: fallbackActions.trump.enabled, primary: true, onClick: () => onFallback('trump') },
              { label: en ? 'No trump' : 'Sem trunfo', enabled: fallbackActions.noTrump.enabled, onClick: () => onFallback('no_trump') },
              { label: en ? 'Nulls' : 'Nulos', enabled: fallbackActions.nulos.enabled, onClick: () => onFallback('nulos') },
              { label: '4×3×3', enabled: fallbackActions.fourByThree.enabled, disabledReason: fallbackActions.fourByThree.disabledReason, onClick: () => onFallback('four_by_three') }
            ]}
          />
        }
      />
    );
  }

  if (view === 'setup_owner') {
    const forceNoTrump = king.festaMode === 'negative_festa';
    const trumpChosen = forceNoTrump || setupNoTrump || setupTrump != null;
    const effectiveNoTrump = forceNoTrump || setupNoTrump;
    const effectiveTrump = effectiveNoTrump ? null : setupTrump;
    const setupReady = trumpChosen && firstPlayer != null;
    const effective = resolveEffectiveFestaPresentation({
      festaOwnerIndex: king.festaOwnerIndex,
      bestBid: king.bestBid,
      activeContract: king.activeContract
    });
    const agreedPrice = effective.acceptedOffer
      ? bidAbsoluteValue(effective.acceptedOffer)
      : null;
    const buyerName =
      effective.buyerIndex == null
        ? null
        : effective.buyerIndex === localPlayerIndex
          ? en
            ? 'You'
            : 'Tu'
          : gameState.players[effective.buyerIndex]?.name ?? `P${effective.buyerIndex + 1}`;
    const summary = buildFestaSetupSummaryLines({
      winnerName: buyerName ?? '—',
      winnerIndex: effective.buyerIndex,
      localPlayerIndex,
      bid: effective.acceptedOffer,
      festaMode: king.festaMode,
      noTrump: effectiveNoTrump,
      trump: trumpChosen ? effectiveTrump : null,
      firstPlayerName:
        firstPlayer == null
          ? '—'
          : gameState.players[firstPlayer]?.name ?? `P${firstPlayer + 1}`,
      firstPlayerIndex: firstPlayer ?? -1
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
          <div className="king-festa-actions king-festa-actions--pair">
            <FestaActionButton label={en ? 'Back' : 'Voltar'} onClick={() => setSetupConfirm(false)} />
            <FestaActionButton
              primary
              label={en ? 'Start play' : 'Iniciar jogo'}
              enabled={setupReady}
              keepWhenDisabled
              onClick={() => {
                if (firstPlayer == null) return;
                onSetup(effectiveTrump, effectiveNoTrump, firstPlayer);
                setSetupConfirm(false);
              }}
            />
          </div>
        }
        >
          <div className="king-festa-winner-box king-festa-winner-box--setup">
            {effective.sold && buyerName ? (
              <p className="king-festa-winner-box__line">
                {en ? `Buyer: ${buyerName}` : `Comprador: ${buyerName}`}
              </p>
            ) : (
              <p className="king-festa-winner-box__line">
                {en
                  ? 'Festa not sold. There is no buyer and no transfer.'
                  : 'Festa não vendida. Não há comprador nem transferência.'}
              </p>
            )}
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
          <div className="king-festa-actions king-festa-actions--wide">
            <FestaActionButton
              primary
              label={en ? 'Review contract' : 'Rever contrato'}
              enabled={setupReady}
              keepWhenDisabled
              onClick={() => {
                if (!setupReady) return;
                setSetupConfirm(true);
              }}
            />
          </div>
        }
      >
        {king.festaMode === 'positive' && (
          <div className="king-festa-choice-grid king-festa-choice-grid--suits" role="group" aria-label={en ? 'Trump' : 'Trunfo'}>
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
              className={`king-festa-choice-btn king-festa-choice-btn--span${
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
        {effective.sold && agreedPrice != null ? (
          <p className="variant-modal-hint king-festa-setup-hint">
            {en ? `Agreed price: ${agreedPrice} pts` : `Preço acordado: ${agreedPrice} pts`}
          </p>
        ) : (
          <p className="variant-modal-hint king-festa-setup-hint">
            {en
              ? 'Festa not sold. There is no buyer and no transfer.'
              : 'Festa não vendida. Não há comprador nem transferência.'}
          </p>
        )}
        <div className="king-festa-setup-row king-festa-player-grid">
          <span className="king-festa-setup-row__label">{en ? 'First player' : '1.º jogador'}</span>
          <div className="king-festa-choice-grid king-festa-player-grid__cells" role="group" aria-label={en ? 'First player' : 'Primeiro jogador'}>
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
          {effective.sold && buyerName ? (
            <p className="king-festa-winner-box__line">
              {en ? `Buyer: ${buyerName}` : `Comprador: ${buyerName}`}
            </p>
          ) : null}
          {summary.offerLine ? (
            <p className="king-festa-winner-box__line">{summary.offerLine}</p>
          ) : null}
          <p className="king-festa-winner-box__line">
            {trumpChosen ? summary.contractLine : en ? 'Modality still to choose' : 'Modalidade por escolher'}
          </p>
          <p className="king-festa-winner-box__line">
            {firstPlayer == null
              ? en
                ? 'First player still to choose'
                : 'Primeiro jogador por escolher'
              : summary.firstPlayerLine}
          </p>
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
