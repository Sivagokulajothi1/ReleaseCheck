import { ReleaseStatus } from '../types/release.types';

interface ProgressBarProps {
  completed: number;
  total: number;
  status?: ReleaseStatus;
  showLabel?: boolean;
}

export function ProgressBar({
  completed,
  total,
  status = 'planned',
  showLabel = true,
}: ProgressBarProps) {
  const safeTotal = total > 0 ? total : 1;
  const clampedCompleted = Math.max(0, Math.min(completed, safeTotal));
  const percentage = Math.round((clampedCompleted / safeTotal) * 100);

  return (
    <div className="progress-wrapper">
      {showLabel && (
        <span className="progress-label">
          {clampedCompleted} / {total} completed
        </span>
      )}
      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={clampedCompleted}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${clampedCompleted} of ${total} checklist steps completed`}
      >
        <div
          className={`progress-fill progress-fill--${status}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
