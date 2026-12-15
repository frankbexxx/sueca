import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/useLanguage';
import { getAvailableGames } from '../../constants/gameMetadata';
import { formatRelativeTime, getWinRate } from '../../services/gameSessionStorage';
import {
  presentStatistics,
  presentedLegacyStats,
  readCompletions,
  readProjection
} from '../../persistence/presentedStatistics';
import { ShellHeader } from '../navigation/ShellHeader';
import './HomeDashboard.css';
import '../../styles/shell-screens.css';

interface StatsScreenProps {
  showBack?: boolean;
  onBack?: () => void;
}

export const StatsScreen: React.FC<StatsScreenProps> = ({ showBack = false, onBack }) => {
  const { t, language } = useLanguage();
  const [stats, setStats] = useState(() => presentStatistics(presentedLegacyStats(), null, []));
  useEffect(() => {
    let live = true;
    void Promise.all([readProjection(), readCompletions()]).then(([projection, completions]) => {
      if (!live) return;
      setStats(presentStatistics(presentedLegacyStats(), projection, completions));
    });
    return () => {
      live = false;
    };
  }, []);
  const games = getAvailableGames();
  const winRate = getWinRate(stats);

  return (
    <div className="shell-screen screen-stats">
      <ShellHeader
        title={t.statsScreen.title}
        subtitle={t.statsScreen.subtitle}
        showBack={showBack}
        onBack={onBack}
      />

      <section className="shell-panel">
        <div className="dashboard-stats-grid">
          <div className="dashboard-stat">
            <span className="dashboard-stat-value" data-testid="stats-games-played">{stats.gamesPlayed}</span>
            <span className="dashboard-stat-label">{t.dashboard.gamesPlayed}</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat-value" data-testid="stats-wins">{stats.wins}</span>
            <span className="dashboard-stat-label">{t.dashboard.wins}</span>
          </div>
          <div className="dashboard-stat">
            <span className="dashboard-stat-value">{winRate !== null ? `${winRate}%` : '—'}</span>
            <span className="dashboard-stat-label">{t.dashboard.winRate}</span>
          </div>
        </div>
      </section>

      <section className="shell-panel">
        <h2 className="shell-section-title">{t.dashboard.perGameStats}</h2>
        <ul className="shell-list">
          {games.map((game) => {
            const variantStats = stats.byVariant[game.variant];
            return (
              <li key={game.variant} className="shell-list-row">
                <span>{game.name}</span>
                <span className="shell-list-row-meta">
                  {t.dashboard.playedShort}: {variantStats.played} · {t.dashboard.winsShort}:{' '}
                  {variantStats.wins}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="dashboard-last-played">
        {typeof stats.lastPlayedAt === 'number' ? (
          <>
            {t.dashboard.lastPlayed}: {formatRelativeTime(stats.lastPlayedAt, language)}
            {stats.lastPlayedVariant && (
              <> · {games.find((g) => g.variant === stats.lastPlayedVariant)?.name ?? stats.lastPlayedVariant}</>
            )}
          </>
        ) : (
          t.dashboard.lastPlayedNever
        )}
      </p>
    </div>
  );
};
