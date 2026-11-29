import { AlertCircle, Loader2, PlusCircle, RefreshCw } from 'lucide-react';
import { ReleaseTable } from '../components/ReleaseTable';
import { Release } from '../types/release.types';

interface ReleasesPageProps {
  releases: Release[];
  isLoading: boolean;
  errorMessage?: string | null;
  deletingReleaseId?: string | null;
  onRetry: () => void;
  onCreateNew: () => void;
  onViewRelease: (releaseId: string) => void;
  onRequestDelete: (release: Release) => void;
}

export function ReleasesPage({
  releases,
  isLoading,
  errorMessage,
  deletingReleaseId = null,
  onRetry,
  onCreateNew,
  onViewRelease,
  onRequestDelete,
}: ReleasesPageProps) {
  return (
    <section className="app-card" aria-label="Releases list">
      <div className="card-toolbar">
        <span className="toolbar-current">All releases</span>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onCreateNew}
        >
          <span>New release</span>
          <PlusCircle size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="card-body card-body--table">
        {isLoading && releases.length === 0 ? (
          <div className="loading-state" role="status" aria-live="polite">
            <Loader2 size={28} className="spinner-icon" aria-hidden="true" />
            <p className="loading-state__text">Loading releases...</p>
          </div>
        ) : errorMessage && releases.length === 0 ? (
          <div className="empty-state" role="alert">
            <div className="empty-state__icon empty-state__icon--error" aria-hidden="true">
              <AlertCircle size={32} />
            </div>
            <h2 className="empty-state__title">Could not load releases</h2>
            <p className="empty-state__description">{errorMessage}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onRetry}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <ReleaseTable
            releases={releases}
            deletingReleaseId={deletingReleaseId}
            onView={onViewRelease}
            onDelete={onRequestDelete}
            onCreateNew={onCreateNew}
          />
        )}
      </div>
    </section>
  );
}
