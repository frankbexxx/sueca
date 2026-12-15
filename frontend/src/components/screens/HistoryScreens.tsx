import React, { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../i18n/useLanguage';
import { getAvailableGames } from '../../constants/gameMetadata';
import { GameVariant } from '../../types/game';
import {
  loadAllGameSessions,
  loadGameSession,
  formatRelativeTime,
  SavedGameSession
} from '../../services/gameSessionStorage';
import {
  loadPinnedSessions,
  loadPinnedSession,
  pinGameSession,
  unpinGameSession,
  MAX_FINISHED
} from '../../services/gameHistoryStorage';
import { authorValidationRequested } from '../../persistence/authorValidation';
import {
  mergeFinishedHistory,
  presentedLegacyHistory,
  readCompletions,
  visibleFinishedHistory,
  type PresentedFinished
} from '../../persistence/presentedStatistics';
import { getPreset } from '../../constants/rulesPresets';
import {
  listIndexedContinue,
  type CatalogEntry,
  type IndexedResumeRequest
} from '../../persistence/continueCatalog';
import { presetForModality } from '../../persistence/modality';
import { ShellHeader } from '../navigation/ShellHeader';
import { ShellHubList } from '../navigation/ShellHubList';
import './HistoryScreen.css';
import '../../styles/shell-screens.css';

interface HistoryHubScreenProps {
  showBack: boolean;
  onBack: () => void;
  onOpenSection: (section: 'continue' | 'pinned' | 'finished') => void;
}

export const HistoryHubScreen: React.FC<HistoryHubScreenProps> = ({
  showBack,
  onBack,
  onOpenSection
}) => {
  const { t } = useLanguage();
  const [indexedCounts, setIndexedCounts] = useState({ continue: 0, pinned: 0 });
  useEffect(() => {
    let live = true;
    void listIndexedContinue().then((catalog) => {
      if (!live) return;
      setIndexedCounts({
        continue: catalog.active.filter((row) => row.playable).length,
        pinned: catalog.pins.length
      });
    });
    return () => {
      live = false;
    };
  }, []);
  const legacySessions = authorValidationRequested() ? {} : loadAllGameSessions();
  const legacyPins = authorValidationRequested() ? {} : loadPinnedSessions();
  const continueCount = Object.keys(legacySessions).length + indexedCounts.continue;
  const pinnedCount = Object.keys(legacyPins).length + indexedCounts.pinned;
  const [finishedCount, setFinishedCount] = useState(() => presentedLegacyHistory().length);
  useEffect(() => {
    let live = true;
    void readCompletions().then((rows) => {
      if (!live) return;
      setFinishedCount(mergeFinishedHistory(presentedLegacyHistory(), rows).length);
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="shell-screen screen-history">
      <ShellHeader
        title={t.historyScreen.title}
        subtitle={t.historyScreen.subtitle}
        showBack={showBack}
        onBack={onBack}
      />
      <ShellHubList
        items={[
          {
            id: 'continue',
            label: t.historyScreen.continueSection,
            hint: t.historyScreen.hubContinueHint(continueCount),
            onClick: () => onOpenSection('continue')
          },
          {
            id: 'pinned',
            label: t.historyScreen.pinnedSection,
            hint: t.historyScreen.hubPinnedHint(pinnedCount),
            onClick: () => onOpenSection('pinned')
          },
          {
            id: 'finished',
            label: t.historyScreen.finishedSection,
            hint: t.historyScreen.hubFinishedHint(finishedCount),
            onClick: () => onOpenSection('finished')
          }
        ]}
      />
    </div>
  );
};

interface HistoryListScreenProps {
  section: 'continue' | 'pinned' | 'finished';
  showBack: boolean;
  onBack: () => void;
  onContinue: (variant: GameVariant, session?: SavedGameSession | null) => void;
  onContinueMatch: (request: IndexedResumeRequest) => void;
}

export const HistoryListScreen: React.FC<HistoryListScreenProps> = ({
  section,
  showBack,
  onBack,
  onContinue,
  onContinueMatch
}) => {
  const { t, language } = useLanguage();
  const [, tick] = useState(0);
  const games = getAvailableGames();
  const continueSessions = authorValidationRequested() ? {} : loadAllGameSessions();
  const pinnedSessions = authorValidationRequested() ? {} : loadPinnedSessions();
  const [finishedRows, setFinishedRows] = useState<PresentedFinished[]>(() =>
    visibleFinishedHistory(mergeFinishedHistory(presentedLegacyHistory(), []), MAX_FINISHED)
  );
  useEffect(() => {
    let live = true;
    void readCompletions().then((rows) => {
      if (!live) return;
      setFinishedRows(
        visibleFinishedHistory(mergeFinishedHistory(presentedLegacyHistory(), rows), MAX_FINISHED)
      );
    });
    return () => {
      live = false;
    };
  }, [tick]);

  const refresh = () => tick((n) => n + 1);

  const continueRows = useMemo(
    () =>
      games
        .map((game) => ({ game, session: continueSessions[game.variant] }))
        .filter((row) => row.session),
    [continueSessions, games]
  );

  const pinnedRows = useMemo(
    () =>
      games
        .map((game) => ({ game, session: pinnedSessions[game.variant] }))
        .filter((row) => row.session),
    [pinnedSessions, games]
  );
  const [indexedActive, setIndexedActive] = useState<CatalogEntry[]>([]);
  const [indexedPins, setIndexedPins] = useState<CatalogEntry[]>([]);
  const [archivedActive, setArchivedActive] = useState<string[]>([]);
  const [archivedPins, setArchivedPins] = useState<string[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  useEffect(() => {
    let live = true;
    setCatalogReady(false);
    void listIndexedContinue()
      .then((catalog) => {
        if (!live) return;
        setIndexedActive(catalog.active);
        setIndexedPins(catalog.pins);
        setArchivedActive(catalog.archivedVariants.active);
        setArchivedPins(catalog.archivedVariants.pins);
      })
      .finally(() => {
        if (live) setCatalogReady(true);
      });
    return () => {
      live = false;
    };
  }, [tick]);
  const playableIndexed = indexedActive.filter((row) => row.playable);
  const visibleContinueRows = continueRows.filter((row) => !archivedActive.includes(row.game.variant));
  const visiblePinnedRows = pinnedRows.filter((row) => !archivedPins.includes(row.game.variant));
  const modalityLabel = (entry: CatalogEntry) => {
    const preset = getPreset(presetForModality(entry.modalityId));
    return language === 'pt' ? preset.namePt : preset.name;
  };

  const handlePinFromContinue = (variant: GameVariant) => {
    const session = loadGameSession(variant);
    if (!session) return;
    pinGameSession(session.config, session.state);
    refresh();
  };

  const title =
    section === 'continue'
      ? t.historyScreen.continueSection
      : section === 'pinned'
        ? t.historyScreen.pinnedSection
        : t.historyScreen.finishedSection;

  return (
    <div className="shell-screen screen-history">
      <ShellHeader title={title} showBack={showBack} onBack={onBack} />

      {section === 'continue' && (
        <section className="shell-panel">
          {!catalogReady && visibleContinueRows.length === 0 && playableIndexed.length === 0 ? (
            <p className="shell-empty" data-continue-state="loading">
              {t.historyScreen.catalogLoading}
            </p>
          ) : visibleContinueRows.length === 0 && playableIndexed.length === 0 ? (
            <p className="shell-empty">{t.historyScreen.emptyContinue}</p>
          ) : (
            <ul className="shell-list">
              {playableIndexed.map((row) => (
                <li key={`idb-${row.modalityId}`} className="history-row">
                  <div>
                    <strong>{modalityLabel(row)}</strong>
                  </div>
                  <div className="history-row-actions">
                    <button
                      type="button"
                      className="sueca-btn sueca-btn--secondary sueca-btn--compact"
                      data-continue-source="indexeddb"
                      data-modality={row.modalityId}
                      onClick={() => onContinueMatch({ modalityId: row.modalityId, pin: false })}
                    >
                      {t.dashboard.continueShort}
                    </button>
                  </div>
                </li>
              ))}
              {visibleContinueRows.map(({ game, session }) => (
                <li key={game.variant} className="history-row">
                  <div>
                    <strong>{game.name}</strong>
                    <div className="shell-list-row-meta">
                      {t.historyScreen.legacySession}
                      {' · '}
                      {t.dashboard.savedAgo(formatRelativeTime(session!.savedAt, language))}
                    </div>
                  </div>
                  <div className="history-row-actions">
                    <button
                      type="button"
                      className="sueca-btn sueca-btn--secondary sueca-btn--compact"
                      onClick={() => onContinue(game.variant)}
                    >
                      {t.dashboard.continueShort}
                    </button>
                    <button
                      type="button"
                      className="sueca-btn sueca-btn--ghost sueca-btn--compact"
                      onClick={() => handlePinFromContinue(game.variant)}
                      title={t.historyScreen.pinCopy}
                    >
                      📌
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {section === 'pinned' && (
        <section className="shell-panel">
          {visiblePinnedRows.length === 0 && indexedPins.length === 0 ? (
            <p className="shell-empty">{t.historyScreen.emptyPinned}</p>
          ) : (
            <ul className="shell-list">
              {indexedPins.map((row) => (
                <li key={`pin-${row.modalityId}`} className="history-row">
                  <div>
                    <strong>{modalityLabel(row)}</strong>
                    {!row.playable && (
                      <div className="shell-list-row-meta">{t.historyScreen.pinNotPlayable}</div>
                    )}
                  </div>
                  {row.playable && (
                    <div className="history-row-actions">
                      <button
                        type="button"
                        className="sueca-btn sueca-btn--secondary sueca-btn--compact"
                        data-continue-source="indexeddb-pin"
                        data-modality={row.modalityId}
                        onClick={() => onContinueMatch({ modalityId: row.modalityId, pin: true })}
                      >
                        {t.dashboard.continueShort}
                      </button>
                    </div>
                  )}
                </li>
              ))}
              {visiblePinnedRows.map(({ game, session }) => (
                <li key={game.variant} className="history-row">
                  <div>
                    <strong>{game.name}</strong>
                    <div className="shell-list-row-meta">
                      {t.historyScreen.pinnedAt(formatRelativeTime(session!.pinnedAt, language))}
                    </div>
                  </div>
                  <div className="history-row-actions">
                    <button
                      type="button"
                      className="sueca-btn sueca-btn--secondary sueca-btn--compact"
                      onClick={() => {
                        const pinned = loadPinnedSession(game.variant);
                        if (pinned) onContinue(game.variant, pinned);
                      }}
                    >
                      {t.dashboard.continueShort}
                    </button>
                    <button
                      type="button"
                      className="sueca-btn sueca-btn--ghost sueca-btn--compact"
                      onClick={() => {
                        unpinGameSession(game.variant);
                        refresh();
                      }}
                    >
                      {t.historyScreen.unpin}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {section === 'finished' && (
        <section className="shell-panel">
          {finishedRows.length === 0 ? (
            <p className="shell-empty">{t.historyScreen.emptyFinished}</p>
          ) : (
            <ul className="shell-list">
              {finishedRows.map((entry) => (
                <li
                  key={`${entry.source}-${entry.id}`}
                  className="shell-list-row"
                  data-history-source={entry.source}
                >
                  <span>
                    {games.find((g) => g.variant === entry.variant)?.name ?? entry.variant}
                  </span>
                  <span className="shell-list-row-meta">
                    {formatRelativeTime(entry.finishedAt, language)} · {entry.summary}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};
