import { ReleaseStatus } from '../types/release.types';

interface StatusBadgeProps {
  status: ReleaseStatus;
}

const STATUS_LABELS: Record<ReleaseStatus, string> = {
  planned: 'Planned',
  ongoing: 'Ongoing',
  done: 'Done',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className="status-badge__dot" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
