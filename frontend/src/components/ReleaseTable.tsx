import { ClipboardList, Eye, PlusCircle, Trash2 } from 'lucide-react';
import { Release } from '../types/release.types';
import { formatReleaseDate } from '../utils/dateFormat';
import { ProgressBar } from './ProgressBar';
import { StatusBadge } from './StatusBadge';

interface ReleaseTableProps {
  releases: Release[];
  deletingReleaseId?: string | null;
  onView: (releaseId: string) => void;
  onDelete: (release: Release) => void;
  onCreateNew: () => void;
}

export function ReleaseTable({
  releases,
  deletingReleaseId = null,
  onView,
  onDelete,
  onCreateNew,
}: ReleaseTableProps) {
  if (releases.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state__icon" aria-hidden="true">
          <ClipboardList size={36} />
        </div>
        <h2 className="empty-state__title">No releases yet</h2>
        <p className="empty-state__description">
          Create your first release to start tracking your deployment checklist.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onCreateNew}
        >
          <span>New release</span>
          <PlusCircle size={16} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="table-container">
      <table className="releases-table">
        <thead>
          <tr>
            <th scope="col">Release</th>
            <th scope="col">Date</th>
            <th scope="col">Status</th>
            <th scope="col" className="releases-table__actions-header">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {releases.map((release) => {
            const isDeleting = deletingReleaseId === release.id;

            return (
              <tr key={release.id}>
                <td data-label="Release" className="releases-table__name">
                  {release.name}
                </td>
                <td data-label="Date" className="releases-table__date">
                  {formatReleaseDate(release.releaseDate)}
                </td>
                <td data-label="Status" className="releases-table__status">
                  <div className="status-cell">
                    <StatusBadge status={release.status} />
                    <ProgressBar
                      completed={release.completedCount}
                      total={release.totalSteps}
                      status={release.status}
                    />
                  </div>
                </td>
                <td data-label="Actions" className="releases-table__actions">
                  <div className="action-buttons">
                    <button
                      type="button"
                      className="btn-action"
                      onClick={() => onView(release.id)}
                      disabled={isDeleting}
                      aria-label={`View ${release.name}`}
                    >
                      <span>View</span>
                      <Eye size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn-action btn-action--delete"
                      onClick={() => onDelete(release)}
                      disabled={isDeleting}
                      aria-label={`Delete ${release.name}`}
                    >
                      <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
