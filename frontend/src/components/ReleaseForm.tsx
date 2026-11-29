import { FormEvent, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { ChecklistStep, Release } from '../types/release.types';
import { toDateTimeLocalValue, toIsoDateTimeString } from '../utils/dateFormat';
import { Checklist } from './Checklist';
import { ProgressBar } from './ProgressBar';
import { StatusBadge } from './StatusBadge';

export interface ReleaseFormSubmitPayload {
  name: string;
  releaseDate: string;
  additionalInfo: string | null;
  initialCompletedSteps: string[];
}

interface ReleaseFormProps {
  initialRelease?: Release;
  checklistSteps: readonly ChecklistStep[];
  isChecklistLoading?: boolean;
  checklistErrorMessage?: string | null;
  onRetryChecklist?: () => void;
  isSubmitting?: boolean;
  pendingStepId?: string | null;
  onToggleStep?: (stepId: string, completed: boolean) => Promise<void>;
  onSave: (payload: ReleaseFormSubmitPayload) => Promise<void>;
  onCancel: () => void;
}

interface FormErrors {
  name?: string;
  releaseDate?: string;
}

export function ReleaseForm({
  initialRelease,
  checklistSteps,
  isChecklistLoading = false,
  checklistErrorMessage = null,
  onRetryChecklist,
  isSubmitting = false,
  pendingStepId = null,
  onToggleStep,
  onSave,
  onCancel,
}: ReleaseFormProps) {
  const isEditMode = Boolean(initialRelease);
  const syncedReleaseIdRef = useRef<string | null>(initialRelease?.id ?? null);

  const [name, setName] = useState(initialRelease?.name ?? '');
  const [releaseDate, setReleaseDate] = useState(
    initialRelease ? toDateTimeLocalValue(initialRelease.releaseDate) : ''
  );
  const [pendingCreateSteps, setPendingCreateSteps] = useState<string[]>([]);
  const [additionalInfo, setAdditionalInfo] = useState(
    initialRelease?.additionalInfo ?? ''
  );
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (!initialRelease) {
      syncedReleaseIdRef.current = null;
      return;
    }

    // Only reset editable form inputs when switching to a different release ID,
    // so toggling a checklist step does not discard unsaved text edits.
    if (syncedReleaseIdRef.current !== initialRelease.id) {
      syncedReleaseIdRef.current = initialRelease.id;
      setName(initialRelease.name);
      setReleaseDate(toDateTimeLocalValue(initialRelease.releaseDate));
      setAdditionalInfo(initialRelease.additionalInfo ?? '');
      setErrors({});
    }
  }, [initialRelease]);

  const handleStepChange = (stepId: string, nextCompleted: boolean) => {
    if (isEditMode && onToggleStep) {
      void onToggleStep(stepId, nextCompleted);
      return;
    }

    setPendingCreateSteps((prev) =>
      nextCompleted
        ? prev.includes(stepId)
          ? prev
          : [...prev, stepId]
        : prev.filter((id) => id !== stepId)
    );
  };

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!name.trim()) {
      nextErrors.name = 'Release name is required.';
    } else if (name.trim().length > 150) {
      nextErrors.name = 'Release name must be at most 150 characters.';
    }

    if (!releaseDate.trim()) {
      nextErrors.releaseDate = 'Release date and time are required.';
    } else if (Number.isNaN(new Date(releaseDate).getTime())) {
      nextErrors.releaseDate = 'Please enter a valid release date and time.';
    }

    return nextErrors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const trimmedNotes = additionalInfo.trim();

    await onSave({
      name: name.trim(),
      releaseDate: toIsoDateTimeString(releaseDate),
      additionalInfo: trimmedNotes.length > 0 ? trimmedNotes : null,
      initialCompletedSteps: isEditMode ? [] : pendingCreateSteps,
    });
  };

  const totalStepsCount =
    initialRelease?.totalSteps ?? (checklistSteps.length || 7);

  return (
    <form className="release-form" onSubmit={handleSubmit} noValidate>
      <div className="form-row">
        <div className="form-field">
          <label htmlFor="release-name" className="form-label">
            Release <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="release-name"
            name="name"
            type="text"
            className={`form-input ${errors.name ? 'form-input--error' : ''}`}
            value={name}
            disabled={isSubmitting}
            onChange={(event) => {
              setName(event.target.value);
              if (errors.name) {
                setErrors((prev) => ({ ...prev, name: undefined }));
              }
            }}
            placeholder="e.g. Version 1.2.0"
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'release-name-error' : undefined}
          />
          {errors.name && (
            <p id="release-name-error" className="form-error" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="release-date" className="form-label">
            Date <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id="release-date"
            name="releaseDate"
            type="datetime-local"
            className={`form-input ${errors.releaseDate ? 'form-input--error' : ''}`}
            value={releaseDate}
            disabled={isSubmitting}
            onChange={(event) => {
              setReleaseDate(event.target.value);
              if (errors.releaseDate) {
                setErrors((prev) => ({ ...prev, releaseDate: undefined }));
              }
            }}
            required
            aria-invalid={Boolean(errors.releaseDate)}
            aria-describedby={
              errors.releaseDate ? 'release-date-error' : undefined
            }
          />
          {errors.releaseDate && (
            <p id="release-date-error" className="form-error" role="alert">
              {errors.releaseDate}
            </p>
          )}
        </div>
      </div>

      {initialRelease ? (
        <div className="form-status-bar" aria-live="polite">
          <div className="form-status-bar__left">
            <span className="form-status-bar__label">Status</span>
            <StatusBadge status={initialRelease.status} />
          </div>
          <div className="form-status-bar__right">
            <ProgressBar
              completed={initialRelease.completedCount}
              total={totalStepsCount}
              status={initialRelease.status}
            />
          </div>
        </div>
      ) : (
        <div className="form-status-bar" aria-live="polite">
          <div className="form-status-bar__left">
            <span className="form-status-bar__label">Status</span>
            <StatusBadge status="planned" />
          </div>
          <div className="form-status-bar__right">
            <span className="progress-label">
              Calculated by backend on save
            </span>
          </div>
        </div>
      )}

      <div className="form-section">
        {isChecklistLoading && checklistSteps.length === 0 ? (
          <p className="inline-loading">Loading checklist steps...</p>
        ) : checklistErrorMessage && checklistSteps.length === 0 ? (
          <div className="error-banner" role="alert">
            <span>{checklistErrorMessage}</span>
            {onRetryChecklist && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onRetryChecklist}
              >
                Retry
              </button>
            )}
          </div>
        ) : (
          <Checklist
            steps={checklistSteps}
            completedSteps={
              initialRelease
                ? initialRelease.completedSteps
                : pendingCreateSteps
            }
            onToggleStep={handleStepChange}
            disabled={isSubmitting}
            pendingStepId={pendingStepId}
          />
        )}
      </div>

      <div className="form-field">
        <label htmlFor="release-notes" className="form-label">
          Additional remarks / tasks
        </label>
        <textarea
          id="release-notes"
          name="additionalInfo"
          className="form-textarea"
          rows={4}
          value={additionalInfo}
          disabled={isSubmitting}
          onChange={(event) => setAdditionalInfo(event.target.value)}
          placeholder="Please enter any other important notes for the release"
        />
      </div>

      <div className="form-footer">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={isSubmitting}
        >
          <span>{isSubmitting ? 'Saving...' : 'Save'}</span>
          <Check size={16} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
