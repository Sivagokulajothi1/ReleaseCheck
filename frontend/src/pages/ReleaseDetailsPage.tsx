import { AlertCircle, ArrowLeft, Loader2, Trash2 } from 'lucide-react';
import {
  ReleaseForm,
  ReleaseFormSubmitPayload,
} from '../components/ReleaseForm';
import { ChecklistStep, Release } from '../types/release.types';

interface ReleaseDetailsPageProps {
  release?: Release;
  checklistSteps: readonly ChecklistStep[];
  isEditMode: boolean;
  isLoadingRelease?: boolean;
  isChecklistLoading?: boolean;
  checklistErrorMessage?: string | null;
  onRetryChecklist?: () => void;
  loadErrorMessage?: string | null;
  isSubmitting?: boolean;
  isDeleting?: boolean;
  pendingStepId?: string | null;
  onBack: () => void;
  onSave: (payload: ReleaseFormSubmitPayload) => Promise<void>;
  onToggleStep?: (stepId: string, completed: boolean) => Promise<void>;
  onRequestDelete: (release: Release) => void;
}

export function ReleaseDetailsPage({
  release,
  checklistSteps,
  isEditMode,
  isLoadingRelease = false,
  isChecklistLoading = false,
  checklistErrorMessage = null,
  onRetryChecklist,
  loadErrorMessage = null,
  isSubmitting = false,
  isDeleting = false,
  pendingStepId = null,
  onBack,
  onSave,
  onToggleStep,
  onRequestDelete,
}: ReleaseDetailsPageProps) {
  const isMissingRelease =
    isEditMode && !isLoadingRelease && !release && !loadErrorMessage;

  return (
    <section
      className="app-card"
      aria-label={isEditMode ? 'Update release' : 'Create release'}
    >
      <div className="card-toolbar">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <button
            type="button"
            className="breadcrumb-link"
            onClick={onBack}
            disabled={isSubmitting || isDeleting}
          >
            All releases
          </button>
          <span className="breadcrumb-separator" aria-hidden="true">
            &gt;
          </span>
          <span className="breadcrumb-current">
            {isEditMode
              ? (release?.name ??
                (isLoadingRelease ? 'Loading...' : 'Release details'))
              : 'New release'}
          </span>
        </nav>

        {isEditMode && release && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onRequestDelete(release)}
            disabled={isSubmitting || isDeleting}
          >
            <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
            <Trash2 size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="card-body">
        {isEditMode && isLoadingRelease && !release ? (
          <div className="loading-state" role="status" aria-live="polite">
            <Loader2 size={28} className="spinner-icon" aria-hidden="true" />
            <p className="loading-state__text">Loading release details...</p>
          </div>
        ) : isEditMode && loadErrorMessage && !release ? (
          <div className="empty-state" role="alert">
            <div
              className="empty-state__icon empty-state__icon--error"
              aria-hidden="true"
            >
              <AlertCircle size={32} />
            </div>
            <h2 className="empty-state__title">Unable to load release</h2>
            <p className="empty-state__description">{loadErrorMessage}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onBack}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to All releases</span>
            </button>
          </div>
        ) : isMissingRelease ? (
          <div className="empty-state">
            <h2 className="empty-state__title">Release not found</h2>
            <p className="empty-state__description">
              The release you are looking for may have been deleted.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onBack}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to All releases</span>
            </button>
          </div>
        ) : (
          <ReleaseForm
            key={release?.id ?? 'new'}
            initialRelease={release}
            checklistSteps={checklistSteps}
            isChecklistLoading={isChecklistLoading}
            checklistErrorMessage={checklistErrorMessage}
            onRetryChecklist={onRetryChecklist}
            isSubmitting={isSubmitting || isDeleting}
            pendingStepId={pendingStepId}
            onToggleStep={onToggleStep}
            onSave={onSave}
            onCancel={onBack}
          />
        )}
      </div>
    </section>
  );
}
