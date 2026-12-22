import { WordQuestStatsData } from "@shared/wordquest/WordQuestTypes";

export const WordQuestStats = ({ stats }: { stats: WordQuestStatsData }) => {
  const winPct = stats.gamesPlayed ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;
  const maxCount = Math.max(1, ...stats.guessDistribution);

  return (
    <section className="wq-stats" aria-labelledby="stats-heading">
      <h2 className="h4" id="stats-heading">
        Statistics
      </h2>

      <dl className="wq-stats-summary">
        <div>
          <dd>{stats.gamesPlayed}</dd>
          <dt>Played</dt>
        </div>
        <div>
          <dd>{winPct}%</dd>
          <dt>Win rate</dt>
        </div>
        <div>
          <dd>{stats.weekStreak?.current ?? 0}</dd>
          <dt>Week streak</dt>
        </div>
        <div>
          <dd>{stats.weekStreak?.best ?? 0}</dd>
          <dt>Best week streak</dt>
        </div>
      </dl>

      <p className="p3">A week streak counts weeks in a row (Monday to Sunday) with at least one daily win.</p>

      <h3 className="p2">Guess distribution</h3>
      <ol className="wq-dist">
        {stats.guessDistribution.map((count, i) => (
          <li key={i}>
            <span>{i + 1}</span>
            <span className="wq-dist-bar" style={{ width: `${(count / maxCount) * 100}%` }} />
            <span>{count}</span>
          </li>
        ))}
      </ol>
    </section>
  );
};
