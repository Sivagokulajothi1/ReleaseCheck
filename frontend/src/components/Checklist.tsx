import { ChecklistStep } from '../types/release.types';

interface ChecklistProps {
  steps: readonly ChecklistStep[];
  completedSteps: readonly string[];
  onToggleStep: (stepId: string, nextCompleted: boolean) => void;
  disabled?: boolean;
  pendingStepId?: string | null;
}

export function Checklist({
  steps,
  completedSteps,
  onToggleStep,
  disabled = false,
  pendingStepId = null,
}: ChecklistProps) {
  const completedSet = new Set(completedSteps);

  return (
    <div className="checklist" role="group" aria-label="Release checklist steps">
      {steps.map((step) => {
        const isChecked = completedSet.has(step.id);
        const isStepPending = pendingStepId === step.id;
        const isDisabled = disabled || pendingStepId !== null;
        const inputId = `checklist-step-${step.id}`;

        return (
          <label
            key={step.id}
            htmlFor={inputId}
            className={`checklist-item ${isChecked ? 'checklist-item--checked' : ''} ${
              isDisabled ? 'checklist-item--disabled' : ''
            }`}
          >
            <input
              id={inputId}
              type="checkbox"
              className="checklist-checkbox"
              checked={isChecked}
              disabled={isDisabled}
              onChange={() => onToggleStep(step.id, !isChecked)}
            />
            <span className="checklist-label">{step.label}</span>
            {isStepPending && (
              <span className="checklist-pending" aria-live="polite">
                Saving...
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
